// HERDR-1: read-only bridge to Herdr's local socket API (verified on Herdr 0.9.5, protocol 22).
// Spec: Obsidian/50 Спеки/HERDR-адаптер.md. This module sends only `agent.list`; herdr-log.mjs reads pane output with `pane.read`. No write methods.
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

export const HERDR_STATES = ['working', 'blocked', 'done', 'idle', 'unknown'];
export const HERDR_RU = { working: 'работает', blocked: 'ждёт ответа', done: 'готово', idle: 'свободен', unknown: 'не определено', unavailable: 'нет связи', absent: 'нет вкладки', off: 'выключено' };
const MAX_LINE = 1 << 20;
const PIPE = '\\\\.\\pipe\\';

const fail = (code, detail) => Object.assign(new Error(`herdr ${code}${detail ? ' ' + detail : ''}`), { code, detail: detail || null });
const str = (v, max = 200) => (typeof v === 'string' && v ? v.slice(0, max) : null);

// Herdr on Windows listens on a named pipe named after the socket path; the .sock file is only a pid marker.
export function herdrEndpoint(conf = {}, { platform = process.platform, env = process.env, home = os.homedir() } = {}) {
  const socket = str(conf?.socket, 400) || (platform === 'win32'
    ? path.win32.join(env.APPDATA || path.win32.join(home, 'AppData', 'Roaming'), 'herdr', 'herdr.sock')
    : path.posix.join(home, '.config', 'herdr', 'herdr.sock'));
  return platform === 'win32' && !socket.startsWith(PIPE) ? PIPE + socket : socket;
}

// Herdr answers one NDJSON request per connection and then closes it.
export function herdrRequest(endpoint, method, params = {}, { timeoutMs = 2000, maxLine = MAX_LINE } = {}) {
  return new Promise((resolve, reject) => {
    const id = 'vabes-' + Math.random().toString(36).slice(2, 10);
    let buf = '', done = false;
    const timer = setTimeout(() => finish(fail('timeout')), timeoutMs);
    const sock = net.connect({ path: endpoint });
    const finish = (err, value) => { if (done) return; done = true; clearTimeout(timer); sock.destroy(); if (err) reject(err); else resolve(value); };
    sock.setEncoding('utf8');
    sock.on('connect', () => sock.write(JSON.stringify({ id, method, params }) + '\n'));
    sock.on('data', (chunk) => {
      buf += chunk;
      const i = buf.indexOf('\n');
      if (i < 0 ? buf.length > maxLine : i > maxLine) return finish(fail('oversized'));
      if (i < 0) return;
      let msg; try { msg = JSON.parse(buf.slice(0, i)); } catch { return finish(fail('malformed')); }
      if (!msg || typeof msg !== 'object' || msg.id !== id) return finish(fail('malformed'));
      if (msg.error) return finish(fail('herdr-error', str(String(msg.error.code || ''), 64)));
      finish(null, msg.result);
    });
    sock.on('error', (e) => finish(fail(e.code === 'ENOENT' ? 'not-running' : 'io', e.code)));
    sock.on('close', () => finish(fail('closed')));
  });
}

export function normalizeAgents(result) {
  if (!result || result.type !== 'agent_list' || !Array.isArray(result.agents)) throw fail('malformed');
  return result.agents.filter((a) => a && typeof a.pane_id === 'string' && a.pane_id && a.pane_id.length <= 64).slice(0, 200).map((a) => ({
    pane: a.pane_id,
    agent: str(a.display_agent) || str(a.agent),
    name: str(a.name),
    title: str(a.title),
    cwd: str(a.cwd, 400),
    foregroundCwd: str(a.foreground_cwd, 400),
    state: HERDR_STATES.includes(a.agent_status) ? a.agent_status : 'unknown',
  }));
}

