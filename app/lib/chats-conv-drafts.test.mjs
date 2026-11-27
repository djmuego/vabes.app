import test from 'node:test';
import assert from 'node:assert/strict';
import { isHistoryLocalStorageKey, allowedV2ClientStorageKeys, planningDraftStorageKey } from './chats-conv-drafts.mjs';

test('v2 allow-list excludes message history keys', () => {
  assert.equal(isHistoryLocalStorageKey('vabes.planning.messages.demo'), true);
  const allowed = allowedV2ClientStorageKeys('demo|architect');
  assert.ok(allowed.includes(planningDraftStorageKey('demo|architect', 'architect')));
  assert.ok(!allowed.some((k) => isHistoryLocalStorageKey(k)));
});