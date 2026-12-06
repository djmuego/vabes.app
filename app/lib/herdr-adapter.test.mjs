import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import {
  herdrEndpoint, herdrRequest, normalizeAgents, createHerdrAdapter, herdrRuleMatches,
  herdrForLane, herdrLaneAlert, herdrStatus, herdrBottlenecks,
} from './herdr-adapter.mjs';

let seq = 0;
const endpoint = () => process.platform === 'win32'
  ? `\\\\.\\pipe\\vabes-herdr-test-${process.pid}-${++seq}`
  : path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-herdr-')), 'herdr.sock');

// Fake Herdr: answers each request line via `reply(msg, socket)`, one request per connection like Herdr 0.9.5.
function fakeHerdr(at, reply) {
  const seen = [];
  const server = net.createServer((s) => {
    let buf = '';
    s.setEncoding('utf8');
    s.on('data', (d) => {
      buf += d;
      const i = buf.indexOf('\n'); if (i < 0) return;
      const msg = JSON.parse(buf.slice(0, i)); seen.push(msg);
      const out = reply(msg, s);
      if (out !== undefined) s.end(typeof out === 'string' ? out : JSON.stringify(out) + '\n');
    });
    s.on('error', () => {});
  });
  return new Promise((resolve) => server.listen(at, () => resolve({ server, seen, close: () => new Promise((r) => server.close(r)) })));
}
const agentInfo = (pane, status, extra = {}) => ({ pane_id: pane, terminal_id: 't', workspace_id: 'w1', tab_id: 'w1:t1', focused: false, revision: 0, agent: 'claude', agent_status: status, ...extra });
const listReply = (agents) => (msg) => ({ id: msg.id, result: { type: 'agent_list', agents: agents() } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, ms = 3000) { const end = Date.now() + ms; while (Date.now() < end) { if (check()) return; await sleep(10); } assert.fail('condition not reached'); }

test('endpoint: Windows default is the named pipe named after %APPDATA% socket path', () => {
  assert.equal(herdrEndpoint({}, { platform: 'win32', env: { APPDATA: 'C:\\Users\\u\\AppData\\Roaming' }, home: 'C:\\Users\\u' }), '\\\\.\\pipe\\C:\\Users\\u\\AppData\\Roaming\\herdr\\herdr.sock');
  assert.equal(herdrEndpoint({ socket: 'C:\\h\\sessions\\x\\herdr.sock' }, { platform: 'win32', env: {} }), '\\\\.\\pipe\\C:\\h\\sessions\\x\\herdr.sock');
  assert.equal(herdrEndpoint({ socket: '\\\\.\\pipe\\custom' }, { platform: 'win32', env: {} }), '\\\\.\\pipe\\custom');
  assert.equal(herdrEndpoint(undefined, { platform: 'linux', env: {}, home: '/home/u' }), '/home/u/.config/herdr/herdr.sock');
});

test('request: sends one agent.list line and returns the result', async () => {
  const at = endpoint(); const h = await fakeHerdr(at, listReply(() => [agentInfo('w1:p1', 'working')]));
  try {
    const result = await herdrRequest(at, 'agent.list', {});
    assert.equal(result.type, 'agent_list');
    assert.deepEqual(h.seen.map((m) => [m.method, m.params]), [['agent.list', {}]]);
    assert.match(h.seen[0].id, /^vabes-/);
  } finally { await h.close(); }
});

test('request: error response, malformed line, wrong id, oversized line, early close and timeout are rejected', async () => {
  const cases = [
    [(m) => ({ id: m.id, error: { code: 'invalid_request', message: 'x' } }), 'herdr-error', {}],
    [() => 'not json\n', 'malformed', {}],
    [() => ({ id: 'other', result: {} }), 'malformed', {}],
    [() => 'x'.repeat(5000), 'oversized', { maxLine: 1024 }],
    [() => '', 'closed', {}],
    [() => undefined, 'timeout', { timeoutMs: 150 }],
  ];
  for (const [reply, code, opts] of cases) {
    const at = endpoint(); const h = await fakeHerdr(at, reply);
    try { await assert.rejects(herdrRequest(at, 'agent.list', {}, opts), (e) => e.code === code, code); } finally { await h.close(); }
  }
});

test('request: Herdr not running is reported, not thrown synchronously', async () => {
  await assert.rejects(herdrRequest(endpoint(), 'agent.list', {}), (e) => e.code === 'not-running' || e.code === 'io');
});

test('normalizeAgents: validates fields, maps unknown statuses, rejects non-list results', () => {
  const list = normalizeAgents({ type: 'agent_list', agents: [agentInfo('w1:p1', 'blocked', { name: 'reviewer', display_agent: 'Claude Code' }), agentInfo('w1:p2', 'thinking'), { pane_id: 42 }, null] });
  assert.deepEqual(list.map((a) => [a.pane, a.state, a.agent, a.name]), [['w1:p1', 'blocked', 'Claude Code', 'reviewer'], ['w1:p2', 'unknown', 'claude', null]]);
  assert.throws(() => normalizeAgents({ type: 'pong' }), (e) => e.code === 'malformed');
});

test('adapter: snapshot, state change keeps since per pane, disconnect then reconnect', async () => {
  const at = endpoint(); let status = 'working';
  let h = await fakeHerdr(at, listReply(() => [agentInfo('w1:p1', status), agentInfo('w1:p2', 'idle')]));
  const herdr = createHerdrAdapter({ endpoint: at, pollMs: 20, maxBackoffMs: 30 });
  try {
    assert.equal(herdr.snapshot().state, 'connecting');
    herdr.start();
    await until(() => herdr.snapshot().state === 'connected');
    const first = herdr.snapshot().agents;
    assert.deepEqual(first.map((a) => [a.pane, a.state]), [['w1:p1', 'working'], ['w1:p2', 'idle']]);
    await sleep(60); status = 'blocked';
    await until(() => herdr.snapshot().agents[0]?.state === 'blocked');
    const second = herdr.snapshot().agents;
    assert.ok(second[0].since > first[0].since, 'changed pane gets a new since');
    assert.equal(second[1].since, first[1].since, 'unchanged pane keeps since');
    await h.close();
    await until(() => herdr.snapshot().state === 'unavailable');
    assert.deepEqual(herdr.snapshot().agents, []);
    assert.equal(herdr.snapshot().everConnected, true);
    h = await fakeHerdr(at, listReply(() => [agentInfo('w1:p1', 'done')]));
    await until(() => herdr.snapshot().state === 'connected');
    assert.equal(herdr.snapshot().agents[0].state, 'done');
  } finally { herdr.stop(); await h.close(); }
});

test('adapter: Herdr absent stays unavailable with capped backoff; disabled never connects', async () => {
  const calls = []; const fake = async () => { calls.push(Date.now()); throw Object.assign(new Error('x'), { code: 'not-running' }); };
  const herdr = createHerdrAdapter({ endpoint: 'none', pollMs: 5, maxBackoffMs: 40, request: fake });
  herdr.start(); await sleep(250); herdr.stop();
  const s = herdr.snapshot();
  assert.equal(s.state, 'unavailable'); assert.equal(s.error, 'not-running'); assert.equal(s.everConnected, false);
  assert.ok(calls.length >= 3 && calls.length <= 9, `retries are paced by backoff (${calls.length})`);
  const off = createHerdrAdapter({ endpoint: 'none', enabled: false, request: fake });
  off.start(); assert.equal(off.snapshot().state, 'off');
});

const A = (pane, state, extra = {}) => ({ pane, agent: 'claude', name: null, title: null, cwd: null, foregroundCwd: null, state, since: 1000, ...extra });

test('lane mapping: pane, cwd (case and trailing slash), title; all given keys must match', () => {
  const a = A('w2:p3', 'working', { name: 'Vabes reviewer', cwd: 'D:\\project\\vabes.app\\', foregroundCwd: 'D:/project/vabes.app/app' });
  assert.equal(herdrRuleMatches({ pane: 'w2:p3' }, a), true);
  assert.equal(herdrRuleMatches({ cwd: 'd:/Project/Vabes.app' }, a), true);
  assert.equal(herdrRuleMatches({ cwd: 'D:\\project\\vabes.app\\app' }, a), true);
  assert.equal(herdrRuleMatches({ title: 'reviewer' }, a), true);
  assert.equal(herdrRuleMatches({ cwd: 'D:\\project\\vabes.app', title: 'coder' }, a), false);
  assert.equal(herdrRuleMatches({}, a), false);
  assert.equal(herdrRuleMatches(null, a), false);
});

test('lane view: mapped, absent, unavailable and unmapped lanes', () => {
  const snap = { state: 'connected', since: 500, error: null, agents: [A('w1:p1', 'blocked'), A('w1:p2', 'idle', { name: 'free' })] };
  assert.equal(herdrForLane({ n: 1 }, snap), null);
  assert.deepEqual(herdrForLane({ n: 1, herdr: { pane: 'w1:p1' } }, snap), { state: 'blocked', since: 1000, pane: 'w1:p1', agent: 'claude', source: 'herdr' });
  assert.equal(herdrForLane({ n: 2, herdr: { pane: 'w9:p9' } }, snap).state, 'absent');
  assert.equal(herdrForLane({ n: 2, herdr: { pane: 'w1:p1' } }, { ...snap, state: 'unavailable', agents: [] }).state, 'unavailable');
  const view = herdrStatus([{ n: 1, herdr: { pane: 'w1:p1' } }, { n: 2 }], snap);
  assert.deepEqual(view.agents.map((a) => [a.pane, a.lane]), [['w1:p1', 1], ['w1:p2', null]]);
});

test('guard: blocked longer than the threshold gives one stable orange alert, nothing else', () => {
  const hz = { state: 'blocked', since: Date.parse('2026-12-06T10:00:00'), pane: 'w1:p1' };
  assert.equal(herdrLaneAlert(hz, hz.since + 9 * 60000), null);
  const alert = herdrLaneAlert(hz, hz.since + 11 * 60000);
  assert.deepEqual({ ...alert, text: undefined }, { level: 'orange', text: undefined, action: null, kind: 'herdr-blocked' });
  assert.equal(herdrLaneAlert(hz, hz.since + 40 * 60000).text, alert.text, 'text does not change while blocked');
  assert.equal(herdrLaneAlert(hz, hz.since + 3 * 60000, 2).kind, 'herdr-blocked', 'threshold is configurable');
  assert.equal(herdrLaneAlert({ ...hz, state: 'working' }, hz.since + 60 * 60000), null);
  assert.equal(herdrLaneAlert(null, Date.now()), null);
});

test('bottlenecks: no Herdr link only after it was seen or a lane is mapped; unmapped agents listed', () => {
  const down = { state: 'unavailable', agents: [] };
  assert.deepEqual(herdrBottlenecks([{ n: 1 }], down, false), []);
  assert.match(herdrBottlenecks([{ n: 1 }], down, true)[0].text, /Нет связи с Herdr/);
  assert.match(herdrBottlenecks([{ n: 1, herdr: { pane: 'w1:p1' } }], down, false)[0].text, /Нет связи с Herdr/);
  const up = { state: 'connected', agents: [{ pane: 'w1:p1', name: 'reviewer', state: 'blocked', lane: null }, { pane: 'w1:p2', agent: 'codex', state: 'working', lane: 3 }] };
  assert.deepEqual(herdrBottlenecks([], up, true), [{ level: 'amber', text: 'Herdr, агенты вне циклов: reviewer — ждёт ответа' }]);
});

test('status cost: 13 lanes x 20 agents stays far under 50 ms', () => {
  const agents = Array.from({ length: 20 }, (_, i) => A(`w1:p${i}`, 'working', { cwd: `D:\\p\\${i}` }));
  const snap = { state: 'connected', since: 0, error: null, agents };
  const lanes = Array.from({ length: 13 }, (_, n) => ({ n, herdr: { cwd: `D:\\p\\${n}` } }));
  const t = performance.now();
  for (const l of lanes) herdrLaneAlert(herdrForLane(l, snap), Date.now());
  const view = herdrStatus(lanes, snap); herdrBottlenecks(lanes, view, true);
  assert.ok(performance.now() - t < 50);
  assert.equal(view.agents.filter((a) => a.lane == null).length, 7);
});
