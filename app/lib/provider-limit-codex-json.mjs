/** Parse Codex `exec --json` stdout (JSONL) using the official ThreadEvent schema only. */

import {
  CODEX_EXEC_PROVIDER_LIMIT_SCHEMA_GAP,
  isKnownCodexExecJsonEventType,
} from './provider-limit-codex-schema.mjs';

export { CODEX_EXEC_PROVIDER_LIMIT_SCHEMA_GAP };

/**
 * Official exec JSONL does not expose a schema-proven provider-limit refusal signal.
 * @returns {null}
 */
export function limitEvidenceFromCodexJsonEvent(_event, _now = Date.now()) {
  return null;
}

export function parseCodexExecJsonl(text) {
  const events = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const event = JSON.parse(trimmed);
      if (event && typeof event === 'object' && isKnownCodexExecJsonEventType(event.type)) {
        events.push(event);
      }
    } catch {
      /* ignore malformed or non-JSON lines */
    }
  }
  return events;
}

/** @returns {null} until Codex documents an authoritative limit-refusal ThreadEvent. */
export function findAuthoritativeCodexLimitEvidence(_jsonStdout, _now = Date.now()) {
  return null;
}

export function describeCodexExecProviderLimitSchemaGap() {
  return { ...CODEX_EXEC_PROVIDER_LIMIT_SCHEMA_GAP };
}
