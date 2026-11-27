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
  tracker.mark('playing');
  await tracker.finish('ok', { ttsChunks: 1 });
  assert.ok(posted);
  assert.equal(posted.engine, 'cursor');
  assert.equal(typeof posted.dRecognitionMs, 'number');
  assert.equal(posted.transcript, undefined);
  assert.equal(posted.prompt, undefined);
});