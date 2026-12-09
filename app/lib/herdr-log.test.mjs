// HERDR-LOG-1 a) + b): transition journal and per-lane pane archive.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHerdrAdapter } from './herdr-adapter.mjs';
import { createHerdrStateLog, createHerdrPaneArchive, redactPaneLine, overlapLength, localDay } from './herdr-log.mjs';

const dirs = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'herdr-log-test-')); dirs.push(d); return d; };
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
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
  assert.ok(events.every((e) => !JSON.stringify(e).includes(PROMPT) && !JSON.stringify(e).includes('lane\\\\')));
});

test('state log writes whitelisted fields with local time and rotates by local day', () => {
  const dir = tmp(), file = path.join(dir, 'herdr-states.jsonl');
  let t = new Date(2026, 11, 9, 23, 59).getTime();
  const touch = () => fs.utimesSync(file, new Date(t), new Date(t)); // the file's day follows the injected clock, not the real one
  const log = createHerdrStateLog({ dir, now: () => t });
  log.record({ ts: 'ignored', kind: 'agent', lane: 3, pane: 'p1', agent: 'codex', from: null, to: 'working', title: PROMPT, text: PROMPT, cwd: 'C:\\x' }); touch();
  log.record({ kind: 'herdr', from: 'connected', to: 'unavailable', error: 'io', pane: 'p1' }); touch();
  const day1 = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.match(day1[0].ts, /^2026-12-09T23:59:00[+-]\d\d:\d\d$/);
  assert.deepEqual(day1.map(({ ts, ...rest }) => rest), [
    { kind: 'agent', lane: 3, pane: 'p1', agent: 'codex', from: null, to: 'working' },
    { kind: 'herdr', from: 'connected', to: 'unavailable', error: 'io' },
  ]);
  t = new Date(2026, 11, 10, 0, 1).getTime();
  log.record({ kind: 'agent', lane: null, pane: 'p2', agent: 'claude', from: 'idle', to: null });
  assert.equal(fs.readFileSync(path.join(dir, 'herdr-states-2026-12-09.jsonl'), 'utf8').trim().split('\n').length, 2);
  assert.deepEqual(fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l).ts.slice(0, 16)), ['2026-12-10T00:01']);
  assert.equal(localDay(t), '2026-12-10');
});

test('state log keeps appending when rotation fails and reports it once', () => {
  const dir = tmp(), file = path.join(dir, 'herdr-states.jsonl'), notes = [];
  fs.writeFileSync(file, '{"old":1}\n'); fs.utimesSync(file, new Date(2026, 11, 8, 12), new Date(2026, 11, 8, 12));
  fs.mkdirSync(path.join(dir, 'herdr-states-2026-12-08.jsonl')); // a folder where the dated file should go: rotation fails
  const log = createHerdrStateLog({ dir, now: () => new Date(2026, 11, 9, 9).getTime(), log: (m) => notes.push(m) });
  log.record({ kind: 'herdr', from: 'connecting', to: 'connected' });
  log.record({ kind: 'herdr', from: 'connected', to: 'unavailable' });
  assert.equal(fs.readFileSync(file, 'utf8').trim().split('\n').length, 3);
  assert.equal(notes.length, 1); assert.match(notes[0], /herdr-states rotation failed/);
});

