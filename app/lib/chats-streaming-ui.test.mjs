import test from 'node:test';
import assert from 'node:assert/strict';
import { createStreamUiThrottle, renderConvPendingAssistantRowHTML } from './chats-streaming-ui.mjs';

test('stream throttle caps at ~10/s', async () => {
  let ticks = 0;
  const throttle = createStreamUiThrottle({ minIntervalMs: 100, now: () => Date.now() });
  throttle.schedule(() => {
    ticks++;
  });
  throttle.schedule(() => {
    ticks++;
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(ticks, 1);
  await new Promise((r) => setTimeout(r, 90));
  assert.equal(ticks, 2);
  throttle.cancel();
});

test('pending row includes phase label', () => {
  const esc = (s) => s;
  const html = renderConvPendingAssistantRowHTML(esc, 'en', { phase: 'thinking', elapsedSec: 3, jobId: 'j1' });
  assert.match(html, /data-conv-pending="1"/);
  assert.match(html, /thinking/);
});