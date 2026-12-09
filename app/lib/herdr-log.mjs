// HERDR-LOG-1: Herdr state-transition journal and per-lane pane-output archive next to the loop logs.
// Spec: Obsidian/50 Спеки/HERDR-LOG-1 — логи вместе с Herdr.md. Read-only towards Herdr (pane.read only).
import fs from 'node:fs';
import path from 'node:path';
import { herdrRequest } from './herdr-adapter.mjs';

const p2 = (n) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
export const localDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
// Local time with offset, like loop.log, so a line's date matches the file it rotates into.
export const localIso = (t) => { const d = new Date(t), o = -d.getTimezoneOffset(); return `${localDay(t)}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}${o < 0 ? '-' : '+'}${p2(o / 60)}:${p2(o % 60)}`; };
const hhmmss = (t) => new Date(t).toTimeString().slice(0, 8);

// One JSON line per transition; a file last written on another (local) day is renamed to herdr-states-YYYY-MM-DD.jsonl first.
export function createHerdrStateLog({ dir, now = Date.now, log = () => {} }) {
  const file = path.join(dir, 'herdr-states.jsonl');
  let warned = false;
  const fail = (what, e) => { if (!warned) { warned = true; log(`herdr-states ${what} failed: ${e.code || e.message}`); } };
  return {
    record(ev) {
      // Whitelisted fields only: whatever the caller passes, no title, cwd or prompt text can reach the file.
      const ts = localIso(now());
      const line = ev?.kind === 'herdr' ? { ts, kind: 'herdr', from: ev.from ?? null, to: ev.to ?? null, error: ev.error ?? null }
        : { ts, kind: 'agent', lane: ev?.lane ?? null, pane: ev?.pane ?? null, agent: ev?.agent ?? null, from: ev?.from ?? null, to: ev?.to ?? null };
      try {
        fs.mkdirSync(dir, { recursive: true });
        let st = null; try { st = fs.statSync(file); } catch {}
        if (st && localDay(st.mtimeMs) !== localDay(now())) {
          const old = path.join(dir, `herdr-states-${localDay(st.mtimeMs)}.jsonl`);
          if (fs.existsSync(old)) { fs.appendFileSync(old, fs.readFileSync(file)); fs.unlinkSync(file); } else fs.renameSync(file, old);
        }
      } catch (e) { fail('rotation', e); } // a locked file must not cost today's lines
      try { fs.appendFileSync(file, JSON.stringify(line) + '\n'); } catch (e) { fail('append', e); }
    },
  };
}

