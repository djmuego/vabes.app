import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../chats-terminal-ui.js', import.meta.url), 'utf8');

function fixture({
  waitSupported = false,
  sessions = [{ id: 'one', name: 'PowerShell 1', running: true }],
  lanes = [],
  respond,
  stream = false,
} = {}) {
  const requests = [], timers = new Map(), terminals = [];
  let timerId = 0;
  const element = () => ({
    listeners: new Map(), dataset: {}, children: [], isConnected: true, visible: true, clientWidth: 800, clientHeight: 500,
    addEventListener(type, fn) { this.listeners.set(type, fn); },
    removeEventListener(type, fn) { if (this.listeners.get(type) === fn) this.listeners.delete(type); },
    setAttribute(name, value) { this[name] = value; },
    getAttribute(name) { return this[name] ?? null; },
    replaceChildren(...children) { this.children = children; if (children[0]?.value != null) this.value = children[0].value; },
    getClientRects() { return this.visible ? [{}] : []; },
    click() { if (!this.disabled) this.listeners.get('click')?.(); },
  });
  const selectors = ['[data-terminal-tabs]', '[data-terminal-surface]', '[data-terminal-status]',
    '[data-terminal-create]', '[data-terminal-close]', '[data-terminal-lane]',
    '[data-terminal-run-once]', '[data-terminal-run-cycle]'];
  function makeHost() {
    const nodes = new Map(selectors.map(selector => [selector, element()]));
    const host = element();
    host.querySelector = selector => nodes.get(selector);
    return host;
  }
  const host = makeHost();
  const document = { ...element(), createElement: element, hidden: false };
  const resizes = [];
  class Terminal {
    constructor(options) { this.options = options; this.cols = 80; this.rows = 24; this.output = []; terminals.push(this); }
    loadAddon() {}
    open() {}
    onData(fn) { this.send = fn; }
    onResize(fn) { this.resize = fn; }
    write(text, parsed) { this.output.push(text); if (parsed) (this.parsed ||= []).push(parsed); }
    reset() {}
    focus() {}
    dispose() { this.disposed = true; }
  }
  class Fit { fit() {} }
  const context = {
    URL, AbortController, TextDecoder, Terminal, FitAddon: { FitAddon: Fit },
    Option: class { constructor(name, value) { this.name = name; this.value = value; } },
    ResizeObserver: class {
      constructor(fn) { resizes.push(fn); }
      observe() {}
      disconnect() {}
    },
    location: { origin: 'http://127.0.0.1:7090' },
    document,
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    async fetch(url, init) {
      const parsed = new URL(url);
      const request = { url: parsed, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null, signal: init.signal };
      requests.push(request);
      const custom = respond?.(request);
      if (custom) return custom;
      const data = init.method === 'POST' ? { ok: true } : parsed.searchParams.has('session')
        ? { ok: true, id: 'one', running: true, output: '', cursor: 0, reset: false,
            ...(waitSupported ? { waitSupported: true } : {}) }
        : { ok: true, sessions: sessions.map(row => ({ ...row })), lanes, ...(stream ? { stream: true } : {}) };
      return { ok: true, json: async () => data };
    },
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: 'chats-terminal-ui.js' });
  const mount = (target, project = 'demo', options = {}) => context.VabesChatsTerminal.mount(target, { project, token: 'fixture', language: 'en', ...options });
  mount(host);
  return { requests, timers, terminals, host, makeHost, mount, resizes, document,
    suspend: context.VabesChatsTerminal.setProjectSuspended };
}

async function settle() {
  await new Promise(resolve => setImmediate(resolve));
}

const response = data => ({ ok: true, json: async () => data });

test('rapid typed characters and Enter share an ordered terminal write', async () => {
  const ui = fixture();
  await settle();
  const terminal = ui.terminals[0];
  assert.ok(terminal);
  for (const character of ['e', 'c', 'h', 'o', ' ', 'o', 'k', '\r']) terminal.send(character);
  await settle();
  const writes = ui.requests.filter(row => row.body?.action === 'write');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].body.data, 'echo ok\r');
  assert.equal(writes[0].url.searchParams.get('session'), 'one');
});

