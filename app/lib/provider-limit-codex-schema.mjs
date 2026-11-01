/**
 * Codex `exec --json` JSONL ThreadEvent types from upstream
 * openai/codex codex-rs/exec/src/exec_events.rs (reviewed offline 2026-11-01).
 * Provider usage-limit refusal is not represented as a dedicated event in that schema.
 */

export const CODEX_EXEC_JSONL_EVENT_TYPES = Object.freeze([
  'thread.started',
  'turn.started',
  'turn.completed',
  'turn.failed',
  'item.started',
  'item.updated',
  'item.completed',
  'error',
]);

export const CODEX_EXEC_PROVIDER_LIMIT_SCHEMA_GAP = Object.freeze({
  blocked: true,
  reason: 'codex-exec-jsonl-no-provider-limit-refusal-event',
  summary:
    'Official exec JSONL ThreadEvent schema has no provider usage-limit refusal event; invented rateLimitReached/rate_limits are out of contract.',
  officialEventTypes: CODEX_EXEC_JSONL_EVENT_TYPES,
  rejectedInventedEventTypes: ['rateLimitReached', 'rate_limits'],
  missingSignals: ['provider-usage-limit-refusal-with-current-invocation-provenance'],
});

export function isKnownCodexExecJsonEventType(type) {
  return CODEX_EXEC_JSONL_EVENT_TYPES.includes(String(type || ''));
}
