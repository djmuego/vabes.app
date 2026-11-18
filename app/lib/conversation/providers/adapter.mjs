/**
 * Provider adapter contract for streaming architect CLIs (AUD-07).
 *
 * run({ provider, mode, power, cwd, prompt, binding, env, onEvent, signal, settings, deps })
 *   -> { ok, text, binding, usage, class, retryAt, detail }
 */
import { runClaudeAdapter } from './claude.mjs';
import { runCodexAdapter } from './codex.mjs';
import { runCursorAdapter } from './cursor.mjs';

const PROVIDERS = Object.freeze({
  claude: runClaudeAdapter,
  codex: runCodexAdapter,
  cursor: runCursorAdapter,
});

/**
 * @param {object} input
 * @param {string} input.provider
 * @param {'advice'|'work'} [input.mode]
 * @param {string} [input.power]
 * @param {string} input.cwd
 * @param {string} input.prompt
 * @param {object} [input.binding]
 * @param {Record<string, string>} [input.env]
 * @param {(evt: import('./events.mjs').ProviderUnifiedEvent) => void} [input.onEvent]
 * @param {AbortSignal} [input.signal]
 * @param {object} [input.settings]
 * @param {object} [input.deps]
 */
export async function runProviderAdapter(input) {
  const provider = String(input.provider || 'claude').toLowerCase();
  const run = PROVIDERS[provider];
  if (!run) {
    return {
      ok: false,
      text: '',
      binding: input.binding || {},
      class: 'unknown',
      retryAt: null,
      detail: `unknown-provider:${provider}`,
    };
  }
  return run({ ...input, provider });
}