test('a large paste is chunked without losing the trailing Enter', async () => {
  const ui = fixture();
  await settle();
  const paste = 'x'.repeat(20_000);
  ui.terminals[0].send(paste);
  ui.terminals[0].send('\r');
  await settle();
  const writes = ui.requests.filter(row => row.body?.action === 'write');
  assert.ok(writes.length >= 2);
  assert.ok(writes.every(row => row.body.data.length <= 16384));
  assert.equal(writes.map(row => row.body.data).join(''), paste + '\r');
});

test('new client requests low-latency reads but throttles when the old server lacks support', async () => {
  const legacy = fixture();
  await settle();
  assert.ok(legacy.requests.some(row => row.url.searchParams.get('wait') === '1'));
  assert.ok([...legacy.timers.values()].some(timer => timer.ms === 260));
  const updated = fixture({ waitSupported: true });
  await settle();
  assert.ok([...updated.timers.values()].some(timer => timer.ms === 0));
});

test('cycle opens immediately while the previous shell read is still pending', async () => {
  let finishShell, finishLaunch;
  const cycle = { id: 'cycle', name: 'Project cycle', kind: 'cycle', running: true };
  const ui = fixture({
    lanes: [{ id: 7, name: 'Project cycle', once: true }],
    respond(request) {
      const session = request.url.searchParams.get('session');
      if (session === 'one') return new Promise(resolve => { finishShell = resolve; });
      if (request.body?.action === 'run-cycle') return new Promise(resolve => { finishLaunch = resolve; });
      if (session === 'cycle') return response({ ...cycle, output: 'cycle output', cursor: 12 });
    },
  });
  await settle();
  const shellRequest = ui.requests.find(row => row.url.searchParams.get('session') === 'one');
  const status = ui.host.querySelector('[data-terminal-status]');
  const runOnce = ui.host.querySelector('[data-terminal-run-once]');
  runOnce.click();
  assert.equal(status.textContent, 'Starting one iteration…');
  assert.equal(runOnce.disabled, true);
  assert.deepEqual(ui.requests.at(-1).body, { action: 'run-cycle', lane: 7, mode: 'once' });
  finishLaunch(response({ session: cycle }));
  await settle();
  assert.equal(shellRequest.signal.aborted, true);
  assert.equal(ui.requests.at(-1).url.searchParams.get('session'), 'cycle');
  assert.deepEqual(ui.terminals.at(-1).output, ['cycle output']);
  assert.equal(status.textContent, 'Live cycle output');
  finishShell(response({ output: 'stale shell output', cursor: 18, running: true }));
  await settle();
  assert.deepEqual(ui.terminals.at(-1).output, ['cycle output']);
});

test('completed output is read once and can be replayed when its tab is selected again', async () => {
  const cycle = { id: 'cycle', name: 'Completed cycle', kind: 'cycle', running: false, exitCode: 2 };
  const ui = fixture({
    sessions: [{ id: 'one', name: 'PowerShell 1', running: true }, cycle],
    respond(request) {
      if (request.url.searchParams.get('session') === cycle.id) {
        return response({ ...cycle, output: 'last output', cursor: 11 });
      }
    },
  });
  await settle();
  assert.deepEqual(ui.terminals.at(-1).output, ['last output']);
  assert.match(ui.host.querySelector('[data-terminal-status]').textContent, /error. Code 2/);
  assert.ok(![...ui.timers.values()].some(timer => [0, 260, 900].includes(timer.ms)));
  const tabs = ui.host.querySelector('[data-terminal-tabs]');
  tabs.children.find(tab => tab.textContent === 'PowerShell 1').click();
  await settle();
  tabs.children.find(tab => tab.textContent === 'Completed cycle').click();
  await settle();
  const reads = ui.requests.filter(row => row.url.searchParams.get('session') === cycle.id);
  assert.deepEqual(reads.map(row => row.url.searchParams.get('cursor')), ['0', '0']);
});

