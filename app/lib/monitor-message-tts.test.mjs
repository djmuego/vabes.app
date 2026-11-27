import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { EventEmitter, once } from 'node:events';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { createDashboardMessageTts } from './project-release-message-tts.mjs';
import { createCpuEngine } from '../voice-cpu-pilot/engine.mjs';
import { readLocalVoiceConfig } from './voice-local-config.mjs';

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const token = 'pv1-message-tts-token';
const PORT = 7091;
const monitorPath = new URL('../monitor.mjs', import.meta.url);
const wav = Buffer.alloc(48, 0);
wav.write('RIFF', 0);
wav.write('WAVE', 8);

function fakeEngine({ hang = false } = {}) {
  let child;
  let closed = false;
  const engine = createCpuEngine({
    python: 'mock-python',
    model: 'mock-model.onnx',
    spawnImpl(executable, args) {
      assert.equal(executable, 'mock-python');
      child = new EventEmitter();
      Object.assign(child, {
        stdin: new PassThrough(),
        stdout: new PassThrough(),
        stderr: new PassThrough(),
        exitCode: null,
        signalCode: null,
        kill: () => { child.signalCode = 'SIGTERM'; child.emit('close'); },
      });
      child.stdin.on('data', (bytes) => {
        if (hang) return;
        const { id } = JSON.parse(bytes);
        child.stdout.write(JSON.stringify({ type: 'audio', id, wav: wav.toString('base64') }) + '\n');
      });
      queueMicrotask(() => child.stdout.write('{"type":"ready"}\n'));
      return child;
    },
  });
  const baseClose = engine.close.bind(engine);
  engine.close = async () => {
    closed = true;
    await baseClose();
  };
  engine.closed = () => closed;
  return engine;
}

