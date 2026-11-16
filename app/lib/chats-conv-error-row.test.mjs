import test from 'node:test';
import assert from 'node:assert/strict';
import { renderConvFailureRowHTML } from './chats-conv-error-row.mjs';

test('failure row exposes retry actions', () => {
  const esc = (s) => s;
  const html = renderConvFailureRowHTML(esc, 'ru', { cause: 'limit', jobId: 'j2', conversationId: 'c1' });
  assert.match(html, /data-conv-act="retry"/);
  assert.match(html, /data-conv-act="provider"/);
});