test('hiding pauses a live read and reopening resumes it with the same cursor', async () => {
  let reads = 0;
  const ui = fixture({
    respond(request) {
      if (!request.url.searchParams.has('session')) return;
      if (++reads === 1) return response({ running: true, output: 'first', cursor: 5 });
      return new Promise(() => {});
    },
  });
  await settle();
  const next = [...ui.timers].find(([, timer]) => timer.ms === 260);
  ui.timers.delete(next[0]);
  next[1].fn();
  const pending = ui.requests.at(-1);
  assert.equal(pending.url.searchParams.get('cursor'), '5');

  ui.host.visible = false;
  ui.resizes[0]();
  assert.equal(pending.signal.aborted, true);
  assert.ok(![...ui.timers.values()].some(timer => [0, 260, 900].includes(timer.ms)));
  ui.host.visible = true;
  ui.mount(ui.host);
  const resumed = ui.requests.at(-1);
  assert.notEqual(resumed, pending);
  assert.equal(resumed.url.searchParams.get('cursor'), '5');

  ui.document.hidden = true;
  ui.document.listeners.get('visibilitychange')();
  assert.equal(resumed.signal.aborted, true);
  ui.document.hidden = false;
  ui.document.listeners.get('visibilitychange')();
  assert.equal(ui.requests.at(-1).url.searchParams.get('cursor'), '5');
});

test('changing project aborts the disposed view and remembers the original tab', async () => {
  const ui = fixture({
    sessions: [
      { id: 'one', name: 'PowerShell 1', running: true },
      { id: 'two', name: 'PowerShell 2', running: true },
    ],
    respond(request) {
      if (request.url.searchParams.has('session')) return new Promise(() => {});
    },
  });
  await settle();
  ui.host.querySelector('[data-terminal-tabs]').children[0].click();
  const selected = ui.requests.at(-1);
  assert.equal(selected.url.searchParams.get('session'), 'one');
  ui.mount(ui.makeHost(), 'other');
  await settle();
  assert.equal(selected.signal.aborted, true);
  assert.equal(ui.requests.at(-1).url.searchParams.get('session'), 'two');
  const reopened = ui.makeHost();
  ui.mount(reopened);
  await settle();
  assert.equal(ui.requests.at(-1).url.searchParams.get('session'), 'one');
  assert.equal(reopened.querySelector('[data-terminal-tabs]').children[0]['aria-pressed'], 'true');
});

test('unconfirmed launch restores controls and reloads sessions without retrying the launch', async () => {
  const ui = fixture({
    lanes: [{ id: 7, name: 'Project cycle', once: true }],
    respond(request) {
      if (request.body?.action !== 'run-cycle') return;
      return new Promise((resolve, reject) => request.signal.addEventListener('abort', () => reject(request.signal.reason)));
    },
  });
  await settle();
  const run = ui.host.querySelector('[data-terminal-run-cycle]');
  run.click();
  assert.equal(run.disabled, true);
  const timeout = [...ui.timers].find(([, timer]) => timer.ms === 15000);
  ui.timers.delete(timeout[0]);
  timeout[1].fn();
  await settle();
  assert.equal(run.disabled, false);
  assert.match(ui.host.querySelector('[data-terminal-status]').textContent, /Launch was not confirmed/);
  assert.equal(ui.requests.filter(row => row.body?.action === 'run-cycle').length, 1);
  assert.equal(ui.requests.filter(row => !row.body && !row.url.searchParams.has('session')).length, 2);
});

test('prefers a runnable iteration and preserves an explicitly selected running lane', async () => {
  const ui = fixture({
    lanes: [
      { id: 1, name: 'Active cycle', once: true, active: true },
      { id: 2, name: 'Protected cycle', once: true, blocked: 'cycle-hold' },
      { id: 3, name: 'Ready cycle', once: true },
    ],
  });
  await settle();
  const select = ui.host.querySelector('[data-terminal-lane]');
  assert.equal(select.value, '3');
  assert.deepEqual(select.children.map(option => option.name), ['Active cycle · running', 'Protected cycle · on hold', 'Ready cycle']);
  select.value = '1';
  select.listeners.get('change')();
  const reopened = ui.makeHost();
  ui.mount(reopened);
  await settle();
  assert.equal(reopened.querySelector('[data-terminal-lane]').value, '1');
  assert.equal(reopened.querySelector('[data-terminal-run-cycle]').disabled, false);
  assert.equal(reopened.querySelector('[data-terminal-run-cycle]').title, 'Open the running cycle output.');
});

