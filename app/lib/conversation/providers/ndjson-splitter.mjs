/**
 * Tolerant NDJSON line splitter for chunked stdout.
 */
export function createNdjsonSplitter(onLine) {
  let buf = '';
  return {
    push(chunk) {
      buf += String(chunk || '');
      const parts = buf.split(/\r?\n/);
      buf = parts.pop() ?? '';
      for (const line of parts) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        onLine(trimmed);
      }
    },
    flush() {
      const trimmed = buf.trim();
      buf = '';
      if (trimmed) onLine(trimmed);
    },
    pending() {
      return buf;
    },
  };
}