import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { createChatTerminal, chatTerminalAsset } from './chats-terminal.mjs';

async function request(terminal, query, body, headers = {}) {
  const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
  req.method = body ? 'POST' : 'GET';
  req.url = '/api/chat-terminal?' + new URLSearchParams(query);
  req.headers = { host: '127.0.0.1:7090', origin: 'http://127.0.0.1:7090', 'x-loops-token': 'fixture', ...headers };
  let status, data;
  await terminal.handle(req, {
    writeHead(code) { status = code; },
    end(text) { data = JSON.parse(text); },
  });
  return { status, data };
}

test('two live terminal sessions execute and isolate real commands', { timeout: 20_000 }, async () => {
  const folder = path.resolve('.');
  const projects = () => ({ demo: { folder }, another: { folder } });
  const terminal = createChatTerminal({ token: 'fixture', projects });
  try {
    assert.equal((await request(terminal, { project: 'demo' }, null, { origin: 'http://localhost:8090' })).status, 403);
    const create = () => request(terminal, { project: 'demo' }, { action: 'create', cols: 80, rows: 24 });
    const first = await create(), second = await create();
    assert.equal(first.status, 201, JSON.stringify(first.data));
    assert.equal(second.status, 201, JSON.stringify(second.data));
    const { id } = first.data.session;
    const query = { project: 'demo', session: id };
    const alternate = { project: 'demo', session: second.data.session.id };
    assert.equal((await request(terminal, { project: 'another', session: id })).status, 404);
    assert.equal((await request(terminal, query, { action: 'resize', cols: 90, rows: 27 })).status, 200);
    const windows = process.platform === 'win32';
    const command = windows ? "Write-Output ('VABES_' + 'TERMINAL'); (Get-Location).Path; Write-Output ('VABES_PID=' + $PID)\r" : "printf 'VABES_%s\\n' TERMINAL; pwd; printf 'VABES_PID=%s\\n' $$\r";
    assert.equal((await request(terminal, query, { action: 'write', data: command })).status, 200);
    let response;
    for (let attempt = 0; attempt < 80; attempt++) {
      response = await request(terminal, query);
      if (/VABES_PID=\d+/.test(response.data.output)) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.match(response.data.output, /VABES_TERMINAL/);
    assert.equal(response.data.output.includes(folder), true);
    assert.equal((await request(terminal, { ...query, cursor: String(response.data.cursor) })).data.output.includes('VABES_TERMINAL'), false);
    assert.doesNotMatch((await request(terminal, alternate)).data.output, /VABES_TERMINAL/);
    const pid = Number(response.data.output.match(/VABES_PID=(\d+)/)?.[1]);
    assert.ok(pid > 0);
    assert.equal((await request(terminal, query, { action: 'close' })).status, 200);
    if (windows) assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
    assert.deepEqual((await request(terminal, { project: 'demo' })).data.sessions.map(row => row.id), [alternate.session]);
  } finally { terminal.dispose(); }
});

test('terminal assets are served by an exact allowlist', () => {
  assert.ok(chatTerminalAsset('/chat-terminal/xterm.js')?.data.length > 10_000);
  assert.ok(chatTerminalAsset('/chat-terminal/xterm.css')?.data.length > 100);
  assert.ok(chatTerminalAsset('/chat-terminal/fit.js')?.data.length > 100);
  assert.equal(chatTerminalAsset('/chat-terminal/../package.json'), null);
});

test('external-open shell session invokes onSessionClose on close, action close and shell exit', async () => {
  const exitListeners = new Set();
  const pty = {
    pid: 999998,
    write() {},
    resize() {},
    onData: () => ({ dispose() {} }),
    onExit(fn) { exitListeners.add(fn); return { dispose: () => exitListeners.delete(fn) }; },
  };
  const closed = [];
  const terminal = createChatTerminal({
    token: 'fixture',
    projects: () => ({ demo: { folder: path.resolve('.') } }),
    spawn: () => pty,
    onSessionClose: (session, reason) => closed.push({ id: session.id, reason: reason || 'user-close', key: session.externalOpenKey }),
  });
  try {
    const viaApi = terminal.createShellSession('demo', { externalOpenKey: 'vabes|architect|chat-a' });
    assert.equal(viaApi.ok, true);
    const id = viaApi.session.id;
    assert.equal(terminal.closeShellSession(id), true);
    assert.equal(closed.length, 1);
    assert.equal(closed[0].key, 'vabes|architect|chat-a');
    const viaHttp = await request(terminal, { project: 'demo' }, {
      action: 'create', cols: 80, rows: 24, externalOpenKey: 'vabes|architect|chat-b',
    });
    assert.equal(viaHttp.status, 201);
    assert.equal((await request(terminal, { project: 'demo', session: viaHttp.data.session.id }, { action: 'close' })).status, 200);
    assert.equal(closed.length, 2);
    const viaExit = terminal.createShellSession('demo', { externalOpenKey: 'vabes|architect|chat-c' });
    const exitId = viaExit.session.id;
    for (const listener of exitListeners) listener({ exitCode: 0 });
    assert.ok(closed.some((row) => row.id === exitId && row.reason === 'shell-exit'));
  } finally {
    terminal.dispose();
  }
});

test('interactive terminal output wakes a waiting read without a polling delay', async () => {
  const dataListeners = new Set();
  const exitListeners = new Set();
  const pty = {
    pid: 999999,
    write() {},
    resize() {},
    onData(fn) { dataListeners.add(fn); return { dispose: () => dataListeners.delete(fn) }; },
    onExit(fn) { exitListeners.add(fn); return { dispose: () => exitListeners.delete(fn) }; },
  };
  const terminal = createChatTerminal({
    token: 'fixture', projects: () => ({ demo: { folder: path.resolve('.') } }), spawn: () => pty,
  });
  try {
    const created = await request(terminal, { project: 'demo' }, { action: 'create', cols: 80, rows: 24 });
    assert.equal(created.status, 201);
    const query = { project: 'demo', session: created.data.session.id, cursor: '0', wait: '1' };
    let settled = false;
    const waiting = request(terminal, query).then(reply => { settled = true; return reply; });
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(settled, false);
    for (const listener of dataListeners) listener('prompt> ');
    const reply = await Promise.race([
      waiting,
      new Promise((_, reject) => setTimeout(() => reject(new Error('waiting read did not wake')), 250)),
    ]);
    assert.equal(reply.status, 200);
    assert.equal(reply.data.output, 'prompt> ');
    assert.equal(reply.data.waitSupported, true);
    const ordinary = await request(terminal, { project: 'demo', session: created.data.session.id, cursor: String(reply.data.cursor) });
    assert.equal(ordinary.data.waitSupported, undefined);
    for (const listener of exitListeners) listener({ exitCode: 0 });
  } finally { terminal.dispose(); }
});


test('aborting a PTY read releases its waiter immediately without writing to the closed response', async () => {
  let exit;
  const pty = {
    pid: 999999,
    onData: () => ({ dispose() {} }),
    onExit(fn) { exit = fn; return { dispose() {} }; },
  };
  const terminal = createChatTerminal({ token: 'fixture', projects: () => ({ demo: { folder: path.resolve('.') } }), spawn: () => pty });
  const response = new EventEmitter();
  response.writeHead = () => assert.fail('attempted to write to an aborted response');
  try {
    const { data } = await request(terminal, { project: 'demo' }, { action: 'create' });
    const req = { method: 'GET', headers: { host: '127.0.0.1:7090', 'x-loops-token': 'fixture' },
      url: '/api/chat-terminal?' + new URLSearchParams({ project: 'demo', session: data.session.id, cursor: '0', wait: '1' }) };
    let completed = false;
    const waiting = terminal.handle(req, response).then(() => { completed = true; });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(response.listenerCount('close'), 1);
    response.destroyed = true;
    response.emit('close');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(completed, true);
    assert.equal(response.listenerCount('close'), 0);
    await waiting;
  } finally {
    exit?.({ exitCode: 0 });
    terminal.dispose();
  }
});

test('project cycle tabs stream output, reject foreign lanes, and detach without stopping a run', async () => {
  const project = 'demo';
  const folder = path.resolve('.');
  const calls = [];
  let running = true;
  let clock = 0;
  const chunks = ['start\r\n'];
  const cycles = {
    list: key => key === project ? [{ id: 9, name: 'Fixture', once: true }] : [],
    open(key, id, mode) {
      calls.push([key, id, mode]);
      if (key !== project || id !== 9) return { ok: false, status: 404, error: 'cycle-unknown' };
      return { ok: true, name: 'Fixture', running: () => running,
        read: () => chunks.shift() || '', exitCode: () => 0 };
    },
  };
  const terminal = createChatTerminal({
    token: 'fixture', projects: () => ({ demo: { folder }, foreign: { folder } }), cycles, now: () => clock,
  });
  const run = { action: 'run-cycle', lane: 9, mode: 'once' };
  const listing = await request(terminal, { project });
  assert.deepEqual(listing.data.lanes, [{ id: 9, name: 'Fixture', once: true }]);
  assert.equal((await request(terminal, { project: 'foreign' }, run)).status, 404);
  assert.equal((await request(terminal, { project }, { ...run, lane: '9' })).status, 400);
  const started = await request(terminal, { project }, run);
  assert.equal(started.status, 201);
  assert.equal(started.data.session.kind, 'cycle');
  const query = { project, session: started.data.session.id };
  assert.equal((await request(terminal, { ...query, project: 'foreign' })).status, 404);
  assert.equal((await request(terminal, { project }, run)).data.error, 'cycle-active');
  assert.equal((await request(terminal, { project }, { ...run, mode: 'cycle' })).data.session.id, query.session);
  assert.equal(calls.length, 2);
  const first = await request(terminal, query);
  assert.match(first.data.output, /start/);
  chunks.push('provider output\r\n');
  clock += 500;
  const update = await request(terminal, { ...query, cursor: first.data.cursor });
  assert.equal(update.data.output, 'provider output\r\n');
  assert.equal((await request(terminal, query, { action: 'write', data: 'do not forward' })).status, 409);
  running = false;
  chunks.push('finish\r\n');
  clock += 500;
  const end = await request(terminal, { ...query, cursor: update.data.cursor });
  assert.equal(end.data.running, false);
  assert.equal(end.data.output, 'finish\r\n');
  assert.equal(end.data.exitCode, 0);
  running = true;
  const next = await request(terminal, { project }, { ...run, mode: 'cycle' });
  assert.equal((await request(terminal, { project, session: next.data.session.id }, { action: 'close' })).status, 200);
  assert.equal(running, true);
});

test('concurrent launch requests cannot start the same lane twice while opening asynchronously', async () => {
  let signalEntered, release;
  const entered = new Promise(resolve => { signalEntered = resolve; });
  const opening = new Promise(resolve => { release = resolve; });
  let calls = 0;
  const terminal = createChatTerminal({
    token: 'fixture',
    projects: () => ({ demo: { folder: path.resolve('.') } }),
    cycles: {
      list: async () => [{ id: 9, name: 'Fixture', once: true }],
      open: () => { calls++; signalEntered(); return opening; },
    },
  });
  const project = { project: 'demo' };
  const body = { action: 'run-cycle', lane: 9, mode: 'once' };
  const first = request(terminal, project, body);
  try {
    await entered;
    assert.deepEqual(await request(terminal, project, body), {
      status: 409, data: { ok: false, error: 'cycle-starting' },
    });
    assert.equal((await request(terminal, project)).data.lanes.length, 1);
    assert.equal(calls, 1);
  } finally {
    release({ ok: true, name: 'Fixture', running: () => true, read: () => '', exitCode: () => 0 });
    try { assert.equal((await first).status, 201); } finally { terminal.dispose(); }
  }
});

test('cycle reads share a bounded async sample without tailing any tab during project listing', async () => {
  let clock = 0, reads = 0, signalReading, release;
  const reading = new Promise(resolve => { signalReading = resolve; });
  const sample = new Promise(resolve => { release = resolve; });
  const terminal = createChatTerminal({
    token: 'fixture',
    projects: () => ({ demo: { folder: path.resolve('.') } }),
    now: () => clock,
    cycles: {
      list: () => [],
      open: () => ({
        ok: true, name: 'Fixture', running: () => true, exitCode: () => 0,
        read() { reads++; signalReading(); return sample; },
      }),
    },
  });
  const project = { project: 'demo' };
  const started = await request(terminal, project, { action: 'run-cycle', lane: 9, mode: 'once' });
  const query = { ...project, session: started.data.session.id, cursor: 0 };
  const first = request(terminal, query);
  const second = request(terminal, query);
  try {
    await reading;
    assert.equal((await request(terminal, project)).status, 200);
    assert.equal(reads, 1);
    release('one sample\r\n');
    const [a, b] = await Promise.all([first, second]);
    assert.deepEqual(a, b);
    assert.equal(a.data.output, 'one sample\r\n');
    assert.equal((await request(terminal, { ...query, cursor: a.data.cursor })).data.output, '');
    assert.equal(reads, 1);
    clock += 500;
    await request(terminal, query);
    assert.equal(reads, 2);
  } finally {
    release('');
    await Promise.allSettled([first, second]);
    terminal.dispose();
  }
});

test('completed offscreen cycle tabs can free capacity without evicting live work or losing output on a rejected launch', async () => {
  const live = new Set();
  const projects = () => ({ demo: { folder: path.resolve('.') }, another: { folder: path.resolve('.') } });
  const terminal = createChatTerminal({
    token: 'fixture', projects,
    cycles: {
      list: () => [],
      open(key, lane) {
        if (lane === 90) return { ok: false, error: 'cycle-hold' };
        live.add(lane);
        return {
          ok: true, name: 'Fixture ' + lane, running: () => live.has(lane),
          read: ({ flush }) => flush ? 'completed ' + lane + '\r\n' : '', exitCode: () => 0,
        };
      },
    },
  });
  const open = (lane, project = 'demo') => request(terminal, { project }, { action: 'run-cycle', lane, mode: 'once' });
  try {
    const foreign = (await open(1, 'another')).data.session.id;
    const retired = (await open(2)).data.session.id;
    for (let lane = 3; lane <= 12; lane++) assert.equal((await open(lane)).status, 201);
    assert.equal((await open(13)).status, 201);
    assert.equal((await open(14)).data.error, 'session-limit');
    live.delete(1);
    live.delete(2);
    assert.equal((await open(90)).data.error, 'cycle-hold');
    assert.equal((await request(terminal, { project: 'demo', session: retired })).data.output, 'completed 2\r\n');
    assert.equal((await open(14)).status, 201);
    assert.equal((await request(terminal, { project: 'demo', session: retired })).status, 404);
    assert.equal((await request(terminal, { project: 'another', session: foreign })).data.output, 'completed 1\r\n');
    assert.equal((await request(terminal, { project: 'demo', session: foreign })).status, 404);
    assert.equal((await request(terminal, { project: 'demo' })).data.sessions.length, 12);
  } finally { terminal.dispose(); }
});

test('attach returns cycle-not-active without opening and reuses the same tab twice', async () => {
  const project = 'demo';
  const folder = path.resolve('.');
  let opens = 0;
  let active = true;
  const cycles = {
    list: key => key === project ? [{ id: 9, name: 'Fixture', once: false, active, runKey: '10' }] : [],
    open(key, id, mode) {
      opens++;
      if (mode === 'attach' && key === project && id === 9 && active) {
        return { ok: true, name: 'Fixture', running: () => true, read: () => '', exitCode: () => null };
      }
      return { ok: false, status: 409, error: 'cycle-not-active' };
    },
  };
  const terminal = createChatTerminal({ token: 'fixture', projects: () => ({ demo: { folder } }), cycles });
  try {
    assert.equal((await request(terminal, { project }, { action: 'run-cycle', lane: 9, mode: 'attach' })).status, 201);
    assert.equal((await request(terminal, { project }, { action: 'run-cycle', lane: 9, mode: 'attach' })).status, 200);
    assert.equal((await request(terminal, { project }, { action: 'run-cycle', lane: 8, mode: 'attach' })).data.error, 'cycle-not-active');
    assert.equal(opens, 2);
    const attached = (await request(terminal, { project })).data.sessions.find(row => row.lane === 9);
    assert.equal((await request(terminal, { project, session: attached.id }, { action: 'close' })).status, 200);
    active = false;
    assert.equal((await request(terminal, { project }, { action: 'run-cycle', lane: 9, mode: 'attach' })).data.error, 'cycle-not-active');
  } finally { terminal.dispose(); }
});

test('hub scope lists registered project lanes and refuses cycle launches except attach', async () => {
  const folder = path.resolve('.');
  const root = fs.mkdtempSync(path.join(folder, 'vabes-cycle-hub-'));
  const cycles = {
    list: key => [{ id: key === 'demo' ? 1 : 2, name: 'Lane-' + key, once: false, active: key === 'demo' }],
    open: (key, lane, mode) => mode === 'attach' && key === 'demo'
      ? { ok: true, name: 'Lane-demo', running: () => true, read: () => '', exitCode: () => null }
      : { ok: false, error: 'unexpected' },
  };
  const terminal = createChatTerminal({
    token: 'fixture',
    projects: () => ({ demo: { folder, name: 'Demo' }, other: { folder, name: 'Other' } }),
    cycles,
    workspace: () => ({ projectsRoot: root }),
  });
  try {
    const list = await request(terminal, { project: 'all' });
    assert.equal(list.data.lanes.length, 2);
    assert.ok(list.data.lanes.every(row => row.project && row.projectName));
    assert.equal(list.data.lanes.find(row => row.project === 'other').projectName, 'Other');
    assert.equal((await request(terminal, { project: 'all' }, { action: 'run-cycle', lane: 1, mode: 'cycle' })).status, 400);
    assert.equal((await request(terminal, { project: 'all' }, { action: 'run-cycle', lane: 1, mode: 'once' })).status, 400);
    assert.equal((await request(terminal, { project: 'all' }, { action: 'run-cycle', lane: 1, mode: 'attach', project: 'demo' })).status, 201);
  } finally {
    terminal.dispose();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cycle tab limits are enforced per project before the global cap', async () => {
  const live = new Set();
  const terminal = createChatTerminal({
    token: 'fixture',
    projects: () => ({ demo: { folder: path.resolve('.') }, other: { folder: path.resolve('.') } }),
    cycles: {
      list: () => [],
      open(key, lane) {
        live.add(lane);
        return { ok: true, name: 'Fixture ' + lane, running: () => live.has(lane),
          read: ({ flush }) => flush ? 'done\r\n' : '', exitCode: () => 0 };
      },
    },
  });
  try {
    const open = (lane, project = 'demo') => request(terminal, { project }, { action: 'run-cycle', lane, mode: 'attach' });
    for (let lane = 1; lane <= 12; lane++) assert.equal((await open(lane)).status, 201);
    assert.equal((await open(13)).data.error, 'session-limit');
    assert.equal((await open(50, 'other')).status, 201);
    live.delete(1);
    assert.equal((await open(13)).status, 201);
  } finally { terminal.dispose(); }
});

test('live shell sessions do not exhaust cycle tab capacity', async () => {
  const exits = new Set();
  const terminal = createChatTerminal({
    token: 'fixture',
    projects: () => ({ demo: { folder: path.resolve('.') } }),
    spawn: () => ({
      onData() { return { dispose() {} }; },
      onExit(fn) { exits.add(fn); return { dispose: () => exits.delete(fn) }; },
    }),
    cycles: {
      list: () => [],
      open: () => ({ ok: true, name: 'Fixture', running: () => true, read: () => '', exitCode: () => 0 }),
    },
  });
  try {
    const project = { project: 'demo' };
    for (let i = 0; i < 12; i++) assert.equal((await request(terminal, project, { action: 'create' })).status, 201);
    assert.equal((await request(terminal, project, { action: 'create' })).data.error, 'session-limit');
    assert.equal((await request(terminal, project, { action: 'run-cycle', lane: 9, mode: 'once' })).status, 201);
  } finally {
    for (const exit of exits) exit({ exitCode: 0 });
    terminal.dispose();
  }
});

test('list GET includes endedLedger row after dispose with board-restart', async () => {
  const appRoot = fs.mkdtempSync(path.join(path.resolve('.'), 'vabes-term-ledger-'));
  const exits = new Set();
  const spawn = () => ({
    pid: 42,
    onData() { return { dispose() {} }; },
    onExit(fn) { exits.add(fn); return { dispose: () => exits.delete(fn) }; },
  });
  const projects = () => ({ demo: { folder: path.resolve('.') } });
  const terminal = createChatTerminal({ token: 'fixture', projects, appRoot, spawn });
  try {
    const created = await request(terminal, { project: 'demo' }, { action: 'create', cols: 80, rows: 24 });
    assert.equal(created.status, 201);
    const { id, name } = created.data.session;
    for (const exit of exits) exit({ exitCode: 0 });
    terminal.dispose();
    const fresh = createChatTerminal({ token: 'fixture', projects, appRoot, spawn });
    try {
      const list = await request(fresh, { project: 'demo' });
      assert.ok(Array.isArray(list.data.endedLedger));
      const row = list.data.endedLedger.find((entry) => entry.id === id && entry.reason === 'board-restart');
      assert.ok(row, JSON.stringify(list.data.endedLedger));
      assert.equal(row.name, name);
    } finally { fresh.dispose(); }
  } finally {
    fs.rmSync(appRoot, { recursive: true, force: true });
  }
});
