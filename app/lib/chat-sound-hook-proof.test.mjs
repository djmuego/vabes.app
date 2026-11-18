import test from 'node:test';
import assert from 'node:assert/strict';
import { originals, proposedSources, nativeHook, sendHook, audioSink, voiceFixture, localFixture,
  submitFixture, notificationFixture, tick } from './fixtures/chat-sound-hook-proof.mjs';

test('unmodified actual entry points have no cue wiring', async () => {
  const sink = await audioSink();
  const voice = await voiceFixture(sink, { source: originals['app/lib/chats-voice-controller.mjs'], html: originals['app/index.html'] });
  voice.controller.start(); voice.recognitions[0].ready();
  assert.equal(sink.starts.length, 0);
  voice.controller.dispose();
  const submit = submitFixture(sink, { html: originals['app/index.html'] });
  const sent = submit.send('Question'); await tick();
  submit.pending[0].resolve({ ok: true, reply: 'Answer' }); await sent;
  assert.equal(sink.starts.length, 0);
  const notification = notificationFixture(sink, { wired: false });
  notification.update(0); notification.update(1);
  assert.equal(notification.legacy.length, 1);
  assert.equal(sink.starts.length, 0);
  sink.dispose();
});

test('actual native onstart drives one cue; optimistic listening and rearm remain silent', async () => {
  const sink = await audioSink();
  const f = await voiceFixture(sink);
  try {
    f.controller.start({ continueAfterTranscript: true });
    assert.equal(f.controller.state, 'listening');
    assert.equal(sink.starts.length, 0);
    f.recognitions[0].ready(); f.recognitions[0].ready();
    assert.equal(sink.starts.length, 1);
    assert.equal(sink.starts[0].buffer, 'mic-ready-soft.wav');
    sink.finish();
    f.recognitions[0].final('Continue'); await tick(); f.timers.shift()();
    f.recognitions[1].ready();
    assert.equal(sink.starts.length, 1);
  } finally { f.controller.dispose(); sink.dispose(); }
});

test('permission denial, stale readiness and muted recording produce no cue', async () => {
  const sink = await audioSink();
  const f = await voiceFixture(sink);
  try {
    f.controller.start();
    const stale = f.recognitions[0].onstart;
    f.recognitions[0].onerror({ error: 'not-allowed' }); stale();
    assert.equal(sink.starts.length, 0);
    f.controller.start(); const cancelled = f.recognitions[1].onstart;
    f.controller.stop(); cancelled();
    assert.equal(sink.starts.length, 0);
    sink.settings.enabled = false;
    f.controller.start(); f.recognitions[2].ready();
    sink.settings.enabled = true; f.recognitions[2].ready();
    assert.equal(sink.starts.length, 0);
    f.controller.stop(); f.controller.start(); f.recognitions[3].ready();
    assert.equal(sink.starts.length, 1);
  } finally { f.controller.dispose(); sink.dispose(); }
});

test('actual page mount gives each controller a distinct recording namespace', async () => {
  const sink = await audioSink();
  const first = await voiceFixture(sink);
  first.controller.start(); first.recognitions[0].ready();
  assert.equal(sink.starts.length, 1); first.controller.dispose(); sink.finish();
  const second = await voiceFixture(sink);
  try {
    second.controller.start(); second.recognitions[0].ready();
    assert.equal(sink.starts.length, 2);
  } finally { second.controller.dispose(); sink.dispose(); }
});

test('actual local capture waits for media, running graph and accepted STT session', async () => {
  const sink = await audioSink(), f = await localFixture(sink);
  try {
    f.controller.start(); assert.equal(sink.starts.length, 0);
    f.releaseMedia(); await tick();
    assert.equal(f.graphs[0].state, 'running');
    assert.equal(f.calls[0].op, 'start'); assert.equal(sink.starts.length, 0);
    f.acceptStart(); await tick();
    assert.equal(sink.starts.length, 1);
    assert.equal(sink.starts[0].buffer, 'mic-ready-soft.wav');
  } finally { f.controller.dispose(); sink.dispose(); }
});

test('denied local media, rejected STT, suspended graph and cancellation stay silent', async () => {
  for (const options of [{ mediaError: 'permission-denied' }, { ackError: 'start-denied' }, { suspended: true }, { cancel: true }]) {
    const sink = await audioSink(), f = await localFixture(sink, options);
    try {
      f.controller.start(); f.releaseMedia(); await tick();
      if (options.cancel) f.controller.stop();
      f.acceptStart(); await tick();
      assert.equal(sink.starts.length, 0, JSON.stringify(options));
    } finally { f.controller.dispose(); sink.dispose(); }
  }
});

test('actual local fallback forwards native start, never the optimistic fallback launch', async () => {
  const sink = await audioSink(), f = await localFixture(sink, { fallback: true, ackError: 'local-stt-unconfigured' });
  try {
    f.controller.start(); f.releaseMedia(); await tick();
    assert.equal(f.natives.length, 1); assert.equal(sink.starts.length, 0);
    f.natives[0].onstart();
    assert.equal(sink.starts.length, 1);
    const stale = f.natives[0].onstart;
    f.controller.stop(); stale(); assert.equal(sink.starts.length, 1);
  } finally { f.controller.dispose(); sink.dispose(); }
});

test('stop before media permission resolves discards the late media result', async () => {
  const sink = await audioSink(), f = await localFixture(sink);
  try {
    f.controller.start(); f.controller.stop();
    f.releaseMedia(); await tick();
    assert.equal(f.calls.length, 0); assert.equal(f.tracks[0].stopped, true);
    assert.equal(sink.starts.length, 0);
  } finally { f.controller.dispose(); sink.dispose(); }
});

