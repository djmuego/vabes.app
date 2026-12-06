import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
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

function makeTracker(extra = {}) {
  const posts = [];
  const tracker = createChatsVoiceLatencyTracker({
    now: () => 100,
    getToken: () => 'tok',
    getEngine: () => 'cursor',
    fetch: async (_url, init) => { posts.push(JSON.parse(init.body)); return { ok: true }; },
    ...extra,
  });
  return { tracker, posts };
}

// Same guard as the onPlayback handler in app/index.html (pinned below by a source check).
function onPlaying(lat, event) {
  if (lat && event.state === 'playing' && lat.turnId) {
    lat.mark('audioReady'); lat.mark('playing');
    lat.finish('ok', { ttsChunks: event.chunks || 1 }).catch(() => {});
  }
}

test('two playing events of one reply post exactly one turn', async () => {
  const { tracker, posts } = makeTracker();
  tracker.mark('recognitionFinal');
  tracker.mark('ttsRequest');
  onPlaying(tracker, { state: 'playing', chunks: 2 });
  onPlaying(tracker, { state: 'playing', chunks: 2 });
  await new Promise((r) => setImmediate(r));
  assert.equal(posts.length, 1);
  assert.equal(tracker.turnId, null);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes("event?.state==='playing'&&lat.turnId"));
});

test('idle finish during a pending playing finish does not repeat the turnId', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const posts = [];
  const tracker = createChatsVoiceLatencyTracker({
    now: () => 100,
    getToken: () => 'tok',
    fetch: async (_url, init) => { posts.push(JSON.parse(init.body)); await gate; return { ok: true }; },
  });
  tracker.mark('recognitionFinal');
  const first = tracker.finish('ok');
  const second = tracker.finish('ok');
  release();
  await Promise.all([first, second]);
  assert.equal(posts.length, 1);
});

test('unknown engine name is sent as auto', async () => {
  const { tracker, posts } = makeTracker({ getEngine: () => 'gemini' });
  tracker.mark('recognitionFinal');
  await tracker.finish('ok');
  assert.equal(posts[0].engine, 'auto');
});

test('a new recognitionFinal drops every mark of an unfinished turn', async () => {
  let t = 1000;
  const { tracker, posts } = makeTracker({ now: () => t });
  tracker.mark('recognitionFinal');
  t = 1100; tracker.mark('answerComplete');
  t = 900000; tracker.mark('recognitionFinal');
  t = 900010; tracker.mark('playing');
  await tracker.finish('ok');
  assert.equal(posts[0].dAnswerMs, undefined);
});