test('reopening retries an initial failed roster fetch', async () => {
  let rosters = 0;
  const ui = fixture({
    lanes: [{ id: '7', name: 'Project cycle', once: true }],
    respond(request) {
      if (!request.body && !request.url.searchParams.has('session') && ++rosters === 1) {
        return { ok: false, json: async () => ({ error: 'offline' }) };
      }
      if (request.body?.action === 'run-cycle') {
        return { ok: false, json: async () => ({ error: 'cycle-hold' }) };
      }
    },
  });
  await settle();
  const run = ui.host.querySelector('[data-terminal-run-once]');
  assert.equal(run.disabled, true);
  ui.mount(ui.host);
  await settle();
  assert.equal(run.disabled, false);
  run.click();
  await settle();
  assert.deepEqual(ui.requests.find(row => row.body?.action === 'run-cycle').body, { action: 'run-cycle', lane: 7, mode: 'once' });
  assert.match(ui.host.querySelector('[data-terminal-status]').textContent, /on hold/);
  assert.equal(run.disabled, false);
});

test('project switching drains accepted input to the original session in order', async () => {
  let finishFirstWrite;
  const ui = fixture({
    respond(request) {
      if (request.body?.action === 'write' && request.body.data === 'a') {
        return new Promise(resolve => { finishFirstWrite = resolve; });
      }
    },
  });
  await settle();
  ui.terminals[0].send('a');
  ui.mount(ui.makeHost(), 'other');
  await settle();
  const pending = [...ui.timers].find(([, timer]) => timer.ms === 8);
  ui.timers.delete(pending[0]);
  pending[1].fn();
  ui.terminals.at(-1).send('other\r');
  await settle();
  ui.mount(ui.makeHost());
  await settle();
  ui.terminals.at(-1).send('b\r');
  const writes = () => ui.requests.filter(row => row.body?.action === 'write')
    .map(row => [row.url.searchParams.get('project'), row.url.searchParams.get('session'), row.body.data]);
  assert.deepEqual(writes(), [['demo', 'one', 'a'], ['other', 'one', 'other\r']]);
  finishFirstWrite(response({}));
  await settle();
  assert.deepEqual(writes(), [['demo', 'one', 'a'], ['other', 'one', 'other\r'], ['demo', 'one', 'b\r']]);
});

test('an ambiguous write discards only its own continuation and leaves the selected shell usable', async () => {
  let failWrite;
  const ui = fixture({
    sessions: [
      { id: 'one', name: 'PowerShell 1', running: true },
      { id: 'two', name: 'PowerShell 2', running: true },
    ],
    respond(request) {
      if (request.body?.data === 'uncertain\r') {
        return new Promise((resolve, reject) => { failWrite = reject; });
      }
    },
  });
  await settle();
  const tabs = ui.host.querySelector('[data-terminal-tabs]');
  tabs.children[0].click();
  ui.terminals.at(-1).send('uncertain\r');
  ui.terminals.at(-1).send('continuation\r');
  tabs.children[1].click();
  ui.terminals.at(-1).send('independent\r');
  failWrite(new TypeError('Connection lost'));
  await settle();
  assert.equal(ui.host.querySelector('[data-terminal-status]').textContent, '');
  tabs.children[0].click();
  ui.terminals.at(-1).send('new input\r');
  await settle();
  const writes = ui.requests.filter(row => row.body?.action === 'write')
    .map(row => [row.url.searchParams.get('session'), row.body.data]);
  assert.deepEqual(writes, [['one', 'uncertain\r'], ['two', 'independent\r'], ['one', 'new input\r']]);
});