test('redaction masks board patterns, named secrets, URL passwords, JWTs and key bodies; ordinary output stays', () => {
  const mask = (s) => s.replace(/\bsk-[A-Za-z0-9_-]{20,}\b|\bboard-only-\w+/g, '[SECRET]'); // stands in for the board's maskSecrets
  const r = (l) => redactPaneLine(l, mask);
  const cases = [
    [`key sk-${'Fixture0'.repeat(4)}`, 'key [SECRET]'],
    ['x board-only-fixture y', 'x [SECRET] y'],
    ['Authorization: Bearer Fixturetoken0123456789abc', 'Authorization: Bearer [SECRET]'],
    ['Authorization: Basic Zml4dHVyZTpmaXh0dXJl', 'Authorization: Basic [SECRET]'],
    ['password=Hunter2fixture', 'password=[SECRET]'],
    ['DB_PASSWORD=fixturepass99', 'DB_PASSWORD=[SECRET]'],
    ['AWS_SECRET_ACCESS_KEY=Fixture/Secret+Key0123456789abcdefGHIJ', 'AWS_SECRET_ACCESS_KEY=[SECRET]'],
    ['CLIENT_SECRET=fixturesecret', 'CLIENT_SECRET=[SECRET]'],
    ['  "refresh_token": "fixture-refresh-0123456789",', '  "refresh_token": "[SECRET]",'],
    ['export API_KEY="abcdef123456"', 'export API_KEY="[SECRET]"'],
    ['postgres://app:fixturepw@db.local:5432/x', 'postgres://app:[SECRET]@db.local:5432/x'],
    [`github_pat_${'Fixture0'.repeat(4)}`, '[SECRET]'],
    ['token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmaXh0dXJlIn0.Zml4dHVyZXNpZ25hdHVyZQ', 'token [SECRET]'],
    ['Fixture0Fixture0Fixture0abc_-12 (wrapped tail)', '[SECRET] (wrapped tail)'],
    ['MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQ', '[SECRET]'],
    ['"dbPassword": "fixture1"', '"dbPassword": "[SECRET]"'],
    ['appSecret=fixture2x', 'appSecret=[SECRET]'],
    ['sessionToken: fx12', 'sessionToken: [SECRET]'],
    ['PGPASSWORD=fixture3 psql', 'PGPASSWORD=[SECRET] psql'],
    ['MYSQL_PWD=fx1234', 'MYSQL_PWD=[SECRET]'],
    ['DB_PASS=fx1234', 'DB_PASS=[SECRET]'],
    ['login --password fixture4', 'login --password [SECRET]'],
    ['curl -u admin:fixture5 https://x.local', 'curl -u admin:[SECRET] https://x.local'],
    ['"Blob": "Fx/Secret+Key0123456789abcdefGHIJ"', '"Blob": "[SECRET]"'],
  ];
  for (const [input, want] of cases) assert.equal(r(input), want, input);
  for (const keep of ['-'.repeat(60), 'commit 3f2a9c1d0e8b7a6f5e4d3c2b1a0f9e8d7c6b5a49 ok', 'see https://github.com/Owner/Repo2Name/pull/123',
    'C:/Users/Fixture/AppData/Local/Temp/claude/s/793011157659/scratchpad', 'max_tokens: 4096, tokens used 1234567', 'secret: true', 'Get-CimInstance Win32_OperatingSystem',
    'mkdir -p D:\\project\\x', '"src/Components/Widget2.tsx"', 'bypass=enabled', 'tokenizer: cl100k'])
    assert.equal(r(keep), keep);
  assert.equal(overlapLength(['a', 'b', 'c'], ['b', 'c', 'd']), 2);
  assert.equal(overlapLength(['x', 'x'], ['x', 'x', 'y']), 2);
  assert.equal(overlapLength(['a'], ['b']), 0);
});

