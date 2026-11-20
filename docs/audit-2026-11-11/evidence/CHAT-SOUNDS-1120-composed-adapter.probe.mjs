import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { stagedIntegration, tick } from '../../../app/lib/fixtures/chat-sound-staged-integration.mjs';
import { eventSoundFixture } from '../../../app/lib/fixtures/chat-event-sound-adapter.fixture.mjs';
import { CHAT_SOUND_SNAPSHOT_EVENT } from '../../../app/lib/chat-event-sound-adapter.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const pins = [
  { name: 'published project/report/concurrency composition e071de76',
    path: '../codex-project-interior-1119/.tmp/project-composition-1120/verified/index.html',
    sha256: '355f362adba4a8767f25862e3ffe317467431ab617603290eb9a2ca7abfa97f5' },
  { name: 'published voice-on-composition 3ccb668',
    path: '../codex-voice-cpu-playback-1/.tmp/voice-project-nav-1120/composed.voice.html',
    sha256: '86b490b37196936a10d9255e225bd9991599c7e8b471e2d16152cfef3d8c6a30' },
  { name: 'active R2 owner handoff pin (not a READY verdict)',
    path: '../codex-project-interior-1119/.tmp/project-composition-1120/revised/verified/index.html',
    sha256: 'e638982e9276e4bdf2783486afdf514e7736b5fe2f85b92435d745d0b706a352' },
];

async function fixture(page, wire = true) {
  return stagedIntegration({ page, publisher: wire, delegateOrdinary: wire, speechBridge: wire,
    createSink: options => eventSoundFixture(options),
    createListener: (_document, _window, sink) => sink.installAgain(),
  });
}

for (const pin of pins) {
  const bytes = readFileSync(resolve(root, pin.path));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), pin.sha256, pin.name);
  const page = bytes.toString('utf8').replaceAll('\r\n', '\n');

  test(`${pin.name}: published sources still lack the required sound publisher`, async () => {
    assert.equal(page.includes(CHAT_SOUND_SNAPSHOT_EVENT), false);
    const f = await fixture(page, false);
    try { f.status(0); f.status(1); assert.equal(f.sink.starts.length, 0); assert.equal(f.legacy.length, 1); }
    finally { f.close(); }
  });

  test(`${pin.name}: owned adapter mounts once and stale/reload baseline stays silent`, async () => {
    let f = await fixture(page);
    try {
      assert.equal(f.installAgain(), f.listener);
      assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 1);
      f.status(5); f.status(4); f.advance(31_000); f.status(5);
      assert.equal(f.sink.starts.length, 0);
      f.status(6); assert.equal(f.sink.starts.length, 1); f.finishCue();
      await f.navigate('#project:vabes:overview'); f.status(6); await f.back();
      assert.equal(f.hash, '#chats:vabes'); assert.equal(f.sink.starts.length, 1);
      const hash = f.hash; f.close(); assert.equal(f.document.count(CHAT_SOUND_SNAPSHOT_EVENT), 0);
      f = await stagedIntegration({ page, publisher: true, delegateOrdinary: true, speechBridge: true,
        initialHash: hash, createSink: options => eventSoundFixture(options),
        createListener: (_document, _window, sink) => sink.installAgain() });
      f.status(6); assert.equal(f.sink.starts.length, 0);
      f.status(7); assert.equal(f.sink.starts.length, 1); assert.equal(f.legacy.length, 0);
    } finally { f.close(); }
  });

  test(`${pin.name}: actual speech preparation/playing suppresses new cues without replay`, async () => {
    const f = await fixture(page);
    try {
      f.status(0); f.status(1);
      const spoken = f.speech().speak('Текст из синтетического стенда.');
      assert.equal(f.speech().playback.state, 'preparing'); assert.equal(f.sink.starts[0].stopped, true);
      f.advance(31_000); f.status(2); await tick();
      assert.equal(f.speech().playback.state, 'playing'); assert.equal(f.activePipelines(), 1);
      f.advance(31_000); f.status(3); assert.equal(f.sink.starts.length, 1);
      await f.navigate('#project:vabes:overview'); assert.equal((await spoken).status, 'canceled');
      await f.back(); f.status(3); assert.equal(f.sink.starts.length, 1);
      f.advance(31_000); f.status(4); assert.equal(f.sink.starts.length, 2);
      assert.equal(f.legacy.length, 0);
    } finally { f.close(); }
  });

  test(`${pin.name}: master mute consumes new releases before re-enable`, async () => {
    const f = await fixture(page);
    try {
      f.status(0); f.master(false); f.status(1);
      f.master(true); f.status(1); assert.equal(f.sink.starts.length, 0);
      f.advance(31_000); f.status(2); assert.equal(f.sink.starts.length, 1);
      f.master(false); assert.equal(f.sink.starts[0].stopped, true);
    } finally { f.close(); }
  });
}