async function listen(engine) {
  let server;
  const tts = createDashboardMessageTts({ token, getPort: () => server.address().port, engine });
  server = http.createServer((req, res) => {
    if (req.url?.split('?')[0] === '/api/tts') return void tts.handle(req, res);
    res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const origin = `http://127.0.0.1:${port}`;
  return {
    origin,
    host: `127.0.0.1:${port}`,
    close: async () => {
      await tts.close();
      await new Promise((resolve) => server.close(resolve));
    },
    tts,
    server,
  };
}

function voiceLocalBlockFromMonitor(voiceLocalConfig) {
  const source = fs.readFileSync(monitorPath, 'utf8');
  const start = source.indexOf('voiceLocal: {');
  assert.ok(start > 0);
  const end = source.indexOf('},', start) + 2;
  const block = source.slice(start, end);
  const ctx = vm.createContext({ voiceLocalConfig });
  return vm.runInContext(`(function(){ return { ${block} }; })()`, ctx).voiceLocal;
}

function monitorTtsRouteSnippet() {
  const source = fs.readFileSync(monitorPath, 'utf8');
  const start = source.indexOf("if (pathname === '/api/tts')");
  const end = source.indexOf('\n    if (handleHubRoute', start);
  assert.ok(start > 0 && end > start);
  return source.slice(start, end);
}

async function dispatchMonitorTts(tts, req, res, pathname) {
  const block = monitorTtsRouteSnippet().replace(
    'return void dashboardMessageTts.handle(req, res).catch',
    'await dashboardMessageTts.handle(req, res).catch',
  );
  const sendJson = (response, body, code = 200) => {
    response.writeHead(code, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  };
  const run = new AsyncFunction(
    'pathname',
    'dashboardMessageTts',
    'sendJson',
    'req',
    'res',
    block,
  );
  await run(pathname, tts, sendJson, req, res);
}

async function postTts(tts, body, headers = {}, pathname = '/api/tts') {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  const buf = Buffer.from(payload);
  let code = 0;
  let out = '';
  const done = new Promise((resolve) => {
    const res = {
      headersSent: false,
      destroyed: false,
      writableEnded: false,
      writeHead(c) { code = c; this.headersSent = true; },
      setHeader() {},
      end(chunk) {
        if (chunk) out += chunk;
        this.writableEnded = true;
        resolve();
      },
      once(ev, fn) {
        if (ev === 'close') this._close = fn;
      },
    };
    const req = {
      method: 'POST',
      url: pathname,
      headers: { 'content-type': 'application/json', ...headers },
      async *[Symbol.asyncIterator]() { yield buf; },
      on() {},
      once(ev, fn) {
        if (ev === 'aborted') this._abort = fn;
      },
    };
    void dispatchMonitorTts(tts, req, res, pathname).finally(resolve);
  });
  await done;
  return { code, out };
}

function wireLocalSttFromMonitor(voiceLocalConfig) {
  const source = fs.readFileSync(monitorPath, 'utf8');
  const start = source.indexOf('const localSttApi = createLocalSttApi(');
  const end = source.indexOf('});', source.indexOf('modelPaths:', start)) + 3;
  let captured;
  vm.runInContext(source.slice(start, end), vm.createContext({
    TOKEN: token,
    voiceLocalConfig,
    createLocalSttApi: (opts) => { captured = opts; return { handle: async () => {}, close: () => {} }; },
  }));
  return captured;
}

function runMonitorServerCloseHook(tts) {
  const source = fs.readFileSync(monitorPath, 'utf8');
  const line = source.split('\n').find((l) => l.includes('void dashboardMessageTts.close()'));
  assert.ok(line);
  vm.runInContext(line.trim(), vm.createContext({ dashboardMessageTts: tts }));
}

test('POST /api/tts returns audio with token and loopback origin', async (t) => {
  const { origin, host, close } = await listen(fakeEngine());
  t.after(close);
  const response = await fetch(`${origin}/api/tts`, {
    method: 'POST',
    headers: { origin, host, 'x-loops-token': token, 'content-type': 'application/json' },
    body: JSON.stringify({ text: 'Проверка.' }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'audio/wav');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), wav);
});

test('POST /api/tts rejects missing token and foreign origin', async (t) => {
  const { origin, host, close } = await listen(fakeEngine());
  t.after(close);
  const base = { method: 'POST', headers: { origin, host, 'content-type': 'application/json' }, body: '{"text":"a"}' };
  assert.equal((await fetch(`${origin}/api/tts`, { ...base, headers: { ...base.headers, 'x-loops-token': 'wrong' } })).status, 403);
  assert.equal((await fetch(`${origin}/api/tts`, { ...base, headers: { ...base.headers, origin: 'http://evil.example', 'x-loops-token': token } })).status, 403);
});

test('unconfigured engine answers 503 without touching other routes', async (t) => {
  const unconfigured = createCpuEngine({ python: null, model: null });
  const { origin, host, close } = await listen(unconfigured);
  t.after(close);
  const response = await fetch(`${origin}/api/tts`, {
    method: 'POST',
    headers: { origin, host, 'x-loops-token': token, 'content-type': 'application/json' },
    body: JSON.stringify({ text: 'Проверка.' }),
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'local-unavailable' });
});

test('body over 8 KB and long text are rejected', async (t) => {
  const { origin, host, close } = await listen(fakeEngine());
  t.after(close);
  const headers = { origin, host, 'x-loops-token': token, 'content-type': 'application/json' };
  const big = JSON.stringify({ text: 'x', pad: 'y'.repeat(9000) });
  assert.equal((await fetch(`${origin}/api/tts`, { method: 'POST', headers, body: big })).status, 413);
  const long = JSON.stringify({ text: 'я'.repeat(421) });
  assert.equal((await fetch(`${origin}/api/tts`, { method: 'POST', headers, body: long })).status, 400);
});

test('second in-flight request answers 409', async (t) => {
  const engine = fakeEngine({ hang: true });
  const { origin, host, close } = await listen(engine);
  t.after(close);
  const headers = { origin, host, 'x-loops-token': token, 'content-type': 'application/json' };
  const ctrl = new AbortController();
  const first = fetch(`${origin}/api/tts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ text: 'Одно.' }),
    signal: ctrl.signal,
  });
  await new Promise((r) => setTimeout(r, 80));
  const second = await fetch(`${origin}/api/tts`, { method: 'POST', headers, body: JSON.stringify({ text: 'Два.' }) });
  assert.equal(second.status, 409);
  ctrl.abort();
  await first.catch(() => {});
});

test('closing pilot calls engine.close', async (t) => {
  const engine = fakeEngine();
  const { tts, close } = await listen(engine);
  t.after(close);
  await tts.close();
  assert.equal(engine.closed(), true);
});

test('monitor /api/tts route uses dashboardMessageTts handle', async () => {
  const engine = fakeEngine();
  const tts = createDashboardMessageTts({ token, getPort: () => PORT, engine });
  const origin = `http://127.0.0.1:${PORT}`;
  const out = await postTts(tts, { text: 'Тест.' }, {
    host: `127.0.0.1:${PORT}`,
    origin,
    'x-loops-token': token,
  });
  assert.equal(out.code, 200);
  assert.match(out.out, /RIFF/);
  const skip = await postTts(tts, { text: 'Тест.' }, {}, '/api/ttsX');
  assert.equal(skip.code, 0);
});

test('monitor route failure answers local-unavailable once', async () => {
  const tts = {
    handle: async () => { throw new Error('boom'); },
    close: async () => {},
  };
  const out = await postTts(tts, { text: 'x' }, {});
  assert.equal(out.code, 503);
  assert.deepEqual(JSON.parse(out.out), { error: 'local-unavailable' });
});

test('monitor server close hook calls dashboardMessageTts.close', async () => {
  let closed = false;
  const tts = { close: () => { closed = true; } };
  runMonitorServerCloseHook(tts);
  assert.equal(closed, true);
});

test('buildStatus voiceLocal from monitor uses only readiness words', () => {
  const readyCfg = {
    tts: { python: '/p', model: '/m' },
    stt: { python: '/s', modelRu: '/r' },
  };
  const bareCfg = { tts: null, stt: null };
  const ready = voiceLocalBlockFromMonitor(readyCfg);
  assert.equal(ready.tts, 'ready');
  assert.equal(ready.stt, 'ready');
  const bare = voiceLocalBlockFromMonitor(bareCfg);
  assert.equal(bare.tts, 'unconfigured');
  assert.equal(bare.stt, 'unconfigured');
  const paths = ['/p', '/m', '/s', '/r'];
  const blob = JSON.stringify(voiceLocalBlockFromMonitor(readyCfg));
  for (const p of paths) assert.equal(blob.includes(p), false);
  const py = '/opt/voice/venv/bin/python3';
  const pyCfg = '/opt/voice/venv/pyvenv.cfg';
  const ttsJson = '/tmp/voice-local-tts.json';
  const sttJson = '/tmp/voice-local-stt.json';
  const fromFile = readLocalVoiceConfig({
    tmpDir: '/tmp',
    platform: 'linux',
    env: {},
    fileExists: (p) =>
      [py, pyCfg, ttsJson, sttJson, '/tmp/m.onnx', '/tmp/m.onnx.json', '/tmp/ru', '/tmp/ru/am/final.mdl'].includes(p),
    readFile: (p) => (p.includes('tts') ? `{"python":"${py}","model":"/tmp/m.onnx"}` : `{"python":"${py}","modelRu":"/tmp/ru"}`),
  });
  const status = voiceLocalBlockFromMonitor(fromFile);
  assert.equal(status.tts, 'ready');
  assert.equal(status.stt, 'ready');
  assert.equal(JSON.stringify(status).includes('/tmp'), false);
});

test('createLocalSttApi receives file paths when env absent', () => {
  const py = '/opt/pv1/venv/bin/python3';
  const sttJson = '/tmp/pv1/voice-local-stt.json';
  const cfg = readLocalVoiceConfig({
    tmpDir: '/tmp/pv1',
    platform: 'linux',
    env: {},
    fileExists: (p) =>
      [py, '/opt/pv1/venv/pyvenv.cfg', sttJson, '/tmp/pv1/ru', '/tmp/pv1/ru/am/final.mdl'].includes(p),
    readFile: () => `{"python":"${py}","modelRu":"/tmp/pv1/ru"}`,
  });
  const opts = wireLocalSttFromMonitor(cfg);
  assert.equal(opts.pythonPath, py);
  assert.equal(opts.modelPaths.ru, '/tmp/pv1/ru');
  assert.equal(opts.modelPaths.en, undefined);
});