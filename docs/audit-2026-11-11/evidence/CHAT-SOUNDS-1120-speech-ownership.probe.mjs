import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stagedIntegration, tick } from '../../../app/lib/fixtures/chat-sound-staged-integration.mjs';
import { eventSoundFixture } from '../../../app/lib/fixtures/chat-event-sound-adapter.fixture.mjs';
import { CHAT_SOUND_SNAPSHOT_EVENT } from '../../../app/lib/chat-event-sound-adapter.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const file = resolve(root, '../codex-voice-cpu-playback-1/.tmp/voice-project-nav-recheck-1120/revised/candidate.voice.html');
const bytes = readFileSync(file);
const expected = '0d96819df7a49e95e50510aa2f6d81c6a05d1f1689653bec96e9c8981a0f965e';
assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, 'Current voice/R2 pin changed');
const page = bytes.toString('utf8').replaceAll('\r\n', '\n');
assert.ok(page.includes('function getChatMessageAudio(){'), 'Actual page message factory required');

async function fixture(navV2, initialHash = '#chats:vabes', wire = true) {
  return stagedIntegration({ page, initialHash, navV2,
    publisher: wire, delegateOrdinary: wire, speechBridge: wire,
    createSink: options => eventSoundFixture(options),
    createListener: (_document, _window, sink) => sink.installAgain() });
}

test('current exact voice19ac/UI77db composition still needs the published snapshot wire', async () => {
  assert.equal(page.includes(CHAT_SOUND_SNAPSHOT_EVENT), false);
  const f = await fixture(false, '#chats:vabes', false);
  try { f.status(0); f.status(1); assert.equal(f.sink.starts.length, 0); assert.equal(f.legacy.length, 1); }
  finally { f.close(); }
});

for (const navV2 of [false, true]) {
  test(`navV2=${navV2}: current speech owner stays authoritative, old releases never replay`, async () => {
    const f = await fixture(navV2);
    try {
      f.status(7);
      const spoken = f.speech().speak('Проверка текущего владельца речи.');
      assert.equal(f.speech().playback.state, 'preparing');
      f.status(8); assert.equal(f.sink.starts.length, 0);
      await tick(); assert.equal(f.speech().playback.state, 'playing');
      for (const state of ['idle', 'error']) {
        f.listener.onSpeech({ state, engine: 'replaced-owner' });
        f.advance(31_000); f.status(9);
        assert.equal(f.sink.starts.length, 0);
      }
      f.speech().cancel(); assert.equal((await spoken).status, 'canceled');
      f.status(9); assert.equal(f.sink.starts.length, 0);
      f.listener.onSpeech({ state: 'playing', engine: 'replaced-owner' });
      f.advance(31_000); f.status(10);
      assert.equal(f.sink.starts.length, 1); assert.equal(f.sink.decisions.length, 1);
      f.finishCue(); f.status(10); assert.equal(f.sink.starts.length, 1);
      assert.equal(f.legacy.length, 0);
    } finally { f.close(); }
  });

  test(`navV2=${navV2}: project changes, Back and reload never duplicate subscribers or a release`, async () => {
    let f = await fixture(navV2);
    try {
      f.status(0); f.status(1); f.finishCue();
      await f.navigate('#project:vabes:overview'); f.installAgain(); f.status(1);
      await f.navigate('#project:pulsatoria:overview'); f.installAgain(); f.status(1);
      assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 1);
      assert.equal(f.document.count('vabes-audio-setting'), 1);
      assert.equal(f.document.count('pointerdown'), 1);
      assert.equal(f.windowEvents.count('pagehide'), 1);
      await f.back(); await f.back();
      assert.equal(f.hash, navV2 ? '#chats:vabes' : '#chats'); f.status(1);
      assert.equal(f.sink.starts.length, 1);
      const hash = f.hash; f.close();
      assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 0);
      assert.equal(f.windowEvents.count('pagehide'), 0);
      f = await fixture(navV2, hash); f.status(1); f.status(0); f.advance(31_000); f.status(1);
      assert.equal(f.sink.starts.length, 0);
      f.status(2); assert.equal(f.sink.starts.length, 1); f.finishCue(); f.status(2);
      assert.equal(f.sink.starts.length, 1);
      assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 1);
    } finally { f.close(); }
  });

  test(`navV2=${navV2}: actual navigation cancellation releases only future eligible events`, async () => {
    const f = await fixture(navV2);
    try {
      f.status(0);
      const spoken = f.speech().speak('Озвучка при переходе в другой проект.'); await tick();
      assert.equal(f.activePipelines(), 1); f.status(1); assert.equal(f.sink.starts.length, 0);
      await f.navigate('#project:pulsatoria:overview');
      assert.equal((await spoken).status, 'canceled'); assert.equal(f.activePipelines(), 0);
      f.status(1); assert.equal(f.sink.starts.length, 0);
      f.advance(31_000); f.status(2); assert.equal(f.sink.starts.length, 1);
    } finally { f.close(); }
  });
}