test('a launch completing in a disposed view refreshes the current view of its project', async () => {
  let finishLaunch, registered = false;
  const cycle = { id: 'cycle', name: 'Project cycle', kind: 'cycle', running: true };
  const lanes = [{ id: 7, name: 'Project cycle', once: true }];
  const ui = fixture({
    lanes,
    respond(request) {
      if (request.body?.action === 'run-cycle') return new Promise(resolve => {
        finishLaunch = () => { registered = true; resolve(response({ session: cycle })); };
      });
      if (!request.body && !request.url.searchParams.has('session') && registered && request.url.searchParams.get('project') === 'demo') {
        return response({ sessions: [cycle], lanes });
      }
    },
  });
  await settle();
  ui.host.querySelector('[data-terminal-run-once]').click();
  ui.mount(ui.makeHost(), 'other');
  await settle();
  const reopened = ui.makeHost();
  ui.mount(reopened);
  await settle();
  assert.ok(!reopened.querySelector('[data-terminal-tabs]').children.some(tab => tab.textContent === cycle.name));
  finishLaunch();
  await settle();
  assert.ok(reopened.querySelector('[data-terminal-tabs]').children.some(tab => tab.textContent === cycle.name));
  assert.equal(ui.requests.filter(row => row.body?.action === 'run-cycle').length, 1);
});

test('a hidden terminal refreshes the roster once when it becomes visible again', async () => {
  let rosters = 0;
  const ui = fixture({
    respond(request) {
      if (!request.body && !request.url.searchParams.has('session')) rosters++;
    },
  });
  await settle();
  ui.host.visible = false;
  ui.resizes[0]();
  assert.equal(rosters, 1);
  ui.host.visible = true;
  ui.mount(ui.host);
  ui.resizes[0]();
  await settle();
  assert.equal(rosters, 2);
});

test('a cancelled launch explains that a newer command superseded it', async () => {
  const ui = fixture({
    lanes: [{ id: 7, name: 'Project cycle', once: true }],
    respond(request) {
      if (request.body?.action === 'run-cycle') {
        return { ok: false, json: async () => ({ error: 'cycle-start-cancelled' }) };
      }
    },
  });
  await settle();
  const run = ui.host.querySelector('[data-terminal-run-cycle]');
  run.click();
  await settle();
  assert.match(ui.host.querySelector('[data-terminal-status]').textContent, /newer stop or restart command/);
  assert.equal(run.disabled, false);
});

test('session buttons keep their identity and update state while the cursor stays steady', async () => {
  const cycle = { id: 'cycle', name: 'Project cycle with a long title', kind: 'cycle', running: true };
  const ui = fixture({
    sessions: [{ id: 'one', name: 'PowerShell 1', running: true }, cycle],
    lanes: [{ id: 7, name: 'Cycle', once: true }],
    respond(request) {
      if (request.url.searchParams.get('session') === 'cycle') {
        return response({ ...cycle, running: false, exitCode: 2, output: 'done', cursor: 4 });
      }
      if (request.body?.action === 'run-cycle') {
        return { ok: false, json: async () => ({ error: 'cycle-hold' }) };
      }
    },
  });
  await settle();
  const tabs = ui.host.querySelector('[data-terminal-tabs]');
  const original = tabs.children;
  assert.equal(original[0].className, 'chats-terminal-tab');
  assert.equal(original[0].dataset.kind, 'shell');
  assert.equal(original[0].dataset.state, 'running');
  assert.equal(original[1].dataset.kind, 'cycle');
  assert.equal(original[1].dataset.state, 'error');
  assert.equal(original[1].title, cycle.name);
  assert.equal(ui.terminals.at(-1).options.cursorBlink, false);
  assert.equal(ui.terminals.at(-1).options.disableStdin, true);
  ui.host.querySelector('[data-terminal-run-cycle]').click();
  await settle();
  assert.equal(tabs.children, original);
  original[0].click();
  await settle();
  assert.equal(tabs.children, original);
  assert.equal(original[0]['aria-pressed'], 'true');
  assert.equal(ui.host.dataset.terminalSession, 'one');
  const { options } = ui.terminals.at(-1);
  assert.equal(options.cursorBlink, false);
  assert.equal(options.cursorStyle, 'block');
  assert.equal(options.disableStdin, false);
  assert.equal(options.theme.background, '#1d1e20');
  assert.match(options.fontFamily, /Consolas/);
});

