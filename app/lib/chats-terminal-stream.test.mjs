// TERM-PERF-1: output ring buffer and the text/event-stream reader, with a fake PTY (pid 0 can never be killed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createChatTerminal } from './chats-terminal.mjs';

const HEADERS = { host: '127.0.0.1:7090', origin: 'http://127.0.0.1:7090', 'x-loops-token': 'fixture' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function fakePty() {
  const data = new Set(), exit = new Set(), written = [];
  return {
    pid: 0, written,
    emit: text => { for (const fn of data) fn(text); },
    exit: () => { for (const fn of exit) fn({ exitCode: 0 }); },
    write: text => written.push(text),
    resize() {},
    onData(fn) { data.add(fn); return { dispose: () => data.delete(fn) }; },
    onExit(fn) { exit.add(fn); return { dispose: () => exit.delete(fn) }; },
  };
}

function setup() {
  const pty = fakePty();
  const terminal = createChatTerminal({ token: 'fixture', projects: () => ({ demo: { folder: path.resolve('.') } }), spawn: () => pty });
  return { pty, terminal };
}

async function request(terminal, query, body, headers = HEADERS) {
  const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
  req.method = body ? 'POST' : 'GET';
  req.url = '/api/chat-terminal?' + new URLSearchParams(query);
  req.headers = headers;
  let status, data;
  await terminal.handle(req, { writeHead(code) { status = code; }, end(text) { data = JSON.parse(text); } });
  return { status, data };
}

/** Opens a stream with a fake response; `events` collects parsed data events, `flowing` drives res.write's return value. */
async function openStream(terminal, query, headers = HEADERS) {
  const res = new EventEmitter();
  Object.assign(res, {
    status: 0, head: null, events: [], comments: 0, ended: false, destroyed: false, flowing: true, raw: '',
    writeHead(code, head) { this.status = code; this.head = head; },
    write(text) {
      this.raw += text;
      for (const block of text.split('\n\n').filter(Boolean)) {
        if (block.startsWith(':')) this.comments++;
        else this.events.push(JSON.parse(block.replace(/^data: /, '')));
      }
      return this.flowing;
    },
    end(text) { if (text) this.body = JSON.parse(text); this.ended = true; },
  });
  const req = { method: 'GET', headers, url: '/api/chat-terminal?' + new URLSearchParams({ ...query, stream: '1' }) };
  await terminal.handle(req, res);
  return res;
}

async function created(terminal) {
  const { status, data } = await request(terminal, { project: 'demo' }, { action: 'create', cols: 80, rows: 24 });
  assert.equal(status, 201);
  return data.session.id;
}

test('stream keeps the page token and local Origin checks', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    const noToken = await openStream(terminal, { project: 'demo', session, cursor: '0' }, { ...HEADERS, 'x-loops-token': 'wrong' });
    assert.equal(noToken.status, 403);
    assert.equal(noToken.events.length, 0);
    const foreign = await openStream(terminal, { project: 'demo', session, cursor: '0' }, { ...HEADERS, origin: 'http://evil.test' });
    assert.equal(foreign.status, 403);
    const remoteHost = await openStream(terminal, { project: 'demo', session, cursor: '0' }, { ...HEADERS, host: '192.168.1.5:7090', origin: 'http://192.168.1.5:7090' });
    assert.equal(remoteHost.status, 403);
  } finally { pty.exit(); terminal.dispose(); }
});

