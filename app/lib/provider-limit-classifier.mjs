import { findAuthoritativeCodexLimitEvidence, describeCodexExecProviderLimitSchemaGap } from './provider-limit-codex-json.mjs';
import {
  INVOCATION_PROVENANCE,
  normalizeInvocationEvidence,
  textFromInvocationEvidence,
} from './provider-limit-evidence.mjs';

export function describeCodexExecProviderLimitClassificationGap() {
  return describeCodexExecProviderLimitSchemaGap();
}

/**
 * Classify a provider subscription/rate limit from the current Codex exec --json invocation only.
 * Unstructured stderr/stdout text is never authoritative; missing JSON events → null (unknown).
 */
export function classifyProviderLimitInvocation({
  invocation = null,
  provider = '',
  project = '',
  now = Date.now(),
  successAt = 0,
  latestAttemptAt = 0,
} = {}) {
  const chunks = normalizeInvocationEvidence(invocation);
  if (!chunks.length) {
    return null;
  }
  const jsonStdout = textFromInvocationEvidence(chunks);
  if (!jsonStdout.trim()) {
    return null;
  }
  return findAuthoritativeCodexLimitEvidence(jsonStdout, now);
}

export function invocationUsesCodexJsonStdout(invocation) {
  return normalizeInvocationEvidence(invocation).some(
    c => c.provenance === INVOCATION_PROVENANCE.CODEX_JSON_STDOUT,
  );
}