test('running lanes auto-attach without changing an already selected tab', async () => {
  const attachLanes = [];
  const ui = fixture({
    sessions: [{ id: 'one', name: 'PowerShell 1', running: true }],
    lanes: [
      { id: 3, name: 'Fast', active: true, runKey: 'a' },
      { id: 4, name: 'Slow', active: true, runKey: 'b' },
    ],
    respond(request) {
      if (!request.body && !request.url.searchParams.has('session')) {
        return {
          ok: true,
          json: async () => ({
            sessions: [{ id: 'one', name: 'PowerShell 1', running: true }],
            lanes: [
              { id: 3, name: 'Fast', active: true, runKey: 'a' },
              { id: 4, name: 'Slow', active: true, runKey: 'b' },
            ],
          }),
        };
      }
      if (request.body?.action === 'run-cycle' && request.body.mode === 'attach') {
        attachLanes.push(request.body.lane);
        const id = 'cycle-' + request.body.lane;
        return {
          ok: true,
          json: async () => ({
            session: { id, name: request.body.lane === 3 ? 'Fast' : 'Slow', kind: 'cycle', lane: request.body.lane, running: true },
          }),
        };
      }
    },
  });
  const view = ui.makeHost();
  ui.mount(view, 'demo', { session: 'one' });
  await settle();
  assert.deepEqual(attachLanes.sort(), [3, 4]);
  assert.equal(view.dataset.terminalSession, 'one');
});

test('a detached project suspends live reads, input and resize across mounts', async () => {
  const ui = fixture({
    sessions: [
      { id: 'one', name: 'PowerShell 1', running: true },
      { id: 'two', name: 'PowerShell 2', running: true },
    ],
    respond(request) {
      if (!request.body && request.url.searchParams.has('session')) return new Promise(() => {});
    },
  });
  await settle();
  const priorRead = ui.requests.at(-1);
  ui.suspend('demo', true);
  assert.equal(priorRead.signal.aborted, true);
  ui.terminals.at(-1).send('should stay local\r');
  ui.terminals.at(-1).resize({ cols: 100, rows: 28 });
  assert.ok(!ui.requests.some(row => row.body));
  const count = ui.requests.length;
  const reopened = ui.makeHost();
  ui.mount(reopened, 'demo', { origin: 'http://localhost:7123', session: 'one' });
  await settle();
  assert.equal(ui.requests.length, count);
  ui.suspend('demo', false);
  await settle();
  const resumed = ui.requests.at(-1);
  assert.equal(resumed.url.origin, 'http://localhost:7123');
  assert.equal(resumed.url.searchParams.get('session'), 'one');
  assert.equal(reopened.dataset.terminalSession, 'one');
});

// TERM-PERF-1: a fake text/event-stream body the test pushes events into.
function sseResponse() {
  const queue = [], waiting = [], encoder = new TextEncoder();
  let reads = 0, cancelled = false;
  const deliver = item => (waiting.length ? waiting.shift()(item) : queue.push(item));
  return {
    response: {
      ok: true, status: 200, headers: { get: () => 'text/event-stream; charset=utf-8' },
      body: { getReader: () => ({
        read: () => { reads++; return queue.length ? Promise.resolve(queue.shift()) : new Promise(resolve => waiting.push(resolve)); },
        cancel: async () => { cancelled = true; },
      }) },
    },
    push: event => deliver({ value: encoder.encode('data: ' + JSON.stringify(event) + '\n\n'), done: false }),
    heartbeat: () => deliver({ value: encoder.encode(': heartbeat\n\n'), done: false }),
    get reads() { return reads; },
    get cancelled() { return cancelled; },
  };
}

