import path from 'node:path';
import { runProviderAdapter } from './providers/adapter.mjs';
import { mergeLegacyClaudeBinding, readConversationBindings, updateConversationBinding } from './providers/bindings.mjs';

/**
 * Executor for conversation jobs behind chat.serviceV2 (streaming adapters).
 * @param {{ dispatchDir: string, settings?: () => object, resolveCwd?: Function }} deps
 */
export function createStreamingProviderExecutor(deps) {
  return async function streamingExecutor(input, onLive) {
    const provider = String(input.provider || 'claude').toLowerCase();
    const settings = typeof deps.settings === 'function' ? deps.settings() : deps.settings || {};
    const bindings = input.conversationId
      ? await readConversationBindings(deps.dispatchDir, input.conversationId)
      : {};
    let binding = bindings[provider] || {};
    const legacyRoot = deps.legacySessionRoot || deps.dispatchDir;
    binding = mergeLegacyClaudeBinding({
      legacyRoot,
      provider,
      binding,
      identity: {
        project: input.project,
        thread: input.thread,
        chatId: input.chatId || input.conversationId,
      },
    });
    const cwd = typeof deps.resolveCwd === 'function'
      ? deps.resolveCwd(input)
      : (input.cwd || process.cwd());

    const controller = new AbortController();
    const result = await runProviderAdapter({
      provider,
      mode: input.mode,
      power: input.power,
      cwd,
      prompt: String(input.text || ''),
      binding,
      settings,
      signal: controller.signal,
      onEvent: (evt) => {
        if (evt.type === 'delta' && evt.text) {
          onLive?.({ type: 'assistant.delta', text: evt.text });
        } else if (evt.type === 'status') {
          onLive?.({ type: 'provider.status', phase: evt.phase, label: evt.label });
        }
      },
      deps: deps.adapterDeps,
    });

    if (result.ok && input.conversationId && result.binding) {
      await updateConversationBinding({
        dispatchDir: deps.dispatchDir,
        conversationId: input.conversationId,
        provider,
        leadProvider: provider,
        binding: result.binding,
      });
    }

    if (!result.ok) {
      const err = new Error(result.detail || result.class || 'provider-failed');
      err.class = result.class;
      err.retryAt = result.retryAt;
      throw err;
    }

    return {
      ok: true,
      reply: result.text,
      source: provider,
      binding: result.binding,
      usage: result.usage,
    };
  };
}