// A fake Herdr pane: history rows, then screen rows up to the cursor, then optional footer rows below the cursor.
// pane.read 'recent' = last n rows of history + screen (it ends at the cursor), 'visible' = screen + footer.
function fakePane(rows = 5) {
  const p = { history: [], screen: [], footer: [], fail: false, calls: [] };
  p.request = async (_ep, method, params) => {
    p.calls.push(method);
    assert.equal(method, 'pane.read', 'the archive never writes to Herdr');
    if (p.fail) throw Object.assign(new Error('gone'), { code: 'herdr-error' });
    const all = [...p.history, ...p.screen], text = params.source === 'visible' ? [...p.screen, ...p.footer] : all.slice(-(params.lines || 80));
    return { type: 'pane_read', read: { pane_id: params.pane_id, source: params.source, text: text.join('\n') + '\n', revision: 0, truncated: false } };
  };
  p.print = (...lines) => { for (const l of lines) { p.screen.push(l); if (p.screen.length + p.footer.length > rows) p.history.push(p.screen.shift()); } };
  return p;
}
const archived = (dir, lane, day) => fs.readFileSync(path.join(dir, String(lane), `${day}.log`), 'utf8').split('\n').filter(Boolean);
const content = (lines) => lines.filter((l) => !l.startsWith('--- '));
const history = (lines) => { let screen = false; return lines.filter((l) => (l.startsWith('--- ') ? ((screen = l.includes('последний экран')), false) : !screen)); };
const out = (from, n) => Array.from({ length: n }, (_, i) => `out ${from + i}`);

