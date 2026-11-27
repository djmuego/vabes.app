import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrCreateConversationId, conversationIdStorageKey } from './chats-conv-identity.mjs';

test('conversation id is stable per scope', () => {
  const map = new Map();
  const storage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
  const scope = 'demo|architect';
  const a = getOrCreateConversationId(storage, scope, { randomUUID: () => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
  const b = getOrCreateConversationId(storage, scope, { randomUUID: () => 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' });
  assert.equal(a, b);
  assert.equal(map.get(conversationIdStorageKey(scope)), a);
});