import { parseCodexLine, CODEX_STREAM_PENDING_FIXTURE } from './parse-codex.mjs';
import { runStreamingProvider } from './run-provider-core.mjs';

export { CODEX_STREAM_PENDING_FIXTURE };

export async function runCodexAdapter(input) {
  return runStreamingProvider({
    ...input,
    provider: 'codex',
    parseLine: parseCodexLine,
    bindingFromState(state, binding) {
      const threadId = state.threadId || binding?.threadId || null;
      return threadId ? { ...binding, threadId, provider: 'codex' } : { ...binding, provider: 'codex' };
    },
  });
}