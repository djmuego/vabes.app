import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalRecognitionClass, pcm16At16k } from './chats-local-recognition.mjs';

const tick = () => new Promise((resolve) => setImmediate(resolve));

function browserFixture({ configured = true, legacyEndpoint = false } = {}) {
  const calls = [];
  const tracks = [{ stopped: false, stop() { this.stopped = true; } }];
  let context;
  class AudioContext {
    constructor() { this.sampleRate = 16000; this.destination = {}; context = this; }
    async resume() {}
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createScriptProcessor() {
      this.processor = { onaudioprocess: null, connect() {}, disconnect() {} };
      return this.processor;
    }
    async close() { this.closed = true; }
  }
  const fetchImpl = async (_url, init) => {
    assert.equal(init.headers['x-loops-token'], 'owner-token');
    const body = JSON.parse(init.body);
    calls.push(body);
    if (body.op === 'start') return legacyEndpoint
      ? { status: 404, json: async () => { throw new SyntaxError('HTML 404'); } }
      : { json: async () => configured ? { ok: true, sessionId: 'local-1' } : { ok: false, error: 'local-stt-unconfigured' } };
    if (body.op === 'chunk') return { json: async () => ({ ok: true, events: [{ type: 'final', text: 'вайб что дальше' }] }) };
    return { json: async () => ({ ok: true }) };
  };
  const mediaDevices = { async getUserMedia() { return { getTracks: () => tracks }; } };
  return { calls, tracks, AudioContext, fetchImpl, mediaDevices, get context() { return context; } };
}

test('PCM conversion produces signed 16 kHz mono samples', () => {
  const pcm = pcm16At16k(new Float32Array([1, 1, 1, -1, -1, -1]), 48000);
  assert.equal(pcm.byteLength, 4);
  assert.deepEqual([...new Int16Array(pcm.buffer)], [32767, -32768]);
});

test('local recognition captures audio and emits Web Speech-shaped final transcript', async () => {
  const f = browserFixture();
  const Recognition = createLocalRecognitionClass({
    token: 'owner-token',
    fetchImpl: f.fetchImpl,
    mediaDevices: f.mediaDevices,
    AudioContextClass: f.AudioContext,
  });
  const recognition = new Recognition();
  const heard = [];
  recognition.onresult = (event) => heard.push(event.results[0][0].transcript);
  recognition.start();
  await tick();
  f.context.processor.onaudioprocess({
    inputBuffer: { getChannelData: () => new Float32Array(320).fill(0.2) },
    outputBuffer: { getChannelData: () => new Float32Array(320) },
  });
  await tick();
  assert.deepEqual(heard, ['вайб что дальше']);
  assert.equal(f.calls[0].op, 'start');
  assert.equal(f.calls[1].op, 'chunk');
  recognition.abort();
  await tick();
  assert.equal(f.tracks[0].stopped, true);
  assert.equal(f.calls.at(-1).op, 'stop');
});

test('unconfigured local STT falls back to the existing native recognizer', async () => {
  const f = browserFixture({ configured: false });
  let native;
  class NativeRecognition {
    constructor() { native = this; }
    start() { this.started = true; }
    abort() { this.aborted = true; }
  }
  const Recognition = createLocalRecognitionClass({
    token: 'owner-token',
    nativeRecognition: NativeRecognition,
    fetchImpl: f.fetchImpl,
    mediaDevices: f.mediaDevices,
    AudioContextClass: f.AudioContext,
  });
  const recognition = new Recognition();
  recognition.start();
  await tick();
  assert.equal(native.started, true);
  assert.equal(f.tracks[0].stopped, true);
  recognition.abort();
  assert.equal(native.aborted, true);
});

test('partial worker events become non-final results only with interimResults, rate-limited', async () => {
  let clock = 250;
  const now = () => clock;
  const partials = [];
  let chunk = 0;
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === 'start') return { json: async () => ({ ok: true, sessionId: 'p-1' }) };
    if (body.op === 'chunk') {
      chunk += 1;
      if (chunk === 1) {
        return {
          json: async () => ({
            ok: true,
            events: [{ type: 'partial', text: 'часть а' }, { type: 'partial', text: 'часть б' }],
          }),
        };
      }
      return { json: async () => ({ ok: true, events: [{ type: 'final', text: 'часть финал' }] }) };
    }
    return { json: async () => ({ ok: true }) };
  };
  const f = browserFixture();
  const Recognition = createLocalRecognitionClass({
    token: 'owner-token',
    fetchImpl,
    mediaDevices: f.mediaDevices,
    AudioContextClass: f.AudioContext,
    now,
  });
  const recognition = new Recognition();
  recognition.interimResults = true;
  recognition.onresult = (event) => partials.push(!!event.results[0].isFinal);
  recognition.start();
  await tick();
  f.context.processor.onaudioprocess({
    inputBuffer: { getChannelData: () => new Float32Array(320).fill(0.2) },
    outputBuffer: { getChannelData: () => new Float32Array(320) },
  });
  await tick();
  assert.equal(partials.length, 1);
  assert.equal(partials[0], false);
  clock = 300;
  f.context.processor.onaudioprocess({
    inputBuffer: { getChannelData: () => new Float32Array(320).fill(0.2) },
    outputBuffer: { getChannelData: () => new Float32Array(320) },
  });
  await tick();
  assert.deepEqual(partials, [false, true]);
  recognition.abort();
});

test('partial worker events are omitted when interimResults is false', async () => {
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === 'start') return { json: async () => ({ ok: true, sessionId: 'p-2' }) };
    if (body.op === 'chunk') return { json: async () => ({ ok: true, events: [{ type: 'partial', text: 'x' }, { type: 'final', text: 'финал' }] }) };
    return { json: async () => ({ ok: true }) };
  };
  const f = browserFixture();
  const Recognition = createLocalRecognitionClass({
    token: 'owner-token', fetchImpl, mediaDevices: f.mediaDevices, AudioContextClass: f.AudioContext,
  });
  const partials = [];
  const recognition = new Recognition();
  recognition.interimResults = false;
  recognition.onresult = (event) => partials.push(!!event.results[0].isFinal);
  recognition.start();
  await tick();
  f.context.processor.onaudioprocess({
    inputBuffer: { getChannelData: () => new Float32Array(320).fill(0.2) },
    outputBuffer: { getChannelData: () => new Float32Array(320) },
  });
  await tick();
  assert.deepEqual(partials, [true]);
  recognition.abort();
});

test('old monitor without local STT route falls back to native recognition', async () => {
  const f = browserFixture({ legacyEndpoint: true });
  let native;
  class NativeRecognition {
    constructor() { native = this; }
    start() { this.started = true; }
    abort() {}
  }
  const Recognition = createLocalRecognitionClass({
    token: 'owner-token', nativeRecognition: NativeRecognition,
    fetchImpl: f.fetchImpl, mediaDevices: f.mediaDevices, AudioContextClass: f.AudioContext,
  });
  const recognition = new Recognition();
  recognition.start();
  await tick();
  assert.equal(native.started, true);
  recognition.abort();
});

