import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertOwlChatVoiceLiveSource,
  attachOwlChatVoiceLiveDocumentLifecycle,
  createOwlChatVoiceLiveBridge,
} from './voice-live-owl-chat-bind.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function createFakeDocument(initialVisibility = 'visible') {
  const listeners = new Map();
  return {
    visibilityState: initialVisibility,
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    emit(type) {
      listeners.get(type)?.();
    },
  };
}

function createTrackingRecognition() {
  let instances = [];
  class FakeRec {
    constructor() {
      this.onerror = null;
      this.onend = null;
      instances.push(this);
    }
    start() {}
    stop() {}
    abort() {}
    emitError(code) {
      this.onerror?.({ error: code });
    }
    emitEnd() {
      this.onend?.();
    }
  }
  return {
    FakeRec,
    get last() {
      return instances.at(-1);
    },
    get count() {
      return instances.length;
    },
  };
}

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

test('hidden document stops live session and releases recognition', () => {
  let releaseCalls = 0;
  const state = {};
  const bridge = createOwlChatVoiceLiveBridge({
    state,
    mic: { classList: { add() {}, remove() {} } },
    stopSpeaking() {},
    submit() {},
    SpeechRecognition: class {
      stop() {
        releaseCalls += 1;
      }
      abort() {}
      start() {}
    },
  });
  const doc = createFakeDocument('visible');
  attachOwlChatVoiceLiveDocumentLifecycle(bridge, doc);
  bridge.startLiveConversation();
  assert.equal(bridge.isLiveSession(), true);
  doc.visibilityState = 'hidden';
  doc.emit('visibilitychange');
  assert.equal(bridge.isLiveSession(), false);
  assert.equal(bridge.ctrl.state, 'off');
  assert.ok(releaseCalls >= 1);
});

test('pagehide releases live session once', () => {
  let releases = 0;
  const state = {};
  const bridge = createOwlChatVoiceLiveBridge({
    state,
    stopSpeaking() {},
    submit() {},
    SpeechRecognition: class {
      stop() {
        releases += 1;
      }
      abort() {}
      start() {}
    },
  });
  const doc = createFakeDocument();
  attachOwlChatVoiceLiveDocumentLifecycle(bridge, doc);
  bridge.startLiveConversation();
  doc.emit('pagehide');
  doc.emit('pagehide');
  assert.equal(bridge.ctrl.state, 'off');
  assert.equal(releases, 1);
});

test('permission denial stops live capture without auto rearm', () => {
  const state = {};
  const recs = createTrackingRecognition();
  const bridge = createOwlChatVoiceLiveBridge({
    state,
    stopSpeaking() {},
    submit() {},
    SpeechRecognition: recs.FakeRec,
  });
  bridge.startLiveConversation();
  assert.equal(recs.count, 1);
  recs.last.emitError('not-allowed');
  assert.equal(bridge.ctrl.state, 'error');
  assert.equal(state.liveSessionError?.code, 'not-allowed');
  recs.last.emitEnd();
  assert.equal(recs.count, 1, 'must not auto-restart recognition after permission denial');
});

test('deliberate mutation: error state must block rearm even if blocked flag cleared', () => {
  const state = {};
  const recs = createTrackingRecognition();
  const bridge = createOwlChatVoiceLiveBridge({
    state,
    stopSpeaking() {},
    submit() {},
    SpeechRecognition: recs.FakeRec,
  });
  bridge.startLiveConversation();
  recs.last.emitError('not-allowed');
  state.liveSessionBlocked = false;
  recs.last.emitEnd();
  assert.equal(recs.count, 1);
});
