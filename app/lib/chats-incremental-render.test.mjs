import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tailMessageWindow,
  prependOlderMessages,
  captureScrollAnchor,
  restoreScrollAfterPrepend,
  shouldStickToBottom,
} from './chats-incremental-render.mjs';

test('tailMessageWindow keeps latest 50 rows', () => {
  const messages = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}` }));
  const win = tailMessageWindow(messages, 50);
  assert.equal(win.visible.length, 50);
  assert.equal(win.visible[0].id, 'm10');
  assert.equal(win.hiddenCount, 10);
  assert.equal(win.hasOlder, true);
});

test('scroll anchor survives prepend', () => {
  const host = { scrollTop: 120, scrollHeight: 500, clientHeight: 200 };
  const before = captureScrollAnchor(host);
  host.scrollHeight = 700;
  restoreScrollAfterPrepend(host, before);
  assert.equal(host.scrollTop, 320);
});

test('shouldStickToBottom respects threshold', () => {
  assert.equal(shouldStickToBottom({ scrollHeight: 400, scrollTop: 300, clientHeight: 100 }, 64), true);
  assert.equal(shouldStickToBottom({ scrollHeight: 800, scrollTop: 100, clientHeight: 200 }, 64), false);
});

test('prependOlderMessages concatenates chronologically', () => {
  const merged = prependOlderMessages([{ id: 'b' }], [{ id: 'a' }]);
  assert.deepEqual(merged.map((r) => r.id), ['a', 'b']);
});