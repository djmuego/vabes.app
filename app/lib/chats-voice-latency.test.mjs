import assert from 'node:assert/strict';
import test from 'node:test';
import { createChatsVoiceLatencyTracker } from './chats-voice-latency.mjs';

test('voice latency tracker posts durations only', async () => {
  let t = 1000;
  const clock = () => { t += 50; return t; };
  let posted = null;
  const tracker = createChatsVoiceLatencyTracker({
    now: clock,
    getToken: () => 'tok',
    getEngine: () => 'cursor',
    fetch: async (_url, init) => {
      posted = JSON.parse(init.body);
      return { ok: true };
    },
  });
  tracker.mark('recognitionFinal');
  tracker.mark('requestAccepted');
  tracker.mark('answerComplete');
  tracker.setServerDurations({ dCliStartMs: 12, dFirstOutputMs: 80, dAnswerMs: 200 });
  tracker.mark('playing');
  await tracker.finish('ok', { ttsChunks: 1 });
  assert.ok(posted);
  assert.equal(posted.dCliStartMs, 12);
  assert.equal(posted.dAnswerMs, 50);
  assert.equal(posted.dFirstOutputMs, undefined);
  assert.equal(posted.engine, 'cursor');
  assert.equal(typeof posted.dRecognitionMs, 'number');
  assert.equal(posted.transcript, undefined);
  assert.equal(posted.prompt, undefined);
});

test('recognitionFinal starts a fresh turn so a dead turn cannot poison the next', async () => {
  let t = 1000;
  const clock = () => t;
  const posts = [];
  const tracker = createChatsVoiceLatencyTracker({
    now: clock,
    getToken: () => 'tok',
    getEngine: () => 'cursor',
    fetch: async (_url, init) => {
      posts.push(JSON.parse(init.body));
      return { ok: true };
    },
  });
  tracker.mark('recognitionFinal');
  t = 1100;
  tracker.mark('requestAccepted');
  t = 900000;
  tracker.mark('recognitionFinal');
  t = 900050;
  tracker.mark('requestAccepted');
  tracker.mark('playing');
  await tracker.finish('ok', { ttsChunks: 1 });
  assert.equal(posts.length, 1);
  assert.ok(posts[0].dRecognitionMs <= 100);
  assert.ok(posts[0].dRecognitionMs < 600000);
});

test('unfinished turn can finish fail without playing', async () => {
  let posted = null;
  const tracker = createChatsVoiceLatencyTracker({
    now: () => 100,
    getToken: () => 'tok',
    fetch: async (_url, init) => {
      posted = JSON.parse(init.body);
      return { ok: true };
    },
  });
  tracker.mark('recognitionFinal');
  tracker.mark('requestAccepted');
  await tracker.finish('fail');
  assert.equal(posted.outcome, 'fail');
  assert.equal(tracker.turnId, null);
});