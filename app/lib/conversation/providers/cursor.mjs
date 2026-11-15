import { parseCursorLine } from './parse-cursor.mjs';
import { runStreamingProvider } from './run-provider-core.mjs';
import { runCursorCreateChat } from './cursor-create-chat.mjs';

export async function runCursorAdapter(input) {
  let binding = { ...(input.binding || {}) };
  if (!binding.chatId) {
    const created = await runCursorCreateChat(input);
    if (!created?.chatId) {
      return {
        ok: false,
        text: '',
        binding,
        class: 'unknown',
        retryAt: null,
        detail: 'cursor-create-chat-failed',
      };
    }
    binding = { ...binding, ...created };
  }
  return runStreamingProvider({
    ...input,
    provider: 'cursor',
    binding,
    parseLine: parseCursorLine,
    bindingFromState(state, mergeBinding) {
      const chatId = state.chatId || mergeBinding?.chatId || null;
      return chatId ? { ...mergeBinding, chatId, provider: 'cursor' } : { ...mergeBinding, provider: 'cursor' };
    },
  });
}