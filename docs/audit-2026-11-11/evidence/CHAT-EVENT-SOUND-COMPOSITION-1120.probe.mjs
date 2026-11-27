import test from 'node:test';
import assert from 'node:assert/strict';
import { compositionPins, pinnedPage, currentCompositionFixture, tick } from '../../../app/lib/fixtures/chat-sound-current-composition.mjs';
import { CHAT_SOUND_SNAPSHOT_EVENT } from '../../../app/lib/chat-event-sound-adapter.mjs';

const fixture = (page, options) => currentCompositionFixture({ page, ...options });
const cueFiles = f => f.sink.starts.map(source => source.buffer);
async function accept(f, text = 'Committed action', response = { ok: true, reply: 'Accepted' }) {
  const index = f.pending.length;
  const result = f.send(text); await tick();
  assert.equal(f.pending.length, index + 1, 'Actual request boundary must be reached');
  f.pending[index].resolve(response);
  return result;
}
function oneMount(f) {
  assert.equal(f.installAgain(), f.listener);
  assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 1);
  for (const event of ['vabes-audio-setting', 'pointerdown', 'keydown']) assert.equal(f.document.count(event), 1);
  for (const event of ['pagehide', 'pageshow']) assert.equal(f.windowEvents.count(event), 1);
}

