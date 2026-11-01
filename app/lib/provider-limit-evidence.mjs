/** Provenance for provider-limit classification (current Codex invocation streams only). */

export const INVOCATION_PROVENANCE = {
  PROCESS_STDERR: 'process-stderr',
  PROCESS_STDOUT: 'process-stdout',
  CODEX_JSON_STDOUT: 'codex-exec-json-stdout',
};

const DIFF_START = /^diff --git /;

/** Build provenance-tagged chunks from a live captureProvider result. */
export function buildInvocationEvidence({ stderr = '', stdout = '', codexJsonStdout = false } = {}) {
  const chunks = [];
  const err = String(stderr || '');
  const out = String(stdout || '');
  if (err.trim()) {
    chunks.push({ provenance: INVOCATION_PROVENANCE.PROCESS_STDERR, text: err });
  }
  if (out.trim()) {
    chunks.push({
      provenance: codexJsonStdout
        ? INVOCATION_PROVENANCE.CODEX_JSON_STDOUT
        : INVOCATION_PROVENANCE.PROCESS_STDOUT,
      text: out,
    });
  }
  return chunks;
}

/** Accept only direct process streams; reject unstructured transcript/log text. */
export function normalizeInvocationEvidence(input) {
  if (Array.isArray(input)) {
    return input.filter(
      chunk =>
        chunk &&
        typeof chunk.text === 'string' &&
        (chunk.provenance === INVOCATION_PROVENANCE.PROCESS_STDERR ||
          chunk.provenance === INVOCATION_PROVENANCE.PROCESS_STDOUT ||
          chunk.provenance === INVOCATION_PROVENANCE.CODEX_JSON_STDOUT),
    );
  }
  if (!input || typeof input !== 'object') return [];
  if (Array.isArray(input.chunks)) {
    return input.chunks.filter(
      chunk =>
        chunk &&
        typeof chunk.text === 'string' &&
        (chunk.provenance === INVOCATION_PROVENANCE.PROCESS_STDERR ||
          chunk.provenance === INVOCATION_PROVENANCE.PROCESS_STDOUT ||
          chunk.provenance === INVOCATION_PROVENANCE.CODEX_JSON_STDOUT),
    );
  }
  if ('stderr' in input || 'stdout' in input) {
    return buildInvocationEvidence(input);
  }
  return [];
}

export function textFromInvocationEvidence(chunks) {
  return normalizeInvocationEvidence({ chunks })
    .filter(chunk => chunk.provenance === INVOCATION_PROVENANCE.CODEX_JSON_STDOUT)
    .map(chunk => chunk.text)
    .join('\n');
}

export function invocationHasDiffFixtureLimitEcho(text) {
  return /diff --git .*docs\/fixtures\/provider-limits\//i.test(String(text || ''));
}

/** @deprecated heuristic line filter; unstructured text must not classify limits */
export function extractAuthoritativeProviderLines(text) {
  if (DIFF_START.test(String(text || ''))) return [];
  return [];
}
