import { mcpGithubPreset } from './mcp-github-preset.mjs';
import { mcpCursorPreset } from './mcp-cursor-preset.mjs';
import { mcpCodexPreset } from './mcp-codex-preset.mjs';
import { mcpVibesAppBuiltinPreset } from './mcp-vibes-app-preset.mjs';

/** @typedef {{ id: string, preset: () => import('./mcp-config.mjs').McpServerConfig, kind: 'builtin'|'stdio'|'subscription-cli' }} McpCatalogEntry */

/** @type {Readonly<McpCatalogEntry[]>} */
export const MCP_CONNECTOR_CATALOG = Object.freeze([
  { id: 'vibes-app', preset: mcpVibesAppBuiltinPreset, kind: 'builtin' },
  { id: 'cursor', preset: mcpCursorPreset, kind: 'subscription-cli' },
  { id: 'codex', preset: mcpCodexPreset, kind: 'subscription-cli' },
  { id: 'github', preset: mcpGithubPreset, kind: 'stdio' },
]);

export function listMcpConnectorPresets() {
  return MCP_CONNECTOR_CATALOG.map((e) => e.preset());
}
