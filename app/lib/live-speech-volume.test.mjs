import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampUnitVolume,
  resolveLiveVolumeFromEvent,
  applyLiveSpeechVolume,
  shouldSilenceLiveSpeech,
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
