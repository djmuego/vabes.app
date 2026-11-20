import { parseClaudeLine } from './parse-claude.mjs';
import { runStreamingProvider } from './run-provider-core.mjs';

const SESSION_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function runClaudeAdapter(input) {
  const prior = input.binding?.sessionId;
  const result = await runStreamingProvider({
    ...input,
    provider: 'claude',
    parseLine: parseClaudeLine,
    bindingFromState(state, binding) {
      const sessionId = state.sessionId || binding?.sessionId || null;
      if (prior && sessionId && prior !== sessionId) {
        throw Object.assign(new Error('claude-session-changed'), { class: 'binding', detail: prior });
      }
      return sessionId ? { ...binding, sessionId, provider: 'claude' } : { ...binding, provider: 'claude' };
    },
  });
  if (result.binding?.sessionId && !SESSION_RX.test(result.binding.sessionId)) {
    return { ...result, ok: false, class: 'binding', detail: 'invalid session id' };
  }
  return result;
}