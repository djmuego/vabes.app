import { classifyProviderLimitInvocation } from './provider-limit-classifier.mjs';
import { buildInvocationEvidence } from './provider-limit-evidence.mjs';
import { parseCodexExecJsonl } from './provider-limit-codex-json.mjs';

/** True when the iteration log tail contains official Codex exec --json JSONL events. */
export function iterLogTailIsCodexExecJson(lines = []) {
  return parseCodexExecJsonl(lines.join('\n')).length > 0;
}

/**
 * Monitor lane quota status: only structured current-invocation Codex exec JSONL.
 * Loop transcript lines and unstructured iteration logs are never authoritative.
 */
export function resolveMonitorProviderLimit({
  provider = '',
  now = Date.now(),
  successAt = 0,
  latestAttemptAt = 0,
  iterLogTail = null,
} = {}) {
  const lines = iterLogTail?.lines;
  if (!Array.isArray(lines) || !lines.length) return null;
  const at = Number(iterLogTail.mtime);
  if (!Number.isFinite(at) || at < successAt || latestAttemptAt > at + 1000) return null;
  if (!iterLogTailIsCodexExecJson(lines)) return null;

  const invocation = buildInvocationEvidence({
    stdout: lines.join('\n'),
    codexJsonStdout: true,
  });
  const classified = classifyProviderLimitInvocation({
    invocation,
    provider,
    now,
    successAt,
    latestAttemptAt,
  });
  if (!classified?.active) return null;
  return classified;
}
