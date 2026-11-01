import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyChatLiveVolumeFromDetail,
  applyLiveSpeechVolume,
  buildAudioSettingDetail,
  resolveLiveVolumeFromEvent,
  shouldSilenceLiveSpeech,
  bindVabesAudioSettingListener,
} from './live-speech-volume.mjs';
import {
  assertOwlChatLiveVolumeSource,
  wireOwlChatLiveVolumeListener,
} from './live-speech-volume-owl-chat-bind.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const owlChatPath = path.join(root, 'app/owl-chat.js');

function fakePlayer(startVolume = 0.5) {
  return {
    volume: startVolume,
    paused: false,
    pause() {
      this.paused = true;
    },
  };
}

test('owl-chat source matches canonical live-volume bind contract', () => {
  const src = fs.readFileSync(owlChatPath, 'utf8');
  assert.doesNotThrow(() => assertOwlChatLiveVolumeSource(src));
  assert.match(src, /wireLiveVolumeListener\(\)/);
});

test('wireOwlChatLiveVolumeListener is the production path for 0.8→0.2→0 on one player', () => {
  const player = fakePlayer(0.8);
  let talkLevel = 1;
  let cancelCount = 0;
  const state = { audio: player, browserUtterance: { volume: 0.8 } };
  const synth = {
    cancel() {
      cancelCount += 1;
    },
  };
  const liveApi = {
    applyChatLiveVolumeFromDetail,
    resolveLiveVolumeFromEvent,
    applyLiveSpeechVolume,
    shouldSilenceLiveSpeech,
    bindVabesAudioSettingListener,
    applyLiveVolumeFromEvent: () => {},
  };
  const doc = new EventTarget();
  wireOwlChatLiveVolumeListener(doc, state, {
    liveVolumeModule: liveApi,
    getCommittedVolume: () => 0.8,
    talk: (l) => {
      talkLevel = l;
    },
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

test('mutation guard: owl-chat must not reintroduce inline applyLiveVolumeFromDetail', () => {
  const src = fs.readFileSync(owlChatPath, 'utf8');
  const broken = `${src}\nfunction applyLiveVolumeFromDetail(detail){}\n`;
  assert.throws(() => assertOwlChatLiveVolumeSource(broken));
});
