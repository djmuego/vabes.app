import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertOwlChatVoiceLiveSource,
  createOwlChatVoiceLiveBridge,
} from './voice-live-owl-chat-bind.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('Alt+click starts live session; two owner turns without restarting session', () => {
  const submits = [];
  const state = {};
  const bridge = createOwlChatVoiceLiveBridge({
    state,
    mic: { classList: { add() {}, remove() {} } },
    stopSpeaking() {},
    stopWake() {},
    submit(text) {
      submits.push(text);
      bridge.assistantPlaybackStarted();
      bridge.assistantPlaybackFinished();
    },
    lang: () => 'ru',
    SpeechRecognition: class {
      start() {}
      stop() {}
      abort() {}
    },
  });

  assert.deepEqual(bridge.handleMicClick({ altKey: true }), { ok: true });
  assert.equal(bridge.isLiveSession(), true);
  assert.equal(bridge.ctrl.state, 'listening');

  const t1 = bridge.ctrl.beginOwnerTurn();
  assert.equal(t1.ok, true);
  bridge.ctrl.markThinking(t1.turnId);
  submits.push('первый вопрос');
  bridge.assistantPlaybackStarted();
  bridge.assistantPlaybackFinished();
  assert.equal(submits.length, 1);

  const t2 = bridge.ctrl.beginOwnerTurn();
  assert.notEqual(t2.turnId, t1.turnId);
  assert.equal(bridge.ctrl.state, 'listening');
});

test('barge-in during assistant playback rejects stale enqueue', () => {
  const bridge = createOwlChatVoiceLiveBridge({
    state: {},
    stopSpeaking() {},
    submit() {},
    SpeechRecognition: class {
      start() {}
    },
  });
  bridge.startLiveConversation();
  const { turnId } = bridge.ctrl.beginOwnerTurn();
  const gen = bridge.ctrl.playbackGeneration;
  bridge.ctrl.enqueueAssistantAudio({
    turnId,
    chunkId: 'a',
    generation: gen,
    cancel: () => {},
  });
  bridge.ctrl.interruptAssistant();
  assert.equal(
    bridge.ctrl.enqueueAssistantAudio({ turnId, chunkId: 'late', generation: gen }).ok,
    false,
  );
});

test('Shift+click stops live session', () => {
  const state = {};
  const bridge = createOwlChatVoiceLiveBridge({
    state,
    mic: { classList: { add() {}, remove() {} } },
    stopSpeaking() {},
    submit() {},
    SpeechRecognition: class {
      start() {}
      stop() {}
    },
  });
  bridge.handleMicClick({ altKey: true });
  assert.equal(bridge.isLiveSession(), true);
  assert.equal(bridge.handleMicClick({ shiftKey: true }).ok, true);
  assert.equal(bridge.isLiveSession(), false);
});

test('deliberate mutation: missing playback generation must not enqueue', () => {
  const bridge = createOwlChatVoiceLiveBridge({
    state: {},
    stopSpeaking() {},
    submit() {},
    SpeechRecognition: class {
      start() {}
    },
  });
  bridge.startLiveConversation();
  const { turnId } = bridge.ctrl.beginOwnerTurn();
  assert.equal(
    bridge.ctrl.enqueueAssistantAudio({
      turnId,
      chunkId: 'x',
      generation: bridge.ctrl.playbackGeneration + 99,
    }).ok,
    false,
  );
});

test('owl-chat source wires voice live bridge', () => {
  const src = fs.readFileSync(path.join(root, 'app/owl-chat.js'), 'utf8');
  assertOwlChatVoiceLiveSource(src);
});