test('the roster advertises streaming; cycle tabs refuse it and stay on polling', async () => {
  const cycles = {
    list: () => [{ id: 9, name: 'Fixture', once: true }],
    open: () => ({ ok: true, name: 'Fixture', running: () => true, read: () => '', exitCode: () => 0 }),
  };
  const terminal = createChatTerminal({ token: 'fixture', projects: () => ({ demo: { folder: path.resolve('.') } }), cycles });
  try {
    assert.equal((await request(terminal, { project: 'demo' })).data.stream, true);
    const run = await request(terminal, { project: 'demo' }, { action: 'run-cycle', lane: 9, mode: 'cycle' });
    const res = await openStream(terminal, { project: 'demo', session: run.data.session.id, cursor: '0' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'stream-unsupported');
  } finally { terminal.dispose(); }
});

test('ring buffer keeps exactly the last 256 KB and never starts on a low surrogate', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    let all = '';
    const sizes = [1, 7, 300, 4096, 17_000, 70_000, 3];
    for (let i = 0; all.length < 700_000; i++) {
      const text = String.fromCharCode(97 + (i % 26)).repeat(sizes[i % sizes.length]);
      all += text;
      pty.emit(text);
    }
    const full = (await request(terminal, { project: 'demo', session, cursor: '0' })).data;
    assert.equal(full.reset, true);
    assert.equal(full.cursor, all.length);
    assert.equal(full.output, all.slice(-256 * 1024));
    const tail = (await request(terminal, { project: 'demo', session, cursor: String(all.length - 10) })).data;
    assert.equal(tail.reset, false);
    assert.equal(tail.output, all.slice(-10));

    // Cut lands between the halves of a pair: the kept text must start after it.
    const pair = '\u{1F600}';
    const fill = 'x'.repeat(256 * 1024 - 1);
    pty.emit(pair + fill);
    const total = all.length + pair.length + fill.length;
    const kept = (await request(terminal, { project: 'demo', session, cursor: '0' })).data;
    assert.equal(kept.cursor, total);
    assert.equal(kept.output, fill);
    const first = kept.output.charCodeAt(0);
    assert.ok(!(first >= 0xdc00 && first <= 0xdfff));
  } finally { pty.exit(); terminal.dispose(); }
});

test('stream sends the backlog at once, then coalesces a burst into a few events', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    pty.emit('before ');
    const res = await openStream(terminal, { project: 'demo', session, cursor: '0' });
    assert.equal(res.status, 200);
    assert.match(res.head['content-type'], /^text\/event-stream/);
    await sleep(5);
    assert.equal(res.events.length, 1);
    assert.equal(res.events[0].output, 'before ');
    assert.equal(res.events[0].cursor, 7);
    let burst = '';
    const started = performance.now();
    while (performance.now() - started < 100) {
      for (let i = 0; i < 20; i++) { burst += 'z'; pty.emit('z'); }
      await new Promise(resolve => setImmediate(resolve));
    }
    await sleep(40);
    const later = res.events.slice(1);
    assert.equal(later.map(event => event.output).join(''), burst);
    assert.ok(burst.length > 500, 'burst too small to prove coalescing: ' + burst.length);
    assert.ok(later.length <= 14, `${later.length} events for a 100 ms burst`);
    assert.equal(later.at(-1).cursor, 7 + burst.length);
    assert.ok(later.every(event => event.ok && event.running && !event.reset));
  } finally { pty.exit(); terminal.dispose(); }
});

test('typed input gets its echo without waiting for the coalescing window', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    const res = await openStream(terminal, { project: 'demo', session, cursor: '0' });
    await sleep(5);
    pty.emit('frame');
    await new Promise(resolve => setImmediate(resolve));
    pty.emit('more frame');
    assert.equal((await request(terminal, { project: 'demo', session }, { action: 'write', data: 'k' })).status, 200);
    pty.emit('k');
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
    assert.match(res.events.map(event => event.output).join(''), /k$/);
  } finally { pty.exit(); terminal.dispose(); }
});

test('a slow socket pauses the stream until drain and then catches up from its cursor', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    const res = await openStream(terminal, { project: 'demo', session, cursor: '0' });
    res.flowing = false;
    pty.emit('one');
    await sleep(30);
    assert.equal(res.events.length, 1);
    pty.emit('two');
    pty.emit('three');
    await sleep(40);
    assert.equal(res.events.length, 1, 'wrote while the socket was full');
    res.flowing = true;
    res.emit('drain');
    await sleep(30);
    assert.equal(res.events.length, 2);
    assert.equal(res.events[1].output, 'twothree');
    assert.equal(res.events[1].reset, false);
  } finally { pty.exit(); terminal.dispose(); }
});

