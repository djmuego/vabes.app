import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VOICE_LIVE_STATES,
  createVoiceLiveController,
} from './voice-live-controller.mjs';

test('VOICE_LIVE_STATES includes required lifecycle values', () => {
  for (const s of ['off', 'connecting', 'listening', 'thinking', 'speaking']) {
    assert.ok(VOICE_LIVE_STATES.includes(s));
  }
});

test('multiple owner turns after one explicit start without re-clicking mic owner', () => {
  const ctrl = createVoiceLiveController();
  assert.equal(ctrl.startConversation().ok, true);
  assert.equal(ctrl.markConnected().ok, true);
  const t1 = ctrl.beginOwnerTurn();
  assert.equal(t1.ok, true);
  assert.equal(ctrl.markThinking(t1.turnId).ok, true);
  assert.equal(ctrl.completeTurn(t1.turnId).ok, true);
  const t2 = ctrl.beginOwnerTurn();
  assert.notEqual(t2.turnId, t1.turnId);
  assert.equal(ctrl.state, 'listening');
});

test('barge-in flushes queued playback and bumps generation', () => {
  let cancelled = 0;
  const ctrl = createVoiceLiveController();
  ctrl.startConversation();
  ctrl.markConnected();
  const { turnId } = ctrl.beginOwnerTurn();
  const gen = ctrl.playbackGeneration;
  ctrl.enqueueAssistantAudio({
    turnId,
    chunkId: 'a',
    generation: gen,
    cancel: () => {
      cancelled += 1;
    },
  });
  ctrl.enqueueAssistantAudio({ turnId, chunkId: 'b', generation: gen, cancel: () => {} });
  assert.equal(ctrl.pendingPlayback, 2);
  const intr = ctrl.interruptAssistant();
  assert.equal(intr.ok, true);
  assert.equal(intr.dropped, 2);
  assert.ok(cancelled >= 1);
  assert.equal(
    ctrl.enqueueAssistantAudio({ turnId, chunkId: 'late', generation: gen }).ok,
    false,
  );
});

test('stop conversation releases resources once', () => {
  let releases = 0;
  const ctrl = createVoiceLiveController({ onRelease: () => { releases += 1; } });
  ctrl.startConversation();
  ctrl.markConnected();
  ctrl.stopConversation();
  ctrl.stopConversation();
  assert.equal(releases, 1);
  assert.equal(ctrl.state, 'off');
});

test('echo guard rejects user transcript while assistant audio is queued', () => {
  const ctrl = createVoiceLiveController();
  ctrl.startConversation();
  ctrl.markConnected();
  const { turnId } = ctrl.beginOwnerTurn();
  ctrl.enqueueAssistantAudio({
    turnId,
    chunkId: 'x',
    generation: ctrl.playbackGeneration,
  });
  assert.equal(ctrl.shouldAcceptUserTranscript('привет').ok, false);
});

test('markError releases session resources once and clears capture state', () => {
  let releases = 0;
  const ctrl = createVoiceLiveController({ onRelease: () => { releases += 1; } });
  ctrl.startConversation();
  ctrl.markConnected();
  const { turnId } = ctrl.beginOwnerTurn();
  ctrl.enqueueAssistantAudio({
    turnId,
    chunkId: 'x',
    generation: ctrl.playbackGeneration,
  });
  assert.equal(ctrl.suppressUserCapture, true);
  ctrl.markError('provider-down');
  assert.equal(releases, 1);
  assert.equal(ctrl.state, 'error');
  assert.equal(ctrl.activeTurnId, null);
  assert.equal(ctrl.suppressUserCapture, false);
  ctrl.markError('again');
  assert.equal(releases, 1);
});

test('restart after markError requires completed cleanup then starts fresh session', () => {
  let releases = 0;
  const ctrl = createVoiceLiveController({ onRelease: () => { releases += 1; } });
  ctrl.startConversation();
  ctrl.markConnected();
  ctrl.beginOwnerTurn();
  ctrl.markError('mic-lost');
  assert.equal(releases, 1);
  const restart = ctrl.startConversation();
  assert.equal(restart.ok, true);
  assert.equal(ctrl.state, 'connecting');
  assert.equal(ctrl.markConnected().ok, true);
  const turn = ctrl.beginOwnerTurn();
  assert.ok(turn.turnId);
});

test('markError then stopConversation still releases once', () => {
  let releases = 0;
  const ctrl = createVoiceLiveController({ onRelease: () => { releases += 1; } });
  ctrl.startConversation();
  ctrl.markConnected();
  ctrl.markError('fail');
  ctrl.stopConversation();
  assert.equal(releases, 1);
  assert.equal(ctrl.state, 'off');
});

test('deliberate mutation: stale generation must not enqueue assistant audio', () => {
  const ctrl = createVoiceLiveController();
  ctrl.startConversation();
  ctrl.markConnected();
  const { turnId } = ctrl.beginOwnerTurn();
  ctrl.interruptAssistant();
  const broken = ctrl.enqueueAssistantAudio({
    turnId,
    chunkId: 'stale',
    generation: 0,
  });
  assert.equal(broken.ok, false);
  const fixed = ctrl.enqueueAssistantAudio({
    turnId,
    chunkId: 'fresh',
    generation: ctrl.playbackGeneration,
  });
  assert.equal(fixed.ok, true);
});
