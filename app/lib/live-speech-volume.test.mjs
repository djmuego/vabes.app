import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampUnitVolume,
  resolveLiveVolumeFromEvent,
  applyLiveSpeechVolume,
  shouldSilenceLiveSpeech,
  buildAudioSettingDetail,
  shouldApplyPolledSoundVolume,
  applyChatLiveVolumeFromDetail,
  applyLiveVolumeFromEvent,
  bindVabesAudioSettingListener,
} from './live-speech-volume.mjs';

function fakePlayer(startVolume = 0.5) {
  return {
    volume: startVolume,
    paused: false,
    pause() {
      this.paused = true;
    },
    play() {
      this.paused = false;
    },
  };
}

test('long speech on same player follows slider 80 -> 20 -> 0 without replacement', () => {
  const player = fakePlayer(0.8);
  assert.equal(applyLiveSpeechVolume(player, 0.8).applied, true);
  assert.equal(player.volume, 0.8);
  assert.equal(applyLiveSpeechVolume(player, 0.2).applied, true);
  assert.equal(player.volume, 0.2);
  assert.equal(player.paused, false);
  const mute = applyLiveSpeechVolume(player, 0);
  assert.equal(mute.muted, true);
  assert.equal(mute.stopped, true);
  assert.equal(player.volume, 0);
  assert.equal(player.paused, true);
});

test('resolveLiveVolumeFromEvent uses broadcast detail including draft preview', () => {
  assert.equal(resolveLiveVolumeFromEvent({ volume: 0.35 }, 0.8), 0.35);
  assert.equal(resolveLiveVolumeFromEvent({}, 0.55), 0.55);
  assert.equal(resolveLiveVolumeFromEvent(null, 1.5), 1);
});

test('buildAudioSettingDetail publishes draft while dragging and committed when idle', () => {
  assert.deepEqual(
    buildAudioSettingDetail({ enabled: true, volume: 0.8, volumeDraft: 0.2 }),
    { enabled: true, volume: 0.2 },
  );
  assert.deepEqual(buildAudioSettingDetail({ enabled: true, volume: 0.8 }), {
    enabled: true,
    volume: 0.8,
  });
});

test('fake vabes-audio-setting slider sequence applies to same player without resynthesis', () => {
  const player = fakePlayer(0.8);
  const committed = 0.8;
  const applyFromEvent = (detail) => {
    applyLiveSpeechVolume(player, resolveLiveVolumeFromEvent(detail, committed));
  };
  for (const draft of [0.8, 0.2, 0]) {
    applyFromEvent(
      buildAudioSettingDetail({ enabled: true, volume: committed, volumeDraft: draft }),
    );
  }
  assert.equal(player.volume, 0);
  assert.equal(player.paused, true);
});

test('production applyChatLiveVolumeFromDetail mutes without starting new playback', () => {
  const player = fakePlayer(0.8);
  let talkLevel = 1;
  let cancelCount = 0;
  const state = { audio: player, browserUtterance: { volume: 0.8 } };
  const synth = { cancel() { cancelCount += 1; } };
  applyChatLiveVolumeFromDetail(
    state,
    buildAudioSettingDetail({ enabled: true, volume: 0.8, volumeDraft: 0.2 }),
    { committedVolume: 0.8, talk: (l) => { talkLevel = l; }, speechSynthesis: synth },
  );
  assert.equal(player.volume, 0.2);
  assert.equal(cancelCount, 0);
  const zero = applyChatLiveVolumeFromDetail(
    state,
    buildAudioSettingDetail({ enabled: true, volume: 0.8, volumeDraft: 0 }),
    { committedVolume: 0.8, talk: (l) => { talkLevel = l; }, speechSynthesis: synth },
  );
  assert.equal(zero.stopped, true);
  assert.equal(zero.synthesisCancelled, true);
  assert.equal(player.paused, true);
  assert.equal(talkLevel, 0);
  assert.equal(cancelCount, 1);
});

test('production vabes-audio-setting listener applies 0.8→0.2→0 on same player', () => {
  const player = fakePlayer(0.8);
  let talkLevel = 1;
  let cancelCount = 0;
  const state = { audio: player, browserUtterance: { volume: 0.8 } };
  const synth = { cancel() { cancelCount += 1; } };
  const liveApi = {
    applyChatLiveVolumeFromDetail,
    resolveLiveVolumeFromEvent,
    applyLiveSpeechVolume,
    shouldSilenceLiveSpeech,
  };
  const doc = new EventTarget();
  bindVabesAudioSettingListener(doc, state, {
    liveVolumeModule: liveApi,
    getCommittedVolume: () => 0.8,
    talk: (l) => { talkLevel = l; },
    speechSynthesis: synth,
  });
  for (const draft of [0.8, 0.2, 0]) {
    doc.dispatchEvent(
      new CustomEvent('vabes-audio-setting', {
        detail: buildAudioSettingDetail({
          enabled: true,
          volume: 0.8,
          volumeDraft: draft,
        }),
      }),
    );
  }
  assert.equal(player.volume, 0);
  assert.equal(player.paused, true);
  assert.equal(talkLevel, 0);
  assert.equal(cancelCount, 1);
});

test('mutation guard: listener must use draft volume from event detail', () => {
  const player = fakePlayer(0.8);
  const state = { audio: player };
  const brokenApi = {
    applyChatLiveVolumeFromDetail(state, detail) {
      applyLiveSpeechVolume(state.audio, resolveLiveVolumeFromEvent(detail, 0.8));
    },
    resolveLiveVolumeFromEvent,
    applyLiveSpeechVolume,
    shouldSilenceLiveSpeech,
  };
  const doc = new EventTarget();
  bindVabesAudioSettingListener(doc, state, {
    liveVolumeModule: brokenApi,
    getCommittedVolume: () => 0.8,
  });
  doc.dispatchEvent(
    new CustomEvent('vabes-audio-setting', {
      detail: buildAudioSettingDetail({ enabled: true, volume: 0.8, volumeDraft: 0.2 }),
    }),
  );
  assert.equal(player.volume, 0.2);
  const wrong = resolveLiveVolumeFromEvent({ volume: 0.8 }, 0.8);
  assert.notEqual(player.volume, wrong);
});

test('shouldApplyPolledSoundVolume blocks poll while draft or pending save', () => {
  assert.equal(shouldApplyPolledSoundVolume({ volumeDraft: 0.3, pendingSettings: false }), false);
  assert.equal(shouldApplyPolledSoundVolume({ volumeDraft: null, pendingSettings: true }), false);
  assert.equal(shouldApplyPolledSoundVolume({ volumeDraft: null, pendingSettings: false }), true);
});

test('mutation guard: poll must not run while volumeDraft is active', () => {
  const broken = ({ pendingSettings }) => !pendingSettings;
  const ctx = { volumeDraft: 0.5, pendingSettings: false };
  assert.equal(shouldApplyPolledSoundVolume(ctx), false);
  assert.notEqual(broken(ctx), shouldApplyPolledSoundVolume(ctx));
});

test('shouldSilenceLiveSpeech is true only at zero', () => {
  assert.equal(shouldSilenceLiveSpeech(0), true);
  assert.equal(shouldSilenceLiveSpeech(0.01), false);
});

test('deliberate mutation: clamp must not allow volume above 1', () => {
  const broken = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0.8;
  };
  assert.equal(clampUnitVolume(1.4), 1);
  assert.notEqual(broken(1.4), 1);
});
