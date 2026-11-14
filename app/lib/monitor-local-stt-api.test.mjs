import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createLocalSttApi } from './monitor-local-stt-api.mjs';

import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

function request(body, token = 'owner-token') {
  const req = Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = 'POST';
  req.headers = loopbackHeadersWithToken(token);
  return req;
}

function response() {
  return {
    status: 0,
    body: null,
    writeHead(status) { this.status = status; },
    end(value) { this.body = JSON.parse(value); },
  };
}

test('private local STT route keeps one session and returns Vosk events', async () => {
  let worker;
  const api = createLocalSttApi({
    token: 'owner-token',
    modelPaths: { ru: 'C:\\model' },
    makeId: () => 'session-1',
    createSession({ onEvent }) {
      worker = {
        chunks: [],
        sendPcm(pcm) {
          this.chunks.push(Buffer.from(pcm));
          for (let i = 0; i < 100; i += 1) onEvent({ type: 'partial', text: `part-${i}` });
          onEvent({ type: 'final', text: 'вайб что дальше' });
          return { ok: true };
        },
        dispose() { this.disposed = true; },
      };
      queueMicrotask(() => onEvent({ type: 'ready' }));
      return worker;
    },
  });
  const start = response();
  await api.handle(request({ op: 'start', language: 'ru' }), start);
  assert.deepEqual([start.status, start.body.sessionId], [200, 'session-1']);
  const chunk = response();
  await api.handle(request({ op: 'chunk', sessionId: 'session-1', pcm: Buffer.alloc(320).toString('base64') }), chunk);
  assert.equal(chunk.status, 200);
  assert.equal(worker.chunks[0].length, 320);
  assert.deepEqual(chunk.body.events, [
    { type: 'partial', text: 'part-99' },
    { type: 'final', text: 'вайб что дальше' },
  ]);
  const stop = response();
  await api.handle(request({ op: 'stop', sessionId: 'session-1' }), stop);
  assert.equal(stop.body.ok, true);
  assert.equal(worker.disposed, true);
  api.close();
});

test('private local STT route rejects wrong token and remote origin before starting worker', async () => {
  let started = 0;
  const api = createLocalSttApi({
    token: 'owner-token',
    modelPaths: { ru: 'C:\\model' },
    createSession() { started += 1; throw new Error('must not run'); },
  });
  const wrongToken = response();
  await api.handle(request({ op: 'start' }, 'wrong-token'), wrongToken);
  assert.equal(wrongToken.status, 403);
  const wrongOrigin = response();
  const remote = request({ op: 'start' });
  remote.headers.origin = 'https://example.com';
  await api.handle(remote, wrongOrigin);
  assert.equal(wrongOrigin.status, 403);
  assert.equal(started, 0);
  api.close();
});
