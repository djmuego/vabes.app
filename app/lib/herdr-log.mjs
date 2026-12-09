// HERDR-LOG-1: Herdr state-transition journal and per-lane pane-output archive next to the loop logs.
// Spec: Obsidian/50 Спеки/HERDR-LOG-1 — логи вместе с Herdr.md. Read-only towards Herdr (pane.read only).
import fs from 'node:fs';
import path from 'node:path';
import { herdrRequest } from './herdr-adapter.mjs';

export const localDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hhmmss = (t) => new Date(t).toTimeString().slice(0, 8);

// One JSON line per transition; a file last written on another (local) day is renamed to herdr-states-YYYY-MM-DD.jsonl first.
export function createHerdrStateLog({ dir, now = Date.now }) {
  const file = path.join(dir, 'herdr-states.jsonl');
  return {
    record(ev) {
      // Whitelisted fields only: whatever the caller passes, no title, cwd or prompt text can reach the file.
      const line = ev?.kind === 'herdr' ? { ts: ev.ts, kind: 'herdr', from: ev.from ?? null, to: ev.to ?? null, error: ev.error ?? null }
        : { ts: ev?.ts, kind: 'agent', lane: ev?.lane ?? null, pane: ev?.pane ?? null, agent: ev?.agent ?? null, from: ev?.from ?? null, to: ev?.to ?? null };
      try {
        fs.mkdirSync(dir, { recursive: true });
        let st = null; try { st = fs.statSync(file); } catch {}
        if (st && localDay(st.mtimeMs) !== localDay(now())) {
          const old = path.join(dir, `herdr-states-${localDay(st.mtimeMs)}.jsonl`);
          if (fs.existsSync(old)) { fs.appendFileSync(old, fs.readFileSync(file)); fs.unlinkSync(file); } else fs.renameSync(file, old);
        }
        fs.appendFileSync(file, JSON.stringify(line) + '\n');
      } catch {}
    },
  };
}

// shortcut: line-by-line patterns; a secret split by a soft wrap can slip through. Upgrade to a streaming tokenizer if panes print keys.
const EXTRA_SECRETS = [
  [/\b(Bearer\s+)[A-Za-z0-9._~+/-]{16,}=*/gi, '$1[SECRET]'],
  [/\b((?:api[_-]?key|access[_-]?token|auth[_-]?token|token|secret|password|passwd|pwd)["']?\s*[:=]\s*["']?)[^\s"'`,;]{6,}/gi, '$1[SECRET]'],
  [/^\s*(?=[A-Za-z0-9+/]*\d)(?=[A-Za-z0-9+/]*[a-z])(?=[A-Za-z0-9+/]*[A-Z])[A-Za-z0-9+/]{40,}={0,2}\s*$/, '[SECRET]'], // key or token body alone on a line
];
export const redactPaneLine = (line, mask = (s) => s) => EXTRA_SECRETS.reduce((s, [rx, to]) => s.replace(rx, to), mask(String(line)));

// Longest k such that the last k lines of `prev` equal the first k lines of `cur`.
export function overlapLength(prev, cur) {
  for (let k = Math.min(prev.length, cur.length); k > 0; k--) {
    let i = 0; while (i < k && prev[prev.length - k + i] === cur[i]) i++;
    if (i === k) return k;
  }
  return 0;
}

const MARK = /^--- \d\d:\d\d:\d\d (вкладка|последний экран вкладки|нет совпадения|предел)/;
const lines = (text) => { const a = String(text ?? '').replace(/\r/g, '').split('\n').map((l) => l.trimEnd()); while (a.length && !a[a.length - 1]) a.pop(); return a; };

// Archives only lines that scrolled above the screen: TUI agents redraw the screen, history above it never changes.
export function createHerdrPaneArchive({ dir, endpoint, request = herdrRequest, mask = (s) => s, now = Date.now, readLines = 1000, tailLines = 1000, maxDayBytes = 20 * 1024 * 1024 }) {
  const lanes = new Map();
  const laneDir = (lane) => path.join(dir, String(lane).replace(/[^\w.-]/g, '_'));
  const read = async (pane, source, n) => {
    const r = await request(endpoint, 'pane.read', { pane_id: pane, source, lines: n, strip_ansi: true });
    if (r?.type !== 'pane_read' || typeof r.read?.text !== 'string') throw new Error('herdr malformed');
    return lines(r.read.text).map((l) => redactPaneLine(l, mask));
  };
  // After a board restart the newest archived lines are the overlap base, so nothing is written twice.
  const seed = (lane) => {
    try {
      const d = laneDir(lane), last = fs.readdirSync(d).filter((f) => /^\d{4}-\d\d-\d\d\.log$/.test(f)).sort().pop();
      if (!last) return [];
      const fd = fs.openSync(path.join(d, last), 'r'), size = fs.fstatSync(fd).size, len = Math.min(size, 256 * 1024), buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len); fs.closeSync(fd);
      return lines(buf.toString('utf8')).filter((l) => !MARK.test(l)).slice(-tailLines);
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
    } catch {}
  };
  return {
    async poll(lane, pane) {
      const s = lanes.get(lane) || { pane: null, tail: null, screen: [], busy: false, capped: null };
      lanes.set(lane, s);
      if (s.busy) return;
      s.busy = true;
      try {
        if (s.pane && s.pane !== pane) this.flushScreen(lane, s);
        if (!s.tail) s.tail = seed(lane);
        const recent = await read(pane, 'recent', readLines), screen = await read(pane, 'visible', null);
        const stable = recent.slice(0, Math.max(0, recent.length - screen.length));
        const k = overlapLength(s.tail, stable), fresh = stable.slice(k);
        if (fresh.length) {
          const head = [`--- ${hhmmss(now())} вкладка ${pane} ---`];
          if (!k && s.tail.length && s.pane === pane) head.push(`--- ${hhmmss(now())} нет совпадения с прошлым чтением: экран очищен или часть вывода пропущена ---`);
          write(lane, s, [...head, ...fresh]);
          s.tail = [...s.tail, ...fresh].slice(-tailLines);
        }
        s.pane = pane; s.screen = screen;
      } catch {
        this.flush(lane);
      } finally { s.busy = false; }
    },
    // The lane lost its pane (closed, Herdr gone): keep its last screen, which never scrolled into history.
    flush(lane) { const s = lanes.get(lane); if (!s) return; if (!s.busy) lanes.delete(lane); this.flushScreen(lane, s); },
    flushScreen(lane, s) {
      if (s.pane && s.screen.length) write(lane, s, [`--- ${hhmmss(now())} последний экран вкладки ${s.pane} ---`, ...s.screen]);
      s.screen = []; s.tail = null; s.pane = null;
    },
  };
}
