import test from 'node:test';
import assert from 'node:assert/strict';
import { audioSink, submitFixture, notificationFixture, tick } from './fixtures/chat-sound-hook-proof.mjs';
import { createOrdinaryReleaseSoundSource } from './chat-release-sound-source.mjs';

async function accept(fixture, text = 'Same text') {
  const index = fixture.pending.length;
  const sent = fixture.send(text);
  await tick();
  fixture.pending[index].resolve({ ok: true, reply: 'Accepted response' });
  await sent;
}

test('route change and remounted sender cannot replay one persisted acknowledgement', async () => {
  const sink = await audioSink();
  try {
    const original = submitFixture(sink, { stableId: true, chatId: 'original-chat' });
    const sent = original.send('Pending'); await tick();
    assert.equal(original.pending[0].body.architectProvider, 'codex');
    original.switchChannel('cursor'); original.switchDialog('other-chat');
    original.pending[0].resolve({ ok: true, reply: 'Background response' }); await sent;
    assert.equal(sink.starts.length, 1); sink.finish();
    const remounted = submitFixture(sink, { stableId: true, chatId: 'original-chat', channel: 'cursor' });
    await accept(remounted);
    assert.equal(sink.starts.length, 1);
    await accept(submitFixture(sink, { stableId: true, chatId: 'other-chat' }));
    assert.equal(sink.starts.length, 2);
  } finally { sink.dispose(); }
});

test('same text in a new saved message remains a separate confirmed action', async () => {
  const sink = await audioSink(), sender = submitFixture(sink);
  try {
    await accept(sender); assert.equal(sink.starts.length, 1); sink.finish();
    await accept(sender); assert.equal(sink.starts.length, 2);
  } finally { sink.dispose(); }
});

test('muted, zero-volume and hidden background replies cannot replay on route return', async () => {
  for (const mode of ['mute', 'zero', 'hidden']) {
    const sink = await audioSink(), sender = submitFixture(sink, { stableId: true });
    try {
      const sent = sender.send('Pending'); await tick(); sender.switchDialog();
      if (mode === 'mute') sink.settings.enabled = false;
      if (mode === 'zero') sink.settings.volume = 0;
      if (mode === 'hidden') sink.setHidden(true);
      sender.pending[0].resolve({ ok: true, reply: 'Background response' }); await sent;
      assert.equal(sink.starts.length, 0, mode);
      sink.settings.enabled = true; sink.settings.volume = 0.5; sink.setHidden(false);
      await accept(submitFixture(sink, { stableId: true }));
      assert.equal(sink.starts.length, 0, mode);
    } finally { sink.dispose(); }
  }
});

test('failed background response stays silent and a later accepted retry may cue once', async () => {
  const sink = await audioSink(), failed = submitFixture(sink, { stableId: true });
  try {
    const sent = failed.send('Pending'); await tick(); failed.switchDialog();
    failed.pending[0].reject(new Error('transport timeout')); await sent;
    assert.equal(sink.starts.length, 0);
    await accept(submitFixture(sink, { stableId: true }));
    assert.equal(sink.starts.length, 1); sink.finish();
    await accept(submitFixture(sink, { stableId: true }));
    assert.equal(sink.starts.length, 1);
  } finally { sink.dispose(); }
});

test('page-scoped notification IDs survive rerender, offline reconnect and counter replay', async () => {
  const sink = await audioSink(), original = notificationFixture(sink);
  try {
    original.update(0); original.update(1); assert.equal(sink.starts.length, 1); sink.finish();
    original.setSection('home'); original.advance(31_000); original.update(1);
    original.setSection('chats'); original.update(1); assert.equal(sink.starts.length, 1);
    original.offline(); original.update(1); original.update(1);
    assert.equal(sink.starts.length, 1);
    const remounted = notificationFixture(sink);
    remounted.update(0); remounted.update(1);
    assert.equal(remounted.confirmations[0].result.reason, 'duplicate');
    assert.equal(sink.starts.length, 1);
    original.update(0); original.advance(31_000); original.update(1);
    assert.equal(original.confirmations.at(-1).result.reason, 'duplicate');
    assert.equal(sink.starts.length, 1);
  } finally { sink.dispose(); }
});

test('hidden and muted notifications stay consumed after visibility and sound return', async () => {
  for (const mode of ['mute', 'hidden']) {
    const sink = await audioSink(), original = notificationFixture(sink);
    try {
      original.update(0);
      if (mode === 'mute') sink.settings.enabled = false;
      else sink.setHidden(true);
      original.update(1); assert.equal(sink.starts.length, 0);
      sink.settings.enabled = true; sink.setHidden(false);
      const replay = notificationFixture(sink);
      replay.update(0); replay.update(1);
      assert.equal(replay.confirmations[0].result.reason, 'duplicate');
      assert.equal(sink.starts.length, 0);
    } finally { sink.dispose(); }
  }
});