test('a reader that fell behind the ring gets a reset with everything kept', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    const res = await openStream(terminal, { project: 'demo', session, cursor: '0' });
    res.flowing = false;
    pty.emit('a');
    await sleep(20);
    pty.emit('b'.repeat(300 * 1024));
    res.flowing = true;
    res.emit('drain');
    await sleep(30);
    const last = res.events.at(-1);
    assert.equal(last.reset, true);
    assert.equal(last.output.length, 256 * 1024);
    assert.equal(last.cursor, 1 + 300 * 1024);
  } finally { pty.exit(); terminal.dispose(); }
});

test('stream ends with the final state on exit and with unknown-session on close', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    const res = await openStream(terminal, { project: 'demo', session, cursor: '0' });
    await sleep(5);
    pty.emit('bye');
    pty.exit();
    await sleep(30);
    assert.equal(res.ended, true);
    assert.equal(res.events.at(-1).running, false);
    assert.equal(res.events.at(-1).exitCode, 0);

    const pty2 = fakePty();
    const terminal2 = createChatTerminal({ token: 'fixture', projects: () => ({ demo: { folder: path.resolve('.') } }), spawn: () => pty2 });
    const other = await created(terminal2);
    const res2 = await openStream(terminal2, { project: 'demo', session: other, cursor: '0' });
    await sleep(5);
    pty2.exit();
    await sleep(5);
    const res3 = await openStream(terminal2, { project: 'demo', session: other, cursor: '0' });
    await sleep(5);
    assert.equal(res2.ended, true);
    assert.equal(res3.ended, true, 'stream on an exited session must end after its final event');
    assert.equal((await request(terminal2, { project: 'demo', session: other }, { action: 'close' })).status, 200);
    terminal2.dispose();
  } finally { terminal.dispose(); }
});

test('closing a live tab ends its open stream with unknown-session', async () => {
  // Closing a live tab stops the PTY process tree, so the fake carries the pid of a child this test owns.
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore', windowsHide: true });
  const pty = { ...fakePty(), pid: child.pid, kill() {} };
  const terminal = createChatTerminal({ token: 'fixture', projects: () => ({ demo: { folder: path.resolve('.') } }), spawn: () => pty });
  try {
    const session = await created(terminal);
    const live = await openStream(terminal, { project: 'demo', session, cursor: '0' });
    await sleep(5);
    assert.equal((await request(terminal, { project: 'demo', session }, { action: 'close' })).status, 200);
    await sleep(30);
    assert.equal(live.ended, true);
    assert.equal(live.events.at(-1).error, 'unknown-session');
  } finally { child.kill(); terminal.dispose(); }
});

test('at most four streams per tab; a closed reader frees its slot and gets no more writes', async () => {
  const { pty, terminal } = setup();
  try {
    const session = await created(terminal);
    const open = [];
    for (let i = 0; i < 4; i++) open.push(await openStream(terminal, { project: 'demo', session, cursor: '0' }));
    assert.ok(open.every(res => res.status === 200));
    const fifth = await openStream(terminal, { project: 'demo', session, cursor: '0' });
    assert.equal(fifth.status, 429);
    assert.equal(fifth.body.error, 'stream-limit');
    await sleep(5);
    open[0].destroyed = true;
    open[0].emit('close');
    const writes = open[0].raw.length;
    pty.emit('after close');
    await sleep(30);
    assert.equal(open[0].raw.length, writes);
    assert.equal(open[1].events.at(-1).output, 'after close');
    assert.equal((await openStream(terminal, { project: 'demo', session, cursor: '0' })).status, 200);
  } finally { pty.exit(); terminal.dispose(); }
});
