// HERDR-LOG-1 a) + b): transition journal and per-lane pane archive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHerdrAdapter } from './herdr-adapter.mjs';
import { createHerdrStateLog, createHerdrPaneArchive, redactPaneLine, overlapLength, localDay } from './herdr-log.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'herdr-log-test-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROMPT = 'please refactor the billing module';
const agent = (pane, status) => ({ pane_id: pane, agent: 'claude', display_agent: 'claude', name: PROMPT, title: PROMPT, cwd: 'C:\\work\\lane', agent_status: status });

test('adapter reports agent and connection transitions, and a reconnect logs only real changes', async () => {
  const steps = [
    { type: 'agent_list', agents: [agent('p1', 'working')] },
    { type: 'agent_list', agents: [agent('p1', 'blocked'), agent('p2', 'idle')] },
    'down',
    'down',
    { type: 'agent_list', agents: [agent('p1', 'blocked'), agent('p2', 'idle')] },
    { type: 'agent_list', agents: [agent('p2', 'idle')] },
  ];
  let i = 0; const events = [];
  const request = () => {
    if (i >= steps.length) { i++; return new Promise(() => {}); }
    const s = steps[i++];
    return s === 'down' ? Promise.reject(Object.assign(new Error('x'), { code: 'not-running' })) : Promise.resolve(s);
  };
  const h = createHerdrAdapter({ endpoint: 'x', request, pollMs: 2, maxBackoffMs: 2, laneOf: (a) => (a.pane === 'p1' ? 7 : undefined), onTransition: (e) => events.push(e) });
  h.start();
  for (let n = 0; n < 200 && i <= steps.length; n++) await sleep(5);
  h.stop();
  const brief = events.map(({ kind, lane, pane, agent: who, from, to }) => (kind === 'herdr' ? `herdr ${from}->${to}` : `${lane} ${pane} ${who} ${from}->${to}`));
  assert.deepEqual(brief, [
    'herdr connecting->connected', '7 p1 claude null->working',
    '7 p1 claude working->blocked', 'null p2 claude null->idle',
    'herdr connected->unavailable',
    'herdr unavailable->connected',
    '7 p1 claude blocked->null',
  ]);
  assert.ok(events.every((e) => typeof e.ts === 'string' && !JSON.stringify(e).includes(PROMPT) && !JSON.stringify(e).includes('lane\\\\')));
});

test('state log writes whitelisted fields only and rotates by local day', () => {
  const dir = tmp(), file = path.join(dir, 'herdr-states.jsonl');
  let t = new Date(2026, 11, 9, 23, 59).getTime();
  const log = createHerdrStateLog({ dir, now: () => t });
  log.record({ ts: 'a', kind: 'agent', lane: 3, pane: 'p1', agent: 'codex', from: null, to: 'working', title: PROMPT, text: PROMPT, cwd: 'C:\\x' });
  log.record({ ts: 'b', kind: 'herdr', from: 'connected', to: 'unavailable', error: 'io', pane: 'p1' });
  const day1 = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(day1, [
    { ts: 'a', kind: 'agent', lane: 3, pane: 'p1', agent: 'codex', from: null, to: 'working' },
    { ts: 'b', kind: 'herdr', from: 'connected', to: 'unavailable', error: 'io' },
  ]);
  const yesterday = new Date(2026, 11, 9, 23, 59);
  fs.utimesSync(file, yesterday, yesterday);
  t = new Date(2026, 11, 10, 0, 1).getTime();
  log.record({ ts: 'c', kind: 'agent', lane: null, pane: 'p2', agent: 'claude', from: 'idle', to: null });
  assert.equal(fs.readFileSync(path.join(dir, 'herdr-states-2026-12-09.jsonl'), 'utf8').trim().split('\n').length, 2);
  assert.deepEqual(fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l).ts), ['c']);
  assert.equal(localDay(t), '2026-12-10');
});

test('redaction masks the board patterns plus bearer, key=value and key bodies', () => {
  const mask = (s) => s.replace(/\bsk-[A-Za-z0-9_-]{20,}\b/g, '[SECRET]');
  const fake = 'sk-' + 'Fixture0'.repeat(4);
  const body = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQ';
  const out = [`key ${fake}`, 'Authorization: Bearer Fixturetoken0123456789abc', 'password=Hunter2fixture', `export API_KEY="abcdef123456"`, body, '-'.repeat(60), 'commit 3f2a9c1d0e8b7a6f5e4d3c2b1a0f9e8d7c6b5a49 ok']
    .map((l) => redactPaneLine(l, mask));
  assert.deepEqual(out, ['key [SECRET]', 'Authorization: Bearer [SECRET]', 'password=[SECRET]', 'export API_KEY="[SECRET]"', '[SECRET]', '-'.repeat(60), 'commit 3f2a9c1d0e8b7a6f5e4d3c2b1a0f9e8d7c6b5a49 ok']);
  assert.equal(overlapLength(['a', 'b', 'c'], ['b', 'c', 'd']), 2);
  assert.equal(overlapLength(['x', 'x'], ['x', 'x', 'y']), 2);
  assert.equal(overlapLength(['a'], ['b']), 0);
});

