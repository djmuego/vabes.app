/** Cursor subscription CLI as MCP vibes.app connector (PATH probe; chat via planning-architect-cli). */
import { mcpCommandOnPath } from './mcp-github-preset.mjs';
import { VABES_MCP_SUBSCRIPTION_CLI_MARKER } from './mcp-subscription-cli-preset.mjs';

export const CURSOR_MCP_COMMANDS = Object.freeze(['agent', 'cursor-agent']);
export const CURSOR_MCP_SECRET = 'CURSOR_API_KEY';

/** @param {string} command */
export function isCursorMcpCommand(command) {
  const base = command.replace(/\\/g, '/').split('/').pop() ?? command;
  const name = base.replace(/\.exe$/i, '');
  return CURSOR_MCP_COMMANDS.includes(name);
}

/** @param {{ id?: string, label?: string, command?: string }} [opts] */
export function mcpCursorPreset(opts) {
  return {
    id: opts?.id ?? 'cursor',
    label: opts?.label ?? 'Cursor (subscription CLI)',
    command: opts?.command ?? 'agent',
    args: [VABES_MCP_SUBSCRIPTION_CLI_MARKER, 'cursor'],
    locality: 'external',
    secretNames: [CURSOR_MCP_SECRET],
  };
}

/** @param {string} command @param {Record<string, string>} env */
export function enrichCursorMcpEnv(command, env) {
  if (!isCursorMcpCommand(command)) return env;
  const tok = env[CURSOR_MCP_SECRET];
  if (typeof tok === 'string' && tok.length > 0) return { ...env, CURSOR_API_KEY: tok };
  return env;
}

/** @param {{ exists?: (p: string) => boolean, which?: (command: string) => string|undefined }} [deps] */
export function cursorMcpOnPath(deps = {}) {
  return CURSOR_MCP_COMMANDS.some((cmd) => mcpCommandOnPath(cmd, deps));
}