for (const pin of compositionPins) {
  const page = pinnedPage(pin);
  test(`${pin.name}: unmodified source has no action hooks or publisher`, async () => {
    for (const marker of ['VabesChatSounds', 'onMicrophoneReady', CHAT_SOUND_SNAPSHOT_EVENT, 'mountChatEventSounds']) {
      assert.equal(page.includes(marker), false, `Unexpected source wire: ${marker}`);
    }
    const f = await fixture(page, { wired: false });
    try {
      await accept(f); f.microphone().start(); f.recognitions.at(-1).ready();
      f.status(0); f.status(1);
      assert.equal(f.sink.starts.length, 0); assert.equal(f.legacy.length, 1);
    } finally { f.close(); }
  });

  test(`${pin.name}: local microphone waits for graph and accepted session`, async () => {
    const f = await fixture(page, { localMic: true });
    try {
      const mic = f.microphone(); mic.start();
      assert.equal(f.sink.starts.length, 0);
      f.releaseMedia(); await tick();
      assert.ok(f.transports.includes('start')); assert.equal(f.sink.starts.length, 0);
      f.acceptMicrophone(); await tick();
      assert.deepEqual(cueFiles(f), ['mic-ready-soft.wav']);
      mic.stop(); f.finishCue(); assert.equal(f.sink.starts.length, 1);
    } finally { f.close(); }
  });

  test(`${pin.name}: one speech client going idle cannot release a second current playing client`, async () => {
    const f = await fixture(page);
    try {
      const call = f.callSpeech(), message = f.speech();
      const spokenCall = call.speak('First current speech pipeline.');
      const spokenMessage = message.speak('Second current speech pipeline.'); await tick();
      assert.equal(call.playback.state, 'playing'); assert.equal(message.playback.state, 'playing');
      call.cancel(); assert.equal((await spokenCall).status, 'canceled');
      f.setStableMessageId('other-client-still-speaking'); await accept(f);
      assert.equal(f.sink.starts.length, 0); assert.equal(f.activePipelines(), 1);
      message.cancel(); assert.equal((await spokenMessage).status, 'canceled');
      await accept(f); assert.equal(f.sink.starts.length, 0);
      f.setStableMessageId(null); await accept(f); assert.equal(f.sink.starts.length, 1);
    } finally { f.close(); }
  });

  for (const navV2 of [false, true]) {
    const name = `${pin.name}, navV2=${navV2}`;
    test(`${name}: commit once, busy retry and same persisted ID stay quiet across project switch`, async () => {
      const f = await fixture(page, { navV2 });
      try {
        f.setStableMessageId('stable-send');
        const request = f.send('Original project message'); await tick();
        assert.equal(f.pending.length, 1); assert.equal(f.sink.starts.length, 0);
        assert.equal(await f.send('Busy retry'), false); assert.equal(f.pending.length, 1);
        await f.switchProject('pulsatoria'); oneMount(f);
        f.pending[0].resolve({ ok: true, reply: 'Reply to original chat' });
        assert.equal(await request, true);
        assert.equal(f.pending[0].body.project, 'vabes');
        assert.deepEqual(cueFiles(f), ['message-sent-soft.wav']); f.finishCue();
        await f.switchProject('vabes');
        await accept(f, 'Same persisted action ID'); assert.equal(f.sink.starts.length, 1);
        for (const response of [{ ok: false }, null, { reply: 'Ambiguous success' }]) {
          f.setStableMessageId(null); await accept(f, 'Rejected action', response);
          assert.equal(f.sink.starts.length, 1);
        }
        const beforePassport = f.pending.length;
        assert.equal(await f.send('/memory goal: Store a checkpoint'), true);
        assert.equal(f.pending.length, beforePassport); assert.equal(f.sink.starts.length, 1);
        f.setStorageFailure(true); assert.equal(await f.send('Cannot persist'), false);
        assert.equal(f.sink.starts.length, 1);
      } finally { f.close(); }
    });

    test(`${name}: actual start once, recognizer retry same session, stale callback and factory namespaces`, async () => {
      const f = await fixture(page, { navV2 });
      try {
        const mic = f.microphone(); mic.start();
        assert.equal(f.sink.starts.length, 0, 'Optimistic listening must not sound');
        let recognition = f.recognitions.at(-1); recognition.ready(); recognition.ready();
        assert.deepEqual(cueFiles(f), ['mic-ready-soft.wav']); f.finishCue();
        recognition.onend(); f.timers.at(-1)();
        recognition = f.recognitions.at(-1); recognition.ready();
        assert.equal(f.sink.starts.length, 1, 'Automatic recognition rearm is the same explicit session');
        const late = recognition.onstart; mic.stop(); late();
        assert.equal(f.sink.starts.length, 1);
        mic.start(); f.recognitions.at(-1).ready(); assert.equal(f.sink.starts.length, 2); f.finishCue();
        const next = f.newMicrophone(); next.start(); f.recognitions.at(-1).ready();
        assert.equal(f.sink.starts.length, 3, 'Factory namespace must distinguish generation 1');
        oneMount(f);
      } finally { f.close(); }
    });

    test(`${name}: status replay, repeated mount, project switch and Back preserve one source`, async () => {
      const f = await fixture(page, { navV2 });
      try {
        f.status(4); f.status(5); assert.deepEqual(cueFiles(f), ['notification-soft.wav']); f.finishCue();
        f.status(5); f.status(4); f.advance(31000); f.status(5);
        await f.switchProject('pulsatoria'); oneMount(f); f.status(5);
        await f.back(); oneMount(f); f.status(5);
        assert.equal(f.sink.starts.length, 1); assert.equal(f.sink.decisions.length, 1);
        f.suspend(); f.advance(31000); f.status(6); f.restore(); oneMount(f); f.status(6);
        assert.equal(f.sink.starts.length, 1);
        f.advance(31000); f.status(7); f.finishCue(); f.status(7);
        assert.equal(f.sink.starts.length, 2); assert.equal(f.legacy.length, 0);
      } finally { f.close(); }
      assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 0);
      assert.equal(f.windowEvents.count('pagehide'), 0);
    });

    test(`${name}: master mute consumes send, mic and release IDs without replay`, async () => {
      const f = await fixture(page, { navV2 });
      try {
        f.status(0); f.setStableMessageId('muted-send'); f.master(false, 0.4);
        await accept(f); f.microphone().start(); const recognition = f.recognitions.at(-1); recognition.ready(); f.status(1);
        assert.equal(f.sink.starts.length, 0);
        f.master(true, 0.4); await accept(f); recognition.ready(); f.status(1);
        assert.equal(f.sink.starts.length, 0); assert.equal(f.sink.settings.volume, 0.4);
        f.setStableMessageId(null); await accept(f, 'Future action');
        assert.deepEqual(cueFiles(f), ['message-sent-soft.wav']);
      } finally { f.close(); }
    });

    test(`${name}: both real speech pipelines suppress actions; stale idle never releases current owner`, async () => {
      const f = await fixture(page, { navV2 });
      try {
        f.status(0);
        for (const kind of ['message', 'call']) {
          f.newMicrophone().start(); const recognition = f.recognitions.at(-1);
          const speech = kind === 'message' ? f.speech() : f.callSpeech();
          const speaking = speech.speak('Speech must own the sound output.');
          assert.equal(speech.playback.state, 'preparing');
          const expected = f.sink.starts.length;
          recognition.ready(); assert.equal(f.sink.starts.length, expected);
          f.setStableMessageId(`speech-${kind}`); await accept(f);
          recognition.ready();
          await tick(); assert.equal(speech.playback.state, 'playing');
          for (const state of ['idle', 'error']) f.listener.onSpeech({ state, engine: 'stale-owner' });
          f.advance(31000); f.status(kind === 'message' ? 1 : 2);
          assert.equal(f.sink.starts.length, expected);
          assert.equal(f.activePipelines(), 1);
          speech.cancel(); assert.equal((await speaking).status, 'canceled');
          await accept(f); recognition.ready(); f.status(kind === 'message' ? 1 : 2);
          assert.equal(f.sink.starts.length, expected, 'Suppressed historical IDs cannot replay');
        }
        f.setStableMessageId(null); await accept(f, 'New action after both speech clients stop');
        assert.deepEqual(cueFiles(f), ['message-sent-soft.wav']);
        assert.equal(f.sink.settings.enabled, true); oneMount(f);
      } finally { f.close(); }
    });
  }
}

