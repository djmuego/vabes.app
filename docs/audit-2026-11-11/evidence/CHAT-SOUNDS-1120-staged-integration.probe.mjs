import test from 'node:test';
import assert from 'node:assert/strict';
import { stagedIntegration, stagedPage, SNAPSHOT_EVENT, prepareMessageControlPage, tick } from '../../../app/lib/fixtures/chat-sound-staged-integration.mjs';

const wired = { publisher: true, delegateOrdinary: true, speechBridge: true };

test('pinned staged page fails the proposed listener source contract without a publisher', async () => {
  assert.equal(stagedPage.includes(SNAPSHOT_EVENT), false);
  assert.equal(stagedPage.includes('VabesChatSounds'), false);
  const f = await stagedIntegration();
  try {
    f.status(5); f.status(6);
    assert.equal(f.listener.snapshotCalls, 0);
    assert.equal(f.sink.starts.length, 0);
    assert.equal(f.legacy.length, 1);
    assert.throws(() => assert.equal(f.listener.snapshotCalls, 2), assert.AssertionError);
  } finally { f.close(); }
});

test('publishing snapshots while retaining the old ordinary sound proves double playback', async () => {
  const f = await stagedIntegration({ publisher: true });
  try {
    f.status(0); f.status(1);
    assert.equal(f.sink.starts.length, 1); assert.equal(f.legacy.length, 1);
    assert.throws(() => assert.equal(f.sink.starts.length + f.legacy.length, 1), assert.AssertionError);
  } finally { f.close(); }
});

test('proposed exact listener consumes old counters and plays one new release through staged notify', async () => {
  const f = await stagedIntegration(wired);
  try {
    f.status(5); f.status(4); f.advance(31_000); f.status(5);
    assert.equal(f.sink.starts.length, 0);
    f.status(6); assert.equal(f.sink.starts.length, 1); f.finishCue();
    f.status(6); assert.equal(f.sink.starts.length, 1);
    assert.equal(f.legacy.length, 0);
    assert.equal(f.listener.policyCalls, 1);
  } finally { f.close(); }
});

test('staged project navigation, Back and refresh keep a single listener and silent baseline', async () => {
  let f = await stagedIntegration(wired);
  try {
    assert.equal(f.installAgain(), f.listener);
    assert.equal(f.document.count(SNAPSHOT_EVENT), 1);
    assert.equal(f.document.count('pagehide'), 0);
    assert.equal(f.windowEvents.count('pagehide'), 1);
    f.status(0); f.status(1); f.finishCue();
    await f.navigate('#project:vabes:overview');
    assert.match(f.hash, /^#project:vabes:overview$/); assert.ok(f.stops >= 1);
    f.status(1); f.installAgain(); await f.back();
    assert.equal(f.hash, '#chats:vabes'); assert.equal(f.document.count(SNAPSHOT_EVENT), 1);
    assert.equal(f.sink.starts.length, 1);
    const hash = f.hash; f.close(); assert.equal(f.document.count(SNAPSHOT_EVENT), 0);
    assert.equal(f.windowEvents.count('pagehide'), 0);
    f = await stagedIntegration({ ...wired, initialHash: hash });
    f.status(1); assert.equal(f.sink.starts.length, 0);
    f.status(2); assert.equal(f.sink.starts.length, 1);
  } finally { f.close(); }
});

test('existing master setting event mutes the listener without later replay', async () => {
  const f = await stagedIntegration(wired);
  try {
    f.status(0); f.master(false); f.status(1);
    assert.equal(f.sink.starts.length, 0);
    f.master(true); f.status(1); assert.equal(f.sink.starts.length, 0);
    f.advance(31_000); f.status(2); assert.equal(f.sink.starts.length, 1);
    f.master(false); assert.equal(f.sink.starts[0].stopped, true);
  } finally { f.close(); }
});

test('unbridged real local speech factory can overlap the cue sink', async () => {
  const f = await stagedIntegration({ publisher: true, delegateOrdinary: true });
  try {
    f.status(0); f.status(1);
    const spoken = f.speech().speak('Синтетический текст.');
    assert.equal(f.speech().playback.state, 'preparing');
    f.advance(31_000); f.status(2); assert.equal(f.sink.starts.length, 1);
    await tick();
    assert.equal(f.speech().playback.state, 'playing');
    assert.equal(f.activePipelines(), 2);
    f.speech().cancel(); await spoken;
  } finally { f.close(); }
});

test('actual local speech callback stops a cue, consumes new events and releases future audio on cancel', async () => {
  const f = await stagedIntegration(wired);
  try {
    f.status(0); f.status(1);
    const spoken = f.speech().speak('Синтетический текст.');
    assert.equal(f.speech().playback.state, 'preparing');
    assert.equal(f.sink.starts[0].stopped, true);
    f.advance(31_000); f.status(2); assert.equal(f.sink.starts.length, 1);
    await tick();
    assert.equal(f.speech().playback.state, 'playing');
    assert.equal(f.sink.starts[0].stopped, true); assert.equal(f.activePipelines(), 1);
    f.advance(31_000); f.status(3); assert.equal(f.sink.starts.length, 1);
    await f.navigate('#project:vabes:overview');
    assert.equal((await spoken).status, 'canceled'); assert.equal(f.speech().playback.state, 'idle');
    assert.equal(f.activePipelines(), 0);
    await f.back(); f.status(3); assert.equal(f.sink.starts.length, 1);
    f.advance(31_000); f.status(4); assert.equal(f.sink.starts.length, 2);
    assert.deepEqual(f.speechCalls.map(() => '/api/tts'), ['/api/tts']);
  } finally { f.close(); }
});

test('local speech error releases future cues without replaying a suppressed snapshot', async () => {
  const f = await stagedIntegration(wired);
  try {
    f.status(0); f.failNextSpeech();
    const spoken = f.speech().speak('Синтетический текст.');
    f.status(1); assert.equal(f.sink.starts.length, 0);
    await assert.rejects(spoken, { code: 'local-unavailable' });
    assert.equal(f.speech().playback.state, 'error');
    f.status(1); assert.equal(f.sink.starts.length, 0);
    f.advance(31_000); f.status(2); assert.equal(f.sink.starts.length, 1);
  } finally { f.close(); }
});

test('native ownership consumes a source event without browser replay after handover', async () => {
  const f = await stagedIntegration(wired);
  try {
    f.status(0); f.setNative(true); f.status(1);
    assert.equal(f.sink.starts.length, 0);
    f.setNative(false); f.status(1); assert.equal(f.sink.starts.length, 0);
    f.advance(31_000); f.status(2); assert.equal(f.sink.starts.length, 1);
    assert.equal(f.legacy.length, 0);
  } finally { f.close(); }
});

test('pinned e5cd789 speech control transform refuses the staged navigation signature', () => {
  assert.throws(() => prepareMessageControlPage(stagedPage), /Missing or duplicate message control anchor/);
});