test('actual submit waits for authoritative success and deduplicates the stable message ID', async () => {
  const sink = await audioSink(), f = submitFixture(sink, { stableId: true });
  try {
    let sent = f.send('Question'); await tick();
    assert.equal(f.rows[0].role, 'user'); assert.equal(sink.starts.length, 0);
    assert.equal(await f.send('Busy duplicate'), false);
    f.pending[0].resolve({ ok: true, reply: 'Answer' }); await sent;
    assert.equal(sink.starts.length, 1); assert.equal(sink.starts[0].buffer, 'message-sent-soft.wav');
    sink.finish(); sent = f.send('Retry with same persisted ID'); await tick();
    f.pending[1].resolve({ ok: true, reply: 'Answer' }); await sent;
    assert.equal(sink.starts.length, 1);
  } finally { sink.dispose(); }
});

test('rejected, false, ambiguous and local-only submits never play success', async () => {
  for (const response of [{ ok: false, message: 'Rejected' }, { reply: 'Ambiguous' }, null, 'reject']) {
    const sink = await audioSink(), f = submitFixture(sink);
    const sent = f.send('Question'); await tick();
    if (response === 'reject') f.pending[0].reject(new Error('timeout'));
    else f.pending[0].resolve(response);
    assert.equal(await sent, true);
    assert.equal(sink.starts.length, 0);
    sink.dispose();
  }
  const sink = await audioSink(), f = submitFixture(sink);
  await f.send('/memory goal: local checkpoint');
  assert.equal(f.pending.length, 0); assert.equal(sink.starts.length, 0); sink.dispose();
});

test('accepted response after dialog switch still confirms its original message once', async () => {
  const sink = await audioSink(), f = submitFixture(sink);
  const sent = f.send('Question'); await tick(); f.switchDialog();
  f.pending[0].resolve({ ok: true, reply: 'Answer' }); await sent;
  assert.equal(sink.starts.length, 1); sink.dispose();
});

test('muted accepted send is consumed and cannot replay when audio is re-enabled', async () => {
  const sink = await audioSink(), f = submitFixture(sink, { stableId: true });
  sink.settings.enabled = false;
  let sent = f.send('Question'); await tick(); f.pending[0].resolve({ ok: true, reply: 'Answer' }); await sent;
  sink.settings.enabled = true;
  sent = f.send('Retry'); await tick(); f.pending[1].resolve({ ok: true, reply: 'Answer' }); await sent;
  assert.equal(sink.starts.length, 0); sink.dispose();
});

test('actual notification classification and first-seen update drive only new ordinary releases', async () => {
  const sink = await audioSink(), f = notificationFixture(sink);
  f.update(10); assert.equal(f.confirmations.length, 0);
  f.update(11); assert.equal(sink.starts.length, 1); sink.finish();
  f.update(11); f.update(11);
  assert.equal(f.confirmations.length, 1); assert.equal(sink.starts.length, 1); assert.equal(f.legacy.length, 0);
  f.update(12); assert.equal(f.confirmations.at(-1).decision.play, null);
  assert.equal(sink.starts.length, 1);
  f.advance(31_000); f.update(13); assert.equal(sink.starts.length, 2); sink.finish();
  f.update(13, { attention: [{ level: 'gray', text: 'Passive status' }] });
  assert.equal(sink.starts.length, 2);
  f.update(13, { attention: [{ level: 'red', text: 'Unexpected process crash' }] });
  assert.equal(f.important.length, 1); assert.equal(sink.starts.length, 2);
  sink.dispose();
});

test('muted first-seen notification and suppressed policy are silent across repeated polls', async () => {
  const sink = await audioSink(), f = notificationFixture(sink);
  f.update(0); sink.settings.enabled = false; f.update(1);
  sink.settings.enabled = true; f.update(1);
  assert.equal(sink.starts.length, 0); assert.equal(f.confirmations.length, 1);
  const suppressed = notificationFixture(sink, { mutedPolicy: true });
  suppressed.update(0); suppressed.update(1);
  assert.equal(suppressed.confirmations[0].decision.play, null); assert.equal(sink.starts.length, 0);
  sink.dispose();
});

test('wiring probes catch early microphone, optimistic send and repeated-poll mutations', async () => {
  const sink = await audioSink();
  const earlyMic = proposedSources()['app/lib/chats-voice-controller.mjs'].replace('      rec.start();', '      rec.start(); rec.onstart?.();');
  assert.ok(earlyMic.includes(nativeHook));
  const voice = await voiceFixture(sink, { source: earlyMic });
  try {
    assert.throws(() => { voice.controller.start(); assert.equal(sink.starts.length, 0); }, assert.AssertionError);
  } finally { voice.controller.dispose(); sink.dispose(); }
  const sendSink = await audioSink();
  const html = proposedSources()['app/index.html'].replace(sendHook, '').replace('  const messageId=savedMessages.at(-1)?.id;\n',
    '  const messageId=savedMessages.at(-1)?.id;\n' + sendHook.replace('r?.ok===true&&', ''));
  const submit = submitFixture(sendSink, { html });
  const sent = submit.send('Question'); await tick();
  assert.throws(() => assert.equal(sendSink.starts.length, 0), assert.AssertionError);
  submit.pending[0].resolve({ ok: false }); await sent; sendSink.dispose();
  const notificationSink = await audioSink(), notification = notificationFixture(notificationSink, { repeatPollMutation: true });
  notification.update(0); notification.update(1); notification.update(1);
  assert.throws(() => assert.equal(notification.confirmations.length, 1), assert.AssertionError);
  notificationSink.dispose();
});
