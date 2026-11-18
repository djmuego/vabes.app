import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createSoundEventState, applySoundEvent } from './sound-events.mjs';
import { createChatInteractionSounds, CHAT_CUE_LEVEL, CHAT_CUE_FILES } from './chat-interaction-sounds.mjs';

const gesture = { type: 'pointerdown', isTrusted: true };

function fixture(overrides = {}) {
  const settings = { enabled: true, volume: 0.5 };
  const started = [];
  let hidden = false;
  let creates = 0;
  let resumes = 0;
  const context = {
    state: 'suspended', currentTime: 12, destination: {},
    async resume() { resumes++; this.state = 'running'; },
    async close() { this.state = 'closed'; },
    createGain() {
      return { gain: { value: 0, setValueAtTime(value) { this.value = value; } }, connect() {}, disconnect() {} };
    },
    createBufferSource() {
      return {
        connect(gain) { this.gain = gain; }, disconnect() {},
        start() { started.push(this); },
        stop() { this.stopped = true; this.onended?.(); },
      };
    },
  };
  const adapter = createChatInteractionSounds({
    getSettings: () => settings,
    createContext: () => { creates++; return context; },
    loadBuffer: async url => ({ file: url.pathname.split('/').at(-1) }),
    isHidden: () => hidden,
    userActivation: () => ({ isActive: true }),
    ...overrides,
  });
  return { adapter, settings, started, context, hide() { hidden = true; }, show() { hidden = false; },
    get creates() { return creates; }, get resumes() { return resumes; } };
}

test('a gesture prepares audio silently, confirmed playback never resumes it', async () => {
  const f = fixture();
  assert.equal(f.adapter.microphoneReady({ sessionId: 'early', ready: true }).reason, 'not-ready');
  assert.equal(f.creates, 0);
  assert.equal(await f.adapter.unlockFromGesture({ ...gesture, isTrusted: false }), false);
  assert.equal(await f.adapter.unlockFromGesture({ type: 'change', isTrusted: true }), false);
  assert.equal(f.creates, 0);
  assert.equal(await f.adapter.unlockFromGesture(gesture), true);
  assert.equal(f.started.length, 0);
  assert.equal(f.adapter.microphoneReady({ sessionId: 'early', ready: true }).reason, 'duplicate');
  assert.equal(f.adapter.microphoneReady({ sessionId: 'ready', ready: true }).played, true);
  assert.equal(f.started[0].buffer.file, CHAT_CUE_FILES['mic-ready']);
  assert.equal(f.started[0].gain.gain.value, 0.5 * CHAT_CUE_LEVEL);
  f.started[0].onended();
  f.context.state = 'suspended';
  assert.equal(f.adapter.messageAccepted({ messageId: 'background', accepted: true }).reason, 'not-ready');
  assert.equal(f.resumes, 1);
});

test('permission denial and optimistic, failed or malformed sends remain silent', async () => {
  const f = fixture();
  await f.adapter.unlockFromGesture(gesture);
  for (const ready of [false, undefined, 'listening']) {
    assert.equal(f.adapter.microphoneReady({ sessionId: 'denied', ready }).played, false);
  }
  for (const accepted of [false, undefined, 'saved']) {
    assert.equal(f.adapter.messageAccepted({ messageId: 'draft', accepted }).played, false);
  }
  assert.equal(f.adapter.messageAccepted({ accepted: true }).reason, 'missing-id');
  assert.equal(f.adapter.microphoneReady({ sessionId: ' ', ready: true }).reason, 'missing-id');
  assert.equal(f.started.length, 0);
  assert.equal(f.adapter.messageAccepted({ messageId: 'ack', accepted: true }).played, true);
  f.started[0].onended();
  assert.equal(f.adapter.messageAccepted({ messageId: 'ack', accepted: true }).reason, 'duplicate');
  assert.equal(f.started.length, 1);
});

