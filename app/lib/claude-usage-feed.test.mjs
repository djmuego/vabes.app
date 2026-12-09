import test from 'node:test';
import assert from 'node:assert/strict';
import { claudeUsageEntry, feedClaudeUsage } from './claude-usage-feed.mjs';

const rows = [
  { type: 'user', cwd: 'D:\\project\\Проект', timestamp: '2026-12-10T01:00:00Z', message: { content: 'привет — ünïcode ✓' } },
  { type: 'assistant', timestamp: '2026-12-10T01:00:05Z', message: { model: 'claude-opus-5-5', usage: { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 300, cache_creation_input_tokens: 4 }, content: 'ответ 🦉' } },
  { type: 'assistant', timestamp: '2026-12-10T00:59:00Z', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 1, output_tokens: 2 } } },
  { type: 'summary', text: 'no usage here' },
];
const bytes = Buffer.from(rows.map((r) => JSON.stringify(r)).join('\n') + '\n' + '{"type":"assistant","message":{"usage":{"input_tokens":999', 'utf8');

function feedInSlices(size) {
  const c = claudeUsageEntry('f.jsonl', 'f');
  for (let at = 0; at < bytes.length; at += size) feedClaudeUsage(c, bytes.subarray(at, at + size));
  return c;
}

test('slicing the bytes (even inside multi-byte characters) gives the same tally as one read', () => {
  const whole = feedInSlices(bytes.length);
  assert.deepEqual(whole.sess, {
    file: 'f.jsonl', sessionId: 'f', cwd: 'D:\\project\\Проект', start: Date.parse('2026-12-10T00:59:00Z'), end: Date.parse('2026-12-10T01:00:05Z'),
    models: { 'claude-opus-5-5': 1, 'claude-sonnet-5-5': 1 }, in: 11, out: 22, cr: 300, cw: 4, n: 2,
  });
  assert.equal(whole.offset, bytes.length);
  for (const size of [1, 2, 3, 5, 7, 64, 4096]) {
    const c = feedInSlices(size);
    assert.deepEqual(c.sess, whole.sess, `slice ${size}`);
    assert.equal(c.rest, whole.rest, `slice ${size}: the unfinished last line waits`);
  }
});