test('shell output streams when the server advertises it, with no long-poll reads', async () => {
  const sse = sseResponse();
  const ui = fixture({ stream: true, respond: request => (request.url.searchParams.get('stream') === '1' ? sse.response : undefined) });
  await settle();
  const open = ui.requests.find(row => row.url.searchParams.get('stream') === '1');
  assert.ok(open);
  assert.equal(open.url.searchParams.get('session'), 'one');
  assert.equal(open.url.searchParams.get('cursor'), '0');
  assert.equal(open.headers.accept, 'text/event-stream');
  assert.equal(open.headers['x-loops-token'], 'fixture');
  sse.push({ ok: true, running: true, output: 'hello', cursor: 5, reset: false });
  sse.heartbeat();
  sse.push({ ok: true, running: true, output: ' world', cursor: 11, reset: false });
  await settle();
  assert.deepEqual(ui.terminals.at(-1).output, ['hello', ' world']);
  assert.ok(!ui.requests.some(row => row.url.searchParams.get('wait') === '1'));
  sse.push({ ok: true, running: false, exitCode: 3, output: '', cursor: 11, reset: false });
  await settle();
  assert.match(ui.host.querySelector('[data-terminal-status]').textContent, /exited. Code 3/);
  assert.equal(ui.requests.filter(row => row.url.searchParams.get('stream') === '1').length, 1);
});

test('a refused stream falls back to the long-poll read at the same cursor', async () => {
  const ui = fixture({
    stream: true,
    waitSupported: true,
    respond(request) {
      if (request.url.searchParams.get('stream') === '1') return { ok: false, status: 409, json: async () => ({ ok: false, error: 'stream-unsupported' }) };
    },
  });
  await settle();
  const reads = ui.requests.filter(row => row.url.searchParams.get('session') === 'one');
  assert.equal(reads[0].url.searchParams.get('stream'), '1');
  assert.equal(reads[1].url.searchParams.get('wait'), '1');
  assert.equal(reads[1].url.searchParams.get('cursor'), '0');
  const next = [...ui.timers].find(([, timer]) => timer.ms === 0);
  ui.timers.delete(next[0]);
  next[1].fn();
  await settle();
  assert.equal(ui.requests.at(-1).url.searchParams.get('wait'), '1', 'stays on polling after a refusal');
  assert.equal(ui.requests.filter(row => row.url.searchParams.get('stream') === '1').length, 1, 'asked for a refused stream again');
});

test('an old server without the stream flag is never asked for a stream', async () => {
  const ui = fixture();
  await settle();
  assert.ok(ui.requests.some(row => row.url.searchParams.get('wait') === '1'));
  assert.ok(!ui.requests.some(row => row.url.searchParams.has('stream')));
});

test('flow control stops reading the stream while xterm has a parse backlog', async () => {
  const sse = sseResponse();
  const ui = fixture({ stream: true, respond: request => (request.url.searchParams.get('stream') === '1' ? sse.response : undefined) });
  await settle();
  sse.push({ ok: true, running: true, output: 'x'.repeat(600_000), cursor: 600_000, reset: false });
  await settle();
  const readsWhileFull = sse.reads;
  sse.push({ ok: true, running: true, output: 'after', cursor: 600_005, reset: false });
  await settle();
  assert.equal(sse.reads, readsWhileFull, 'read more output while xterm was behind');
  assert.equal(ui.terminals.at(-1).output.length, 1);
  for (const parsed of ui.terminals.at(-1).parsed) parsed();
  await settle();
  assert.deepEqual(ui.terminals.at(-1).output.at(-1), 'after');
});

test('resize reaches the shell once, with the last size', async () => {
  const ui = fixture();
  await settle();
  const term = ui.terminals.at(-1);
  term.resize({ cols: 100, rows: 30 });
  term.resize({ cols: 120, rows: 40 });
  assert.ok(!ui.requests.some(row => row.body?.action === 'resize'));
  const pending = [...ui.timers].filter(([, timer]) => timer.ms === 100);
  assert.equal(pending.length, 1);
  ui.timers.delete(pending[0][0]);
  pending[0][1].fn();
  await settle();
  const resizes = ui.requests.filter(row => row.body?.action === 'resize');
  assert.deepEqual(resizes.map(row => [row.body.cols, row.body.rows]), [[120, 40]]);
});
