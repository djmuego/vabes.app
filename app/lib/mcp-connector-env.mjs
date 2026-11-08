import { enrichGithubMcpEnv } from './mcp-github-preset.mjs';
import { enrichCursorMcpEnv } from './mcp-cursor-preset.mjs';
import { enrichCodexMcpEnv } from './mcp-codex-preset.mjs';

/** @param {string} command @param {Record<string, string>} env */
export function enrichMcpConnectorEnv(command, env) {
  return enrichCodexMcpEnv(command, enrichCursorMcpEnv(command, enrichGithubMcpEnv(command, env)));
}
