import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatsVoiceIntegration, chatsVoiceErrorText, chatsVoicePlaybackText } from './chats-voice-integration.mjs';
import { createChatsVoiceController } from './chats-voice-controller.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture({ provider = 'elevenlabs', fetchOverride, transcript = async () => 'Ответ готов.' } = {}) {
  const requests = [], audio = [], microphones = [], events = [], states = [], revoked = [];
  const timers = new Map(); let nextTimer = 0;
  class FakeAudio {
    constructor(src) { this.src = src; audio.push(this); }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  }
  class Recognition {
    constructor() { microphones.push(this); }
    start() {}
    abort() { this.aborted = true; }
    final(text) { this.onresult?.({ results: [Object.assign([{ transcript: text }], { isFinal: true })] }); }
  }
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body); requests.push({ url, init, body });
    if (fetchOverride) { const result = await fetchOverride(body, init); if (result) return result; }
    return body.op === 'status'
      ? Response.json({ ok: true, owl: { voice: { provider, voiceRu: 'voiceRu123', voiceEn: 'voiceEn123', model: 'eleven_flash_v2_5', speakReplies: true }, eleven: { configured: true } } })
      : new Response(new Uint8Array([73, 68, 51, 1]), { headers: { 'content-type': 'audio/mpeg' } });
  };
  const bridge = createChatsVoiceIntegration({
    fetch, Audio: FakeAudio, getToken: () => 'fixture-token', getVolume: () => 0.25,
    URL: { createObjectURL: () => `blob:fixture-${audio.length}`, revokeObjectURL: src => revoked.push(src) },
    setTimer: (fn, ms) => { const id = ++nextTimer; timers.set(id, { fn, ms }); return id; }, clearTimer: id => timers.delete(id),
    onPlayback: event => events.push(event),
  });
  const controller = createChatsVoiceController({
    Recognition, synthesis: bridge.synthesis, Utterance: bridge.Utterance,
    bargeIn: 'off',
    onTranscript: transcript, onState: (state, detail) => states.push({ state, detail }),
  });
  return { bridge, controller, requests, audio, microphones, events, states, revoked, timers,
    close() { controller.dispose(); bridge.dispose(); } };
}

test('actual call controller routes one reply through authenticated MP3, then resumes exactly one microphone', async () => {
  const f = fixture();
  try {
    f.controller.start(); const first = f.microphones[0]; first.final('Привет'); first.final('Дубль'); await tick();
    assert.deepEqual(f.requests.map(r => r.body.op), ['status', 'tts']);
    assert.equal(f.requests[1].body.text, 'Ответ готов.');
    assert.equal(f.requests[1].body.voice, 'voiceRu123');
    assert.ok(f.requests.every(r => r.init.headers['x-loops-token'] === 'fixture-token'));
    assert.equal(f.audio.length, 1); assert.equal(f.audio[0].volume, 0.25);
    assert.equal(f.controller.state, 'speaking'); assert.equal(first.aborted, true);
    const ended = f.audio[0].onended; ended(); await tick(); ended(); await tick();
    assert.equal(f.microphones.length, 2); assert.equal(f.controller.state, 'listening');
    assert.equal(f.revoked.length, 1); assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('stop during settings, then a new call, prevents old audio and old microphone rearm', async () => {
  let resolveStatus;
  const f = fixture({ fetchOverride: body => body.op === 'status' ? new Promise(resolve => { resolveStatus = resolve; }) : undefined });
  try {
    f.controller.start(); f.controller.speak('Старый ответ'); await tick();
    f.controller.stop(); f.controller.start();
    resolveStatus(Response.json({ ok: true, owl: { voice: { provider: 'elevenlabs' }, eleven: { configured: true } } }));
    await tick();
    assert.equal(f.audio.length, 0); assert.equal(f.requests.length, 1);
    assert.equal(f.controller.state, 'listening'); assert.equal(f.microphones.length, 2);
  } finally { f.close(); }
});

test('interrupt long reply stops the current chunk and ignores its late onend', async () => {
  const f = fixture();
  try {
    f.controller.start(); f.controller.speak('Это длинный ответ. '.repeat(90)); await tick();
    const first = f.audio[0], ended = first.onended;
    assert.equal(f.controller.interrupt().ok, true); await tick(); ended(); await tick();
    assert.equal(first.paused, true); assert.equal(f.audio.length, 1);
    assert.equal(f.controller.state, 'listening'); assert.equal(f.microphones.length, 2);
    assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('missing audio completion is bounded, cancels playback and leaves an explicit error', async () => {
  const f = fixture();
  try {
    f.controller.start(); f.controller.speak('Проверка'); await tick();
    const timer = [...f.timers.values()].find(t => t.ms === 45000); assert.ok(timer);
    timer.fn(); await tick();
    assert.equal(f.controller.state, 'error'); assert.equal(f.controller.active, false);
    assert.equal(f.audio[0].paused, true); assert.equal(f.microphones.length, 1);
    assert.ok(f.events.some(e => e.state === 'error' && e.code === 'playback-timeout'));
    assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

for (const [status, code] of [[429, 'daily-limit'], [502, 'eleven-quota'], [401, 'eleven-auth']]) {
  test(`TTS ${code} is visible without browser fallback or mic restart`, async () => {
    const f = fixture({ fetchOverride: body => body.op === 'tts' ? Response.json({ ok: false, error: code }, { status }) : undefined });
    try {
      f.controller.start(); f.controller.speak('Проверка'); await tick();
      assert.equal(f.controller.state, 'error'); assert.equal(f.audio.length, 0);
      assert.equal(f.microphones.length, 1);
      assert.ok(f.events.some(e => e.state === 'error' && e.code === code));
    } finally { f.close(); }
  });
}

test('disabled speech returns to listening without requesting TTS', async () => {
  const f = fixture({ provider: 'off' });
  try {
    f.controller.start(); f.controller.speak('Без озвучки'); await tick();
    assert.deepEqual(f.requests.map(r => r.body.op), ['status']);
    assert.equal(f.controller.state, 'listening'); assert.equal(f.microphones.length, 2);
  } finally { f.close(); }
});

test('bridge cancels scheduled speech even before its asynchronous work starts', async () => {
  const f = fixture();
  try {
    f.controller.start(); f.controller.speak('Отменено'); f.controller.stop(); await tick();
    assert.equal(f.requests.length, 0); assert.equal(f.controller.state, 'idle');
  } finally { f.close(); }
});

test('safe localized status distinguishes browser and ElevenLabs and never echoes raw errors', () => {
  assert.match(chatsVoicePlaybackText({ state: 'playing', engine: 'elevenlabs' }), /ElevenLabs/);
  assert.match(chatsVoicePlaybackText({ state: 'playing', engine: 'browser' }), /браузера/);
  assert.match(chatsVoicePlaybackText({ state: 'preparing', engine: 'local' }), /локальный голос/);
  assert.match(chatsVoiceErrorText('local-unavailable'), /не установлен/);
  assert.match(chatsVoiceErrorText('local-busy'), /занят/);
  assert.match(chatsVoiceErrorText('daily-limit'), /Лимит/);
  assert.match(chatsVoiceErrorText('settings-auth'), /доступ/);
  assert.doesNotMatch(chatsVoiceErrorText('secret-provider-payload'), /secret-provider/);
});
