/** Persisted conversation event types (AUD-06 item 2). */

export const PERSISTED_EVENT_TYPES = Object.freeze([
  'user.message',
  'job.started',
  'job.status',
  'assistant.partial',
  'assistant.message',
  'opinion.message',
  'job.failed',
  'job.interrupted',
  'job.finished',
  'import.external',
  'meta.changed',
  'mcp.message',
]);

export const LIVE_ONLY_EVENT_TYPES = Object.freeze(['assistant.delta']);

const PERSISTED = new Set(PERSISTED_EVENT_TYPES);
const LIVE_ONLY = new Set(LIVE_ONLY_EVENT_TYPES);

export function isPersistedEventType(type) {
  return PERSISTED.has(String(type || ''));
}

export function isLiveOnlyEventType(type) {
  return LIVE_ONLY.has(String(type || ''));
}

export function isMessageHistoryEvent(event) {
  return /message$/.test(String(event?.type || ''));
}