test('notifications require a fresh ID and an allowed existing policy decision', async () => {
  const f = fixture();
  await f.adapter.unlockFromGesture(gesture);
  const state = createSoundEventState({ quietHours: { enabled: false } });
  const decision = applySoundEvent(state, { verdict: 'GO', project: 'vabes' }, 50_000);
  assert.equal(f.adapter.notification({ eventId: 'history', isNew: false, decision }).played, false);
  assert.equal(f.adapter.notification({ eventId: 'history', isNew: true, decision }).reason, 'duplicate');
  assert.equal(f.adapter.notification({ eventId: 'fresh', isNew: true, decision }).played, true);
  f.started[0].onended();
  assert.equal(f.adapter.notification({ eventId: 'fresh', isNew: true, decision }).reason, 'duplicate');
  assert.equal(f.adapter.notification({ eventId: 'poll', decision }).played, false);
  assert.equal(f.adapter.notification({ eventId: 'raw', isNew: true, decision: { play: 'blocked' } }).played, false);
  assert.equal(f.started.length, 1);
});

test('existing quiet-hour, mute and project filtering decisions cannot be overridden', async () => {
  const f = fixture();
  await f.adapter.unlockFromGesture(gesture);
  const now = new Date(2026, 10, 19, 2, 0).getTime();
  for (const settings of [{}, { muted: true }, { selectedProjects: ['other'] }]) {
    const decision = applySoundEvent(createSoundEventState(settings), { verdict: 'GO', project: 'vabes' }, now);
    assert.equal(decision.play, null);
    assert.equal(f.adapter.notification({ eventId: JSON.stringify(settings), isNew: true, decision }).played, false);
  }
  assert.equal(f.started.length, 0);
});

test('master mute and live slider drafts stop current audio and never replay dropped events', async () => {
  const f = fixture();
  await f.adapter.unlockFromGesture(gesture);
  f.adapter.messageAccepted({ messageId: 'one', accepted: true });
  f.settings.volume = 0.2;
  f.adapter.syncSettings();
  assert.equal(f.started[0].gain.gain.value, 0.2 * CHAT_CUE_LEVEL);
  f.settings.enabled = false;
  f.adapter.syncSettings();
  assert.equal(f.started[0].stopped, true);
  assert.equal(f.adapter.messageAccepted({ messageId: 'muted', accepted: true }).reason, 'muted');
  f.settings.enabled = true;
  f.settings.volume = 0;
  assert.equal(f.adapter.microphoneReady({ sessionId: 'zero', ready: true }).reason, 'muted');
  f.settings.volume = 0.5;
  assert.equal(f.adapter.messageAccepted({ messageId: 'muted', accepted: true }).reason, 'duplicate');
  assert.equal(f.adapter.microphoneReady({ sessionId: 'zero', ready: true }).reason, 'duplicate');
  assert.equal(f.started.length, 1);
});

test('hidden pages and overlapping cues drop events without an audible queue', async () => {
  const f = fixture();
  await f.adapter.unlockFromGesture(gesture);
  f.adapter.microphoneReady({ sessionId: 'one', ready: true });
  assert.equal(f.adapter.messageAccepted({ messageId: 'overlap', accepted: true }).reason, 'busy');
  f.hide();
  f.adapter.syncSettings();
  assert.equal(f.started[0].stopped, true);
  assert.equal(f.adapter.messageAccepted({ messageId: 'hidden', accepted: true }).reason, 'hidden');
  f.show();
  assert.equal(f.adapter.messageAccepted({ messageId: 'hidden', accepted: true }).reason, 'duplicate');
  assert.equal(f.adapter.messageAccepted({ messageId: 'overlap', accepted: true }).reason, 'duplicate');
  assert.equal(f.started.length, 1);
});