test('pane archive appends only lines that left the screen, without repeats, across restarts', async () => {
  const dir = tmp(), pane = fakePane(5), t = new Date(2026, 11, 9, 12, 0, 0).getTime(), day = '2026-12-09';
  const make = () => createHerdrPaneArchive({ dir, endpoint: 'x', request: pane.request, now: () => t });
  let a = make();
  pane.print(...out(1, 12));
  await a.poll(9, 'w1:p1');
  assert.deepEqual(content(archived(dir, 9, day)), out(1, 7));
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

test('pane archive: a cursor above a TUI footer neither archives the footer nor holds history back', async () => {
  const dir = tmp(), pane = fakePane(8);
  pane.footer = ['> prompt box', 'status: fixture'];
  pane.print(...out(1, 14)); // screen rows up to the cursor: 6, history: 8
  const a = createHerdrPaneArchive({ dir, endpoint: 'x', request: pane.request, now: () => new Date(2026, 11, 9, 7).getTime() });
  await a.poll(4, 'p');
  assert.deepEqual(content(archived(dir, 4, '2026-12-09')), out(1, 8));
});

test('pane archive survives a Herdr blip without repeats and saves the last screen only when the pane is really gone', async () => {
  const dir = tmp(), pane = fakePane(4), day = '2026-12-09';
  let t = new Date(2026, 11, 9, 8, 30, 5).getTime();
  const make = () => createHerdrPaneArchive({ dir, endpoint: 'x', request: pane.request, now: () => t });
  const a = make();
  pane.print(...out(1, 10));
  await a.poll(1, 'w1:p1');
  pane.fail = true; await a.poll(1, 'w1:p1'); // one failed read
  a.flush(1); t += 10_000; a.flush(1); // the lane briefly had no pane in the snapshot
  pane.fail = false; pane.screen[3] = 'redrawn status row'; pane.print('out 11');
  await a.poll(1, 'w1:p1');
  let lines = archived(dir, 1, day);
  assert.ok(!lines.some((l) => l.includes('последний экран') || l.includes('нет совпадения')), lines.join('\n'));
  assert.deepEqual(content(lines), out(1, 7));

  pane.fail = true; await a.poll(1, 'w1:p1'); // now the pane is closed for good
  t += 30_000; a.flush(1);
  assert.ok(!archived(dir, 1, day).some((l) => l.includes('последний экран')), 'not before the grace period');
  t += 31_000; a.flush(1); a.flush(1);
  lines = archived(dir, 1, day);
  assert.equal(lines.filter((l) => l.includes('последний экран')).length, 1);
  assert.deepEqual(lines.slice(-5), ['--- 08:31:16 последний экран вкладки w1:p1 ---', 'out 8', 'out 9', 'redrawn status row', 'out 11']);

  const b = make(); // board restart after a saved screen: the screen is not history, the merge goes on
  pane.fail = false; pane.print('out 12', 'out 13');
  await b.poll(1, 'w1:p1');
  const hist = content(history(archived(dir, 1, day)));
  assert.equal(new Set(hist).size, hist.length, 'no history row twice');
  assert.deepEqual(hist.slice(-2), ['out 8', 'out 9']);
  assert.ok(!archived(dir, 1, day).some((l) => l.includes('нет совпадения')));
});

test('pane archive marks a gap, masks secrets, starts over on another pane and respects the daily cap', async () => {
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
  const other = fakePane(3); other.print('c1', 'c2', 'c3', 'c4', 'c5');
  const b = createHerdrPaneArchive({ dir, endpoint: 'x', request: (...x) => (x[2].pane_id === 'w1:p2' ? other : pane).request(...x), now: () => t });
  await b.poll('lane 2', 'w1:p1');
  await b.poll('lane 2', 'w1:p2'); // the lane moved to another pane: its last screen is saved, no false gap
  lines = archived(dir, 'lane_2', day);
  assert.deepEqual(lines.slice(-7), ['--- 08:30:05 последний экран вкладки w1:p1 ---', 'b8', 'b9', 'b10', '--- 08:30:05 вкладка w1:p2 ---', 'c1', 'c2']);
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

test('pane archive: a spinner changing between the two reads does not hold history back', async () => {
  const dir = tmp(), pane = fakePane(8);
  pane.footer = ['> prompt box', 'status: fixture'];
  pane.print(...out(1, 13), 'spinner 1'); // cursor row is the spinner
  const request = async (ep, method, params) => {
    const r = await pane.request(ep, method, params);
    if (params.source === 'visible') r.read.text = r.read.text.replace('spinner 1', 'spinner 2'); // redrawn between the reads
    return r;
  };
  const a = createHerdrPaneArchive({ dir, endpoint: 'x', request, now: () => new Date(2026, 11, 9, 7).getTime() });
  await a.poll(4, 'p');
  assert.deepEqual(content(archived(dir, 4, '2026-12-09')), out(1, 8));
});

test('pane archive: moving to another pane after the grace period starts a new history without a gap mark', async () => {
  const dir = tmp(), one = fakePane(3), two = fakePane(3);
  let t = new Date(2026, 11, 9, 9).getTime();
  one.print(...out(1, 6)); two.print('n1', 'n2', 'n3', 'n4', 'n5');
  const a = createHerdrPaneArchive({ dir, endpoint: 'x', request: (...x) => (x[2].pane_id === 'p2' ? two : one).request(...x), now: () => t });
  await a.poll(5, 'p1');
  a.flush(5); t += 61_000; a.flush(5); // p1 is gone, its screen is saved
  await a.poll(5, 'p2');
  const lines = archived(dir, 5, '2026-12-09');
  assert.ok(!lines.some((l) => l.includes('нет совпадения')), lines.join('\n'));
  assert.deepEqual(lines.slice(-3), ['--- 09:01:01 вкладка p2 ---', 'n1', 'n2']);
});

test('pane archive reports a write failure once to the server log', async () => {
  const dir = tmp(), p = fakePane(1), notes = [];
  fs.writeFileSync(path.join(dir, '6'), 'a file where the lane folder should be');
  const a = createHerdrPaneArchive({ dir, endpoint: 'x', request: p.request, now: () => new Date(2026, 11, 9).getTime(), log: (m) => notes.push(m) });
  p.print('x', 'y'); await a.poll(6, 'p');
  p.print('z'); await a.poll(6, 'p');
  assert.equal(notes.length, 1); assert.match(notes[0], /herdr-panes write failed/);
});

test('pane archive keeps a dot-only lane name inside its folder', async () => {
  const dir = tmp(), p = fakePane(1); p.print('x', 'y');
  const a = createHerdrPaneArchive({ dir: path.join(dir, 'panes'), endpoint: 'x', request: p.request, now: () => new Date(2026, 11, 9).getTime() });
  await a.poll('..', 'p');
  assert.deepEqual(fs.readdirSync(dir), ['panes']);
  assert.ok(fs.existsSync(path.join(dir, 'panes', '_..', '2026-12-09.log')));
});
