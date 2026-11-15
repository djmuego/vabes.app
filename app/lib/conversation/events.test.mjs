import test from 'node:test';
import assert from 'node:assert/strict';
import { isMessageHistoryEvent, isPersistedEventType, LIVE_ONLY_EVENT_TYPES } from './events.mjs';

test('persisted vs live event types', () => {
  assert.equal(isPersistedEventType('user.message'), true);
  assert.equal(isPersistedEventType('assistant.delta'), false);
  assert.equal(LIVE_ONLY_EVENT_TYPES.includes('assistant.delta'), true);
  assert.equal(isMessageHistoryEvent({ type: 'assistant.message' }), true);
  assert.equal(isMessageHistoryEvent({ type: 'job.started' }), false);
});