const page = pinnedPage(compositionPins.at(-1));
test('negative control: publisher without delegating old ordinary audio yields two playback requests', async () => {
  const f = await fixture(page, { delegateOrdinary: false });
  try { f.status(0); f.status(1); assert.equal(f.sink.starts.length, 1); assert.equal(f.legacy.length, 1); }
  finally { f.close(); }
});
test('negative control: unsafe independent second snapshot consumer is detected', async () => {
  const f = await fixture(page, { duplicateConsumer: true });
  try {
    assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 2);
    f.status(0); f.status(1); assert.equal(f.sink.starts.length + f.duplicateStarts, 2);
  } finally { f.close(); }
});
test('negative control: message-only getter allows a cue over actual active call speech', async () => {
  const f = await fixture(page, { aggregateSpeech: false });
  try {
    const speech = f.callSpeech(); const speaking = speech.speak('Active call bridge.'); await tick();
    assert.equal(speech.playback.state, 'playing'); await accept(f);
    assert.equal(f.sink.starts.length, 1, 'Counterexample: single-source getter is insufficient');
    speech.cancel(); assert.equal((await speaking).status, 'canceled');
  } finally { f.close(); }
});
test('negative control: optimistic send hook is caught before request acknowledgement', async () => {
  const f = await fixture(page, { earlySend: true });
  try {
    const result = f.send('Still pending'); await tick();
    assert.equal(f.pending.length, 1); assert.equal(f.sink.starts.length, 1, 'Counterexample: pending action must remain quiet');
    f.pending[0].resolve({ ok: false }); await result;
  } finally { f.close(); }
});
test('negative control: optimistic recognition hook is caught before actual microphone start', async () => {
  const f = await fixture(page, { earlyMic: true });
  try { f.microphone().start(); assert.equal(f.sink.starts.length, 1, 'Counterexample: rec.start() is not readiness'); }
  finally { f.close(); }
});
