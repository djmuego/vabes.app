import { parseCursorLine } from './parse-cursor.mjs';
import { runStreamingProvider } from './run-provider-core.mjs';

export async function runCursorAdapter(input) {
  return runStreamingProvider({
    ...input,
    provider: 'cursor',
    parseLine: parseCursorLine,
    bindingFromState(state, binding) {
      const chatId = state.chatId || binding?.chatId || null;
      return chatId ? { ...binding, chatId, provider: 'cursor' } : { ...binding, provider: 'cursor' };
    },
  });
}