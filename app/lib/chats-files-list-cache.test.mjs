import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatFilesListCache } from './chats-files-list-cache.mjs';

test('listing cache respects TTL', () => {
  let t = 1000;
  const orig = Date.now;
  Date.now = () => t;
  try {
    const c = createChatFilesListCache(2000);
    c.set('k', { ok: true, entries: [] });
    assert.deepEqual(c.get('k'), { ok: true, entries: [] });
    t = 3500;
    assert.equal(c.get('k'), null);
  } finally {
    Date.now = orig;
  }
});

test('cap constant is 2000', () => {
  assert.equal(createChatFilesListCache().LIST_CAP, 2000);
});