// shortcut: polls agent.list instead of events.subscribe (0.9.5 needs one status subscription per pane); switch to subscriptions if sub-second latency is needed.
// HERDR-LOG-1: onTransition gets only safe fields (no title/name/cwd); `seen` outlives Herdr outages so a reconnect reports only real changes.
export function createHerdrAdapter({ endpoint, enabled = true, pollMs = 1500, maxBackoffMs = 30000, request = herdrRequest, now = Date.now, onTransition = null, laneOf = () => null } = {}) {
  let state = enabled ? 'connecting' : 'off', since = now(), error = null, everConnected = false, agents = [], timer = null, backoff = 0, stopped = true, seen = new Map();
  const emit = (ev) => { try { onTransition?.(ev); } catch {} };
  const set = (next, err = null) => { if (next !== state) { emit({ kind: 'herdr', from: state, to: next, error: err }); state = next; since = now(); } error = err; };
  const agentEvent = (a, from, to) => emit({ kind: 'agent', lane: laneOf(a) ?? null, pane: a.pane, agent: a.agent, from, to });
  async function tick() {
    timer = null;
    try {
      const list = normalizeAgents(await request(endpoint, 'agent.list', {}));
      const t = now(), prev = new Map(agents.map((a) => [a.pane, a]));
      agents = list.map((a) => { const p = prev.get(a.pane); return { ...a, since: p && p.state === a.state ? p.since : t }; });
      everConnected = true; backoff = 0; set('connected');
      for (const a of list) { const p = seen.get(a.pane); if (p?.state !== a.state) agentEvent(a, p?.state ?? null, a.state); }
      for (const [pane, p] of seen) if (!list.some((a) => a.pane === pane)) agentEvent(p, p.state, null);
      seen = new Map(list.map((a) => [a.pane, a]));
    } catch (e) {
      agents = []; set('unavailable', e.code || 'io');
      backoff = Math.min(maxBackoffMs, backoff ? backoff * 2 : 2000);
    }
    if (!stopped) { timer = setTimeout(tick, backoff || pollMs); timer.unref?.(); }
  }
  return {
    start() { if (!enabled || !stopped) return; stopped = false; tick(); },
    stop() { stopped = true; if (timer) clearTimeout(timer); timer = null; },
    snapshot: () => ({ state, since, error, everConnected, agents }),
  };
}

const normPath = (p) => String(p).replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();

// lanes.json → lanes[].herdr = { pane?, cwd?, title? }; every given key must match.
export function herdrRuleMatches(rule, a) {
  if (!rule || typeof rule !== 'object') return false;
  const keys = ['pane', 'cwd', 'title'].filter((k) => typeof rule[k] === 'string' && rule[k]);
  return keys.length > 0 && keys.every((k) => k === 'pane' ? a.pane === rule.pane
    : k === 'cwd' ? [a.cwd, a.foregroundCwd].some((c) => c && normPath(c) === normPath(rule.cwd))
      : [a.name, a.title].some((t) => t && t.toLowerCase().includes(rule.title.toLowerCase())));
}

export function herdrForLane(lane, snap) {
  if (!lane?.herdr) return null;
  if (snap.state !== 'connected') return { state: snap.state === 'off' ? 'off' : 'unavailable', since: snap.since, pane: null, agent: null, source: 'herdr' };
  const a = snap.agents.find((x) => herdrRuleMatches(lane.herdr, x));
  return a ? { state: a.state, since: a.since, pane: a.pane, agent: a.agent, source: 'herdr' } : { state: 'absent', since: snap.since, pane: null, agent: null, source: 'herdr' };
}

// One alert while the agent stays blocked; its text is stable so the page does not see a new alert every poll.
export function herdrLaneAlert(hz, now, blockedMin = 10) {
  if (hz?.state !== 'blocked' || now - hz.since < blockedMin * 60000) return null;
  return { level: 'orange', text: `Herdr: агент ждёт ответа с ${new Date(hz.since).toTimeString().slice(0, 5)} — ответь во вкладке ${hz.pane}`, action: null, kind: 'herdr-blocked' };
}

export function herdrStatus(lanes, snap) {
  return {
    state: snap.state, since: snap.since, error: snap.error,
    agents: snap.agents.map((a) => ({ pane: a.pane, agent: a.agent, name: a.name, title: a.title, state: a.state, since: a.since, lane: lanes.find((l) => herdrRuleMatches(l.herdr, a))?.n ?? null })),
  };
}

export function herdrBottlenecks(lanes, view, everConnected) {
  const out = [];
  if (view.state === 'unavailable' && (everConnected || lanes.some((l) => l.herdr))) out.push({ level: 'gray', text: 'Нет связи с Herdr — состояния агентов из Herdr не видны' });
  const free = view.agents.filter((a) => a.lane == null);
  if (free.length) {
    const list = free.slice(0, 6).map((a) => `${a.name || a.agent || a.pane} — ${HERDR_RU[a.state]}`).join(', ');
    out.push({ level: free.some((a) => a.state === 'blocked') ? 'amber' : 'gray', text: `Herdr, агенты вне циклов: ${list}${free.length > 6 ? ` и ещё ${free.length - 6}` : ''}` });
  }
  return out;
}