test('native-owned ordinary release is not played by the browser on owner handover', async () => {
  const sink = await audioSink(), source = notificationFixture(sink);
  try {
    source.update(0); source.setNative(true); source.update(1);
    assert.equal(sink.starts.length, 0); assert.equal(source.confirmations.length, 0);
    source.setNative(false); source.update(1);
    assert.equal(sink.starts.length, 0);
    source.advance(31_000); source.update(2);
    assert.equal(sink.starts.length, 1);
  } finally { sink.dispose(); }
});

test('source limitation is reproducible when a silent baseline counter rewinds then recovers', async () => {
  const sink = await audioSink(), source = notificationFixture(sink);
  try {
    source.update(5); assert.equal(sink.starts.length, 0);
    source.update(4); source.advance(31_000); source.update(5);
    // This records a source false-positive, not a passed production guarantee.
    assert.equal(source.confirmations.length, 1);
    assert.equal(sink.starts.length, 1);
  } finally { sink.dispose(); }
});

test('source guard prevents stale-baseline recovery and duplicate policy consumption', async () => {
  const sink = await audioSink(), releaseSource = createOrdinaryReleaseSoundSource();
  const source = notificationFixture(sink, { releaseSource });
  try {
    source.update(5); source.update(4); source.advance(31_000); source.update(5);
    assert.equal(source.confirmations[0].result.reason, 'seen-count');
    assert.equal(sink.starts.length, 0);
    source.update(6); assert.equal(sink.starts.length, 1); sink.finish();
    const remounted = notificationFixture(sink, { releaseSource });
    remounted.advance(70_000); remounted.update(0); remounted.update(6);
    assert.equal(remounted.confirmations[0].result.reason, 'seen-count');
    remounted.update(7); assert.equal(sink.starts.length, 2);
  } finally { sink.dispose(); }
});

test('source observer consumes hidden, muted, home and native-owned snapshots before owner handover', async () => {
  for (const mode of ['hidden', 'mute', 'native', 'home']) {
    const sink = await audioSink(), releaseSource = createOrdinaryReleaseSoundSource();
    const first = notificationFixture(sink, { releaseSource });
    try {
      first.update(0);
      if (mode === 'hidden') sink.setHidden(true);
      if (mode === 'mute') sink.settings.enabled = false;
      if (mode === 'native') first.setNative(true);
      if (mode === 'home') first.setSection('home');
      first.update(1); assert.equal(sink.starts.length, 0);
      sink.setHidden(false); sink.settings.enabled = true;
      const next = notificationFixture(sink, { releaseSource });
      next.advance(31_000); next.update(0); next.update(1);
      assert.equal(sink.starts.length, 0, mode);
      assert.equal(next.confirmations[0].result.reason, 'seen-count');
      next.update(2); assert.equal(sink.starts.length, 1, mode);
    } finally { sink.dispose(); }
  }
});

test('source guard validates snapshots, rejects old packets and handles the next day baseline', () => {
  const source = createOrdinaryReleaseSoundSource();
  const noon = new Date(2026, 10, 20, 12).getTime();
  const snapshot = (now, count) => ({ now, summary: { releasesToday: count } });
  for (const value of [null, {}, snapshot(NaN, 1), snapshot(8.64e15 + 1, 1), snapshot(noon, -1), snapshot(noon, 1.5)]) {
    assert.equal(source.observe(value).reason, 'invalid-snapshot');
  }
  assert.equal(source.observe(snapshot(noon, 3)).reason, 'baseline');
  assert.equal(source.observe(snapshot(noon - 1, 4)).reason, 'stale-snapshot');
  assert.equal(source.observe(snapshot(noon, 4)).isNew, true);
  assert.equal(source.observe(snapshot(noon + 1, 2)).reason, 'seen-count');
  assert.equal(source.observe(snapshot(noon + 2, 4)).reason, 'seen-count');
  const tomorrow = new Date(2026, 10, 21, 12).getTime();
  assert.equal(source.observe(snapshot(tomorrow, 0)).reason, 'baseline');
  assert.equal(source.observe(snapshot(tomorrow + 1, 1)).isNew, true);
  assert.equal(source.observe(snapshot(noon + 3, 5)).reason, 'stale-snapshot');
});
