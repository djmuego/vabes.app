/** Codex subscription CLI as MCP vibes.app connector (PATH probe; chat via planning-architect-cli). */
import { mcpCommandOnPath } from './mcp-github-preset.mjs';
import { VABES_MCP_SUBSCRIPTION_CLI_MARKER } from './mcp-subscription-cli-preset.mjs';

export const CODEX_MCP_COMMAND = 'codex';
export const CODEX_MCP_SECRET = 'OPENAI_API_KEY';

/** @param {string} command */
export function isCodexMcpCommand(command) {
  const base = command.replace(/\\/g, '/').split('/').pop() ?? command;
  const name = base.replace(/\.exe$/i, '');
  return name === CODEX_MCP_COMMAND;
}

/** @param {{ id?: string, label?: string, command?: string }} [opts] */
export function mcpCodexPreset(opts) {
  return {
    id: opts?.id ?? 'codex',
    label: opts?.label ?? 'Codex (subscription CLI)',
    command: opts?.command ?? CODEX_MCP_COMMAND,
    args: [VABES_MCP_SUBSCRIPTION_CLI_MARKER, 'codex'],
    locality: 'external',
    secretNames: [CODEX_MCP_SECRET],
  };
}

/** @param {string} command @param {Record<string, string>} env */
export function enrichCodexMcpEnv(command, env) {
  if (!isCodexMcpCommand(command)) return env;
  const tok = env[CODEX_MCP_SECRET];
  if (typeof tok === 'string' && tok.length > 0) return { ...env, OPENAI_API_KEY: tok };
  return env;
}

/** @param {{ exists?: (p: string) => boolean, which?: (command: string) => string|undefined }} [deps] */
export function codexMcpOnPath(deps = {}) {
  return mcpCommandOnPath(CODEX_MCP_COMMAND, deps);
}