test('autoplay, loading and source failures are silent and can prepare again on another gesture', async () => {
  let allow = false;
  const f = fixture({ loadBuffer: async () => { if (!allow) throw new Error('blocked'); return {}; } });
  assert.equal(await f.adapter.unlockFromGesture(gesture), false);
  assert.equal(f.adapter.microphoneReady({ sessionId: 'while-loading', ready: true }).reason, 'not-ready');
  allow = true;
  assert.equal(await f.adapter.unlockFromGesture(gesture), true);
  f.context.createBufferSource = () => { throw new Error('no device'); };
  assert.equal(f.adapter.messageAccepted({ messageId: 'broken', accepted: true }).reason, 'unavailable');
  assert.equal(f.adapter.messageAccepted({ messageId: 'broken', accepted: true }).reason, 'duplicate');
  const blocked = fixture();
  blocked.context.resume = async () => { throw new Error('NotAllowedError'); };
  assert.equal(await blocked.adapter.unlockFromGesture(gesture), false);
  assert.equal(blocked.adapter.messageAccepted({ messageId: 'blocked', accepted: true }).played, false);
  assert.equal(blocked.started.length, 0);
});

test('missing settings, inactive activation and disabled settings never create audio', async () => {
  assert.throws(() => createChatInteractionSounds(), /getSettings/);
  for (const getSettings of [() => null, () => { throw new Error(); }, () => ({ enabled: true, volume: '0.5' })]) {
    const f = fixture({ getSettings });
    assert.equal(await f.adapter.unlockFromGesture(gesture), false);
    assert.equal(f.creates, 0);
  }
  const f = fixture({ userActivation: () => ({ isActive: false }) });
  assert.equal(await f.adapter.unlockFromGesture(gesture), false);
  assert.equal(f.creates, 0);
});

test('dispose during decoding suppresses pending readiness and all later events', async () => {
  const resolvers = [];
  const f = fixture({ loadBuffer: () => new Promise(resolve => resolvers.push(resolve)) });
  const pending = f.adapter.unlockFromGesture(gesture);
  await Promise.resolve();
  f.adapter.dispose();
  resolvers.forEach(resolve => resolve({}));
  assert.equal(await pending, false);
  assert.equal(f.context.state, 'closed');
  assert.equal(f.adapter.messageAccepted({ messageId: 'disposed', accepted: true }).reason, 'disposed');
  assert.equal(f.adapter.notification({ eventId: 'disposed', isNew: true, decision: { play: 'done' } }).reason, 'disposed');
  assert.equal(await f.adapter.unlockFromGesture(gesture), false);
});

test('original WAVs match reported duration/amplitude, have silent edges and remain below -21 dBFS', async () => {
  const base = new URL('../../brand/agents/chat-sounds-1119/', import.meta.url);
  const report = JSON.parse(await readFile(new URL('measurements.json', base), 'utf8'));
  const hashes = new Set();
  assert.equal(report.cues.length, 3);
  for (const cue of report.cues) {
    const wav = await readFile(new URL(cue.file, base));
    hashes.add(createHash('sha256').update(wav).digest('hex'));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.readUInt16LE(20), 1);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 48_000);
    assert.equal(wav.readUInt16LE(34), 16);
    const count = wav.readUInt32LE(40) / 2;
    let peak = 0;
    let energy = 0;
    for (let i = 0; i < count; i++) {
      const value = wav.readInt16LE(44 + i * 2) / 32768;
      peak = Math.max(peak, Math.abs(value));
      energy += value ** 2;
      if (i < 100 || i > count - 100) assert.equal(value, 0);
    }
    assert.equal(count * 1000 / 48_000, cue.durationMs);
    assert.ok(cue.durationMs >= 80 && cue.durationMs <= 250);
    assert.ok(Math.abs(20 * Math.log10(peak) - cue.peakDbFS) < 0.00001);
    assert.ok(Math.abs(20 * Math.log10(Math.sqrt(energy / count)) - cue.rmsDbFS) < 0.00001);
    assert.ok(peak < 10 ** (-21 / 20));
    assert.equal(cue.cueLevel, CHAT_CUE_LEVEL);
    assert.ok(Math.abs(20 * Math.log10(peak * 0.5 * CHAT_CUE_LEVEL) - cue.defaultPlaybackPeakDbFS) < 0.00001);
  }
  assert.equal(hashes.size, 3);
});