// A fake Herdr pane: `history` lines then a screen of `rows` rows; pane.read 'recent' = last n lines of all, 'visible' = the screen.
function fakePane(rows = 5) {
  const p = { history: [], screen: [], fail: false, calls: [] };
  p.request = async (_ep, method, params) => {
    p.calls.push(method);
    assert.equal(method, 'pane.read', 'the archive never writes to Herdr');
    if (p.fail) throw Object.assign(new Error('gone'), { code: 'herdr-error' });
    const all = [...p.history, ...p.screen], text = params.source === 'visible' ? p.screen : all.slice(-(params.lines || 80));
    return { type: 'pane_read', read: { pane_id: params.pane_id, source: params.source, text: text.join('\n') + '\n', revision: 0, truncated: false } };
  };
  p.print = (...lines) => { for (const l of lines) { p.screen.push(l); if (p.screen.length > rows) p.history.push(p.screen.shift()); } };
  return p;
}
const archived = (dir, lane, day) => fs.readFileSync(path.join(dir, String(lane), `${day}.log`), 'utf8').split('\n').filter(Boolean);
const content = (lines) => lines.filter((l) => !l.startsWith('--- '));

test('pane archive appends only lines that left the screen, without repeats, across restarts', async () => {
  const dir = tmp(), pane = fakePane(5), t = new Date(2026, 11, 9, 12, 0, 0).getTime(), day = '2026-12-09';
  const make = () => createHerdrPaneArchive({ dir, endpoint: 'x', request: pane.request, now: () => t });
  let a = make();
  pane.print(...Array.from({ length: 12 }, (_, i) => `out ${i + 1}`));
  await a.poll(9, 'w1:p1');
  assert.deepEqual(content(archived(dir, 9, day)), Array.from({ length: 7 }, (_, i) => `out ${i + 1}`));
  pane.screen[4] = 'spinner frame 2'; // TUI redraw on screen: nothing new above it
  await a.poll(9, 'w1:p1');
  pane.print('out 13', 'out 14');
  await a.poll(9, 'w1:p1');
  assert.deepEqual(content(archived(dir, 9, day)).slice(-3), ['out 7', 'out 8', 'out 9']);
  a = make(); // board restart: the overlap base comes from the file
  pane.print('out 15');
  await a.poll(9, 'w1:p1');
  const all = content(archived(dir, 9, day));
  assert.equal(new Set(all).size, all.length, 'no line archived twice');
  assert.equal(all.at(-1), 'out 10');
  assert.ok(archived(dir, 9, day).some((l) => /^--- 12:00:00 вкладка w1:p1 ---$/.test(l)));
});

test('pane archive marks a gap, masks secrets, keeps the last screen and respects the daily cap', async () => {
  const dir = tmp(), pane = fakePane(3), t = new Date(2026, 11, 9, 8, 30, 5).getTime(), day = '2026-12-09';
  const fake = 'sk-' + 'Fixture0'.repeat(4);
  const a = createHerdrPaneArchive({ dir, endpoint: 'x', request: pane.request, now: () => t, mask: (s) => s.split(fake).join('[SECRET]'), readLines: 4 });
  pane.print('a1', 'a2', 'a3', 'a4');
  await a.poll('lane 2', 'w1:p1');
  pane.print('b1', 'b2', 'b3', 'b4', 'b5', 'b6', `token in output ${fake}`, 'b8', 'b9', 'b10'); // more than the 4-line read window
  await a.poll('lane 2', 'w1:p1');
  let lines = archived(dir, 'lane_2', day);
  assert.ok(lines.some((l) => l.includes('нет совпадения с прошлым чтением')), 'a gap is marked');
  assert.ok(lines.includes('token in output [SECRET]') && !lines.join('\n').includes(fake));
  pane.fail = true; // the pane is gone
  await a.poll('lane 2', 'w1:p1');
  lines = archived(dir, 'lane_2', day);
  assert.deepEqual(lines.slice(-4), ['--- 08:30:05 последний экран вкладки w1:p1 ---', 'b8', 'b9', 'b10']);
  assert.ok(pane.calls.every((m) => m === 'pane.read'));

  const capped = tmp(), p2 = fakePane(1);
  const c = createHerdrPaneArchive({ dir: capped, endpoint: 'x', request: p2.request, now: () => t, maxDayBytes: 40 });
  p2.print(...Array.from({ length: 6 }, (_, i) => `line number ${i}`)); await c.poll(1, 'p');
  p2.print('more 1', 'more 2'); await c.poll(1, 'p');
  p2.print('more 3', 'more 4'); await c.poll(1, 'p');
  const capLines = archived(capped, 1, day);
  assert.equal(capLines.filter((l) => l.includes('предел')).length, 1, 'one cap notice per day');
  assert.ok(!capLines.some((l) => l.startsWith('more')), 'nothing written after the cap');
});