// Applied per row on top of the board's maskSecrets. Rows must mask deterministically: the archive merges reads by equal rows.
// shortcut: per row, so a soft-wrapped key leaks its continuation only if that row piece is shorter than 24 chars; "/" is kept out
// of the bare long-token class so paths and URLs stay readable; `-p <value>` is not masked (mkdir -p, ssh -p, claude -p).
// Upgrade to recent_unwrapped + a screen map if panes print such secrets.
const NAMES = 'password|passwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|credentials?';
const VALUE = String.raw`(?!(?:true|false|null|none|undefined)\b)[^\s"'\x60,;]{4,}`;
const mixed = (cls, n) => String.raw`(?=${cls}*\d)(?=${cls}*[a-z])(?=${cls}*[A-Z])${cls}{${n},}`;
const EXTRA_SECRETS = [ // [pattern, replacement, cheap pre-check that skips the pattern on most rows]
  [/\b(Bearer\s+)[A-Za-z0-9._~+/-]{16,}=*/gi, '$1[SECRET]', /bearer/i],
  [/(Authorization["']?\s*[:=]\s*["']?\w+\s+)[^\s"']{8,}/gi, '$1[SECRET]', /authorization/i],
  // Any name ending in a secret word: DB_PASSWORD=, PGPASSWORD=, "dbPassword":, AWS_SECRET_ACCESS_KEY=, "refresh_token": "...".
  [new RegExp(String.raw`((?:${NAMES})["']?\s*[:=]\s*["']?)${VALUE}`, 'gi'), '$1[SECRET]', /pass|secret|token|key|credential/i],
  [new RegExp(String.raw`((?<![A-Za-z0-9])(?:pass|pwd)\s*=\s*["']?)${VALUE}`, 'gi'), '$1[SECRET]', /pass|pwd/i], // DB_PASS=, MYSQL_PWD=
  [/(--(?:password|passwd|pass|token|secret|api-key|auth-token)(?:\s+|=)["']?)[^\s"'\x60]{4,}/gi, '$1[SECRET]', /--/],
  [/(\s-u\s+["']?[^\s:"']+:)[^\s"'@]+/g, '$1[SECRET]', / -u /], // curl -u user:password
  [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)[^\s@/]+@/gi, '$1[SECRET]@', /:\/\//], // scheme://user:password@host
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, '[SECRET]', /github_pat_/],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[SECRET]', /eyJ/], // JWT
  // A quoted 20+ base64 value mixing digits and both cases, whatever its name ("Blob": "...", "/" allowed here).
  [new RegExp(String.raw`(["'])${mixed('[A-Za-z0-9+/=_-]', 20)}\1`, 'g'), '$1[SECRET]$1', /["']/],
  // Any bare 24+ token mixing digits and both cases: key bodies, including a wrapped key's continuation row.
  [new RegExp(String.raw`(?<![A-Za-z0-9_+=-])${mixed('[A-Za-z0-9_+=-]', 24)}(?![A-Za-z0-9_+=-])`, 'g'), '[SECRET]', /\d/],
  [new RegExp(String.raw`^\s*${mixed('[A-Za-z0-9+/]', 40)}={0,2}\s*$`), '[SECRET]', /\d/], // base64 key alone on a line
];
export const redactPaneLine = (line, mask = (s) => s) => EXTRA_SECRETS.reduce((s, [rx, to, pre]) => (pre.test(s) ? s.replace(rx, to) : s), mask(String(line)));

// Longest k such that the last k lines of `prev` equal the first k lines of `cur`.
export function overlapLength(prev, cur) {
  for (let k = Math.min(prev.length, cur.length); k > 0; k--) {
    let i = 0; while (i < k && prev[prev.length - k + i] === cur[i]) i++;
    if (i === k) return k;
  }
  return 0;
}

// Rows of `recent` that are on the screen. `recent` ends at the cursor row, so a TUI footer below the cursor is not in it:
// match the end of `recent` with the start of the screen; if a row (a spinner) changed between the two reads, find where the
// screen's first two rows start instead, scanning upwards so the answer errs towards holding rows back, never towards early writes.
function screenRows(recent, screen) {
  const exact = overlapLength(recent, screen); if (exact) return exact;
  for (let j = Math.max(0, recent.length - screen.length); j < recent.length; j++)
    if (recent[j] === screen[0] && (screen.length < 2 || j + 1 === recent.length || recent[j + 1] === screen[1])) return recent.length - j;
  return screen.length;
}

const MARK = /^--- \d\d:\d\d:\d\d (вкладка|последний экран вкладки|нет совпадения|предел)/;
const lines = (text) => { const a = String(text ?? '').replace(/\r/g, '').split('\n').map((l) => l.trimEnd()); while (a.length && !a[a.length - 1]) a.pop(); return a; };

// Archives only lines that scrolled above the screen: TUI agents redraw the screen, history above it never changes.
export function createHerdrPaneArchive({ dir, endpoint, request = herdrRequest, mask = (s) => s, now = Date.now, log = () => {}, readLines = 1000, tailLines = 1000, maxDayBytes = 20 * 1024 * 1024, graceMs = 60_000 }) {
  const lanes = new Map(), warned = new Set(), memo = new Map();
  const note = (what, e) => { if (!warned.has(what)) { warned.add(what); log(`herdr-panes ${what}: ${e.code || e.message}`); } };
  // Every poll re-reads up to 1000 rows that are mostly unchanged: mask each distinct row once.
  const redact = (l) => { let m = memo.get(l); if (m === undefined) { if (memo.size >= 10_000) memo.clear(); memo.set(l, (m = redactPaneLine(l, mask))); } return m; };
  const laneDir = (lane) => { const safe = String(lane).replace(/[^\w.-]/g, '_'); return path.join(dir, /^\.*$/.test(safe) ? `_${safe}` : safe); };
  const read = async (pane, source, n) => {
    const r = await request(endpoint, 'pane.read', { pane_id: pane, source, lines: n, strip_ansi: true });
    if (r?.type !== 'pane_read' || typeof r.read?.text !== 'string') throw Object.assign(new Error('malformed pane.read reply'), { malformed: true });
    return lines(r.read.text).map(redact);
  };
  // After a board restart the newest archived history rows are the overlap base; saved screens are not history.
  const seed = (lane) => {
    try {
      const d = laneDir(lane), last = fs.readdirSync(d).filter((f) => /^\d{4}-\d\d-\d\d\.log$/.test(f)).sort().pop();
      if (!last) return [];
      const fd = fs.openSync(path.join(d, last), 'r'), size = fs.fstatSync(fd).size, len = Math.min(size, 256 * 1024), buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len); fs.closeSync(fd);
      let screen = false;
      return lines(buf.toString('utf8')).filter((l) => (MARK.test(l) ? ((screen = /последний экран/.test(l)), false) : !screen)).slice(-tailLines);
    } catch { return []; }
  };
  const write = (lane, s, out) => {
    const t = now(), day = localDay(t), d = laneDir(lane), file = path.join(d, `${day}.log`);
    try {
      fs.mkdirSync(d, { recursive: true });
      let size = 0; try { size = fs.statSync(file).size; } catch {}
      if (size >= maxDayBytes) {
        if (s.capped !== day) { s.capped = day; fs.appendFileSync(file, `--- ${hhmmss(t)} предел ${Math.round(maxDayBytes / 1048576)} МБ за день достигнут, до завтра не пишу ---\n`); }
        return;
      }
      fs.appendFileSync(file, out.join('\n') + '\n');
    } catch (e) { note('write failed', e); }
  };
  return {
    async poll(lane, pane) {
      const s = lanes.get(lane) || { pane: null, last: null, tail: null, screen: [], busy: false, capped: null, lostAt: 0 };
      lanes.set(lane, s);
      if (s.busy) return;
      s.busy = true;
      try {
        if ((s.pane || s.last) && (s.pane || s.last) !== pane) { this.flushScreen(lane, s); s.tail = []; } // another pane, another history
        if (!s.tail) s.tail = seed(lane);
        const recent = await read(pane, 'recent', readLines), screen = await read(pane, 'visible', null);
        const stable = recent.slice(0, Math.max(0, recent.length - screenRows(recent, screen)));
        const k = overlapLength(s.tail, stable), fresh = stable.slice(k);
        if (fresh.length) {
          const head = [`--- ${hhmmss(now())} вкладка ${pane} ---`];
          if (!k && s.tail.length) head.push(`--- ${hhmmss(now())} нет совпадения с прошлым чтением: экран очищен или часть вывода пропущена ---`);
          write(lane, s, [...head, ...fresh]);
          s.tail = [...s.tail, ...fresh].slice(-tailLines);
        }
        s.pane = s.last = pane; s.screen = screen; s.lostAt = 0;
      } catch (e) {
        if (e.malformed) note('read failed', e); // a closed pane is routine; a reply in an unknown shape is not
        this.flush(lane);
      } finally { s.busy = false; }
    },
    // The lane has no readable pane. A blip (Herdr restart, one failed read) must not write the screen again and again,
    // so the last screen, which never scrolls into history, is saved only after graceMs without the pane.
    flush(lane) {
      const s = lanes.get(lane); if (!s?.pane) return;
      if (!s.lostAt) s.lostAt = now(); else if (now() - s.lostAt >= graceMs) this.flushScreen(lane, s);
    },
    flushScreen(lane, s) {
      if (s.pane && s.screen.length) write(lane, s, [`--- ${hhmmss(now())} последний экран вкладки ${s.pane} ---`, ...s.screen]);
      s.screen = []; s.pane = null; s.lostAt = 0; // tail and last pane stay: if the same pane returns, the merge goes on without repeats
    },
  };
}
