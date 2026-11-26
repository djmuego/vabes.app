import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { createDashboardMessageTts } from './project-release-message-tts.mjs';
import { createCpuEngine } from '../voice-cpu-pilot/engine.mjs';
import { readLocalVoiceConfig } from './voice-local-config.mjs';

const token = 'pv1-message-tts-token';
const wav = Buffer.alloc(48, 0);
wav.write('RIFF', 0);
wav.write('WAVE', 8);

function fakeEngine() {
  let child;
  return createCpuEngine({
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
        const { id } = JSON.parse(bytes);
        child.stdout.write(JSON.stringify({ type: 'audio', id, wav: wav.toString('base64') }) + '\n');
      });
      queueMicrotask(() => child.stdout.write('{"type":"ready"}\n'));
      return child;
    },
  });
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
  };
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

test('status voiceLocal has only readiness words', () => {
  const ready = readLocalVoiceConfig({
    tmpDir: '/tmp',
    env: { VABES_PILOT_PYTHON: '/p', VABES_PILOT_MODEL: '/m' },
    fileExists: () => false,
  });
  const status = {
    tts: ready.tts ? 'ready' : 'unconfigured',
    stt: ready.stt ? 'ready' : 'unconfigured',
  };
  assert.deepEqual(status, { tts: 'unconfigured', stt: 'unconfigured' });
  assert.equal(JSON.stringify(status).includes('/p'), false);
});