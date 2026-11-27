import test from 'node:test';
import assert from 'node:assert/strict';
import { mountChatEventSounds, CHAT_SOUND_SNAPSHOT_EVENT } from './chat-event-sound-adapter.mjs';
import { eventSoundFixture, soundEvent } from './fixtures/chat-event-sound-adapter.fixture.mjs';

test('mount is page-singleton and Window teardown removes every owned listener', async () => {
  const f = await eventSoundFixture();
  assert.equal(f.installAgain(), f.adapter);
  for (const event of [CHAT_SOUND_SNAPSHOT_EVENT, 'vabes-audio-setting', 'visibilitychange', 'pointerdown', 'keydown']) {
    assert.equal(f.document.count(event), 1);
  }
  assert.equal(f.document.count('pagehide'), 0); assert.equal(f.window.count('pagehide'), 1);
  f.window.dispatchEvent(soundEvent('pagehide', null, false));
  assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 0);
  assert.equal(f.window.count('pagehide'), 0); assert.equal(f.window.count('pageshow'), 0);
  assert.equal(f.context.state, 'closed');
  assert.equal(f.adapter.observeStatus(f.detail(2)).reason, 'disposed');
});

test('baseline, duplicate and stale restoration stay silent across route remount and fresh-page reload', async () => {
  const f = await eventSoundFixture();
  try {
    f.status(5); f.status(4, 1000); f.status(5, 2000);
    assert.equal(f.starts.length, 0); assert.equal(f.decisions.length, 0);
    f.status(6, 3000); assert.equal(f.starts.length, 1); f.finish();
    f.installAgain(); f.status(6, 40_000); f.status(7, 2000);
    assert.equal(f.starts.length, 1); assert.equal(f.decisions.length, 1);
  } finally { f.dispose(); }
  const reloaded = await eventSoundFixture();
  try { reloaded.status(6); assert.equal(reloaded.starts.length, 0); reloaded.status(7, 31_000); assert.equal(reloaded.starts.length, 1); }
  finally { reloaded.dispose(); }
});

test('preparing and playing stop cues and consume new releases without delayed replay', async () => {
  const f = await eventSoundFixture();
  try {
    f.status(0); f.status(1); assert.equal(f.starts.length, 1);
    f.speech('preparing'); assert.equal(f.starts[0].stopped, true);
    f.status(2, 31_000); f.speech('playing'); f.status(3, 62_000);
    assert.equal(f.starts.length, 1); assert.equal(f.decisions.length, 1);
    f.speech('idle'); f.status(3, 63_000); assert.equal(f.starts.length, 1);
    f.speech('error'); f.status(4, 94_000); assert.equal(f.starts.length, 2);
  } finally { f.dispose(); }
});

test('master settings stay owned by the page, including volume drafts and mute', async () => {
  const f = await eventSoundFixture();
  try {
    f.status(0); f.status(1); assert.equal(f.starts[0].gain.gain.value, 0.25);
    f.settings.volume = 0.2; f.document.dispatchEvent(soundEvent('vabes-audio-setting'));
    assert.equal(f.starts[0].gain.gain.value, 0.1);
    f.speech('playing'); assert.equal(f.settings.enabled, true);
    f.settings.enabled = false; f.speech('idle'); f.status(2, 31_000);
    assert.equal(f.starts.length, 1); assert.equal(f.settings.enabled, false);
    f.settings.enabled = true; f.document.dispatchEvent(soundEvent('vabes-audio-setting')); f.status(2, 32_000);
    assert.equal(f.starts.length, 1);
  } finally { f.dispose(); }
});

test('BFCache pagehide preserves singleton/history and pageshow rereads speech state', async () => {
  const f = await eventSoundFixture();
  try {
    f.status(0); f.status(1); f.finish();
    f.window.dispatchEvent(soundEvent('pagehide', null, true));
    assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 1);
    f.status(2, 31_000); assert.equal(f.starts.length, 1);
    f.readSpeech('playing'); f.window.dispatchEvent(soundEvent('pageshow', null, true));
    assert.equal(f.installAgain(), f.adapter); f.status(3, 62_000); assert.equal(f.starts.length, 1);
    f.speech('idle'); f.status(3, 63_000); f.status(4, 94_000); assert.equal(f.starts.length, 2);
  } finally { f.dispose(); }
});

test('hidden, native-owned and ineligible events are consumed before policy evaluation', async () => {
  const f = await eventSoundFixture();
  try {
    f.status(0); f.setHidden(true); f.status(1, 31_000); f.setHidden(false);
    f.status(1, 32_000); f.status(2, 62_000, { audioOwner: 'native' });
    f.settings.presentation.audioOwner = 'native'; f.status(3, 93_000);
    f.settings.presentation.audioOwner = 'browser'; f.status(4, 124_000, { ordinaryReleaseEligible: false });
    f.status(4, 125_000); assert.equal(f.starts.length, 0); assert.equal(f.decisions.length, 0);
    f.status(5, 155_000); assert.equal(f.starts.length, 1);
  } finally { f.dispose(); }
});

test('explicit policy refusal or failure is quiet and is never retried from an old snapshot', async () => {
  for (const decide of [() => ({ play: null }), () => { throw new Error('policy unavailable'); }]) {
    const f = await eventSoundFixture({ decide });
    try { f.status(0); f.status(1); f.status(1, 31_000); assert.equal(f.starts.length, 0); assert.equal(f.decisions.length, 1); }
    finally { f.dispose(); }
  }
  assert.throws(() => mountChatEventSounds(), /getSettings/);
});

test('async policy results are drained and never schedule delayed notification playback', async () => {
  for (const decide of [() => Promise.reject(new Error('async policy unavailable')), () => Promise.resolve({ play: 'done' })]) {
    const f = await eventSoundFixture({ decide });
    try {
      f.status(0);
      assert.equal(f.adapter.observeStatus(f.detail(1)).reason, 'asynchronous-policy');
      await new Promise(resolve => setImmediate(resolve));
      f.status(1, 31_000); assert.equal(f.starts.length, 0); assert.equal(f.decisions.length, 1);
    } finally { f.dispose(); }
  }
});

test('mount reads an already active speech client before any first cue', async () => {
  const f = await eventSoundFixture({ initialSpeech: 'playing' });
  try {
    f.status(0); f.status(1); assert.equal(f.starts.length, 0);
    f.speech('idle'); await f.prepare();
    f.status(1, 31_000); assert.equal(f.starts.length, 0);
    f.status(2, 62_000); assert.equal(f.starts.length, 1);
  } finally { f.dispose(); }
});

test('confirmed send and mic methods preserve source IDs through speech suppression', async () => {
  const f = await eventSoundFixture();
  try {
    f.adapter.messageAccepted({ messageId: 'chat:message', accepted: true }); assert.equal(f.starts.length, 1); f.finish();
    f.speech('playing'); f.adapter.microphoneReady({ sessionId: 'session', ready: true });
    f.adapter.messageAccepted({ messageId: 'chat:next', accepted: true }); assert.equal(f.starts.length, 1);
    f.speech('idle'); f.adapter.microphoneReady({ sessionId: 'session', ready: true });
    f.adapter.messageAccepted({ messageId: 'chat:next', accepted: true }); assert.equal(f.starts.length, 1);
    f.adapter.microphoneReady({ sessionId: 'new-session', ready: true }); assert.equal(f.starts.length, 2);
  } finally { f.dispose(); }
});

test('late idle or error from a replaced speech owner cannot release current playing audio', async () => {
  for (const stale of ['idle', 'error']) {
    const f = await eventSoundFixture();
    try {
      f.status(0); f.speech('playing');
      f.adapter.onSpeech({ state: stale, engine: 'old-owner' });
      f.status(1, 31_000);
      assert.equal(f.starts.length, 0, stale); assert.equal(f.decisions.length, 0);
      f.speech('idle'); f.status(1, 32_000); assert.equal(f.starts.length, 0);
      f.status(2, 63_000); assert.equal(f.starts.length, 1);
    } finally { f.dispose(); }
  }
});

test('late preparing from a replaced owner cannot mute a currently idle owner', async () => {
  const f = await eventSoundFixture();
  try {
    f.status(0); f.adapter.onSpeech({ state: 'preparing', engine: 'old-owner' });
    f.status(1, 31_000); assert.equal(f.starts.length, 1);
  } finally { f.dispose(); }
});

test('current owner getter failure stays quiet and optional getter absence retains callback support', async () => {
  let failed = true;
  const f = await eventSoundFixture({ getSpeechState: () => { if (failed) throw new Error('owner unavailable'); return { state: 'idle' }; } });
  try {
    f.status(0); f.adapter.onSpeech({ state: 'idle' }); f.status(1);
    assert.equal(f.starts.length, 0);
    failed = false; f.adapter.onSpeech({ state: 'idle' }); await f.prepare();
    f.status(1, 31_000); assert.equal(f.starts.length, 0);
    f.status(2, 62_000); assert.equal(f.starts.length, 1);
  } finally { f.dispose(); }
  const callbackOnly = await eventSoundFixture({ getSpeechState: null });
  try {
    callbackOnly.status(0); callbackOnly.adapter.onSpeech({ state: 'playing' }); callbackOnly.status(1);
    assert.equal(callbackOnly.starts.length, 0);
    callbackOnly.adapter.onSpeech({ state: 'idle' }); callbackOnly.status(2, 31_000); assert.equal(callbackOnly.starts.length, 1);
  } finally { callbackOnly.dispose(); }
});
