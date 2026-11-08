/** Planning/chat connector id → MCP server row id + CLI fallback channel. */
import { isCliArchitectChannel } from './planning-compose-options.mjs';

export const MCP_PLANNING_CONNECTOR_IDS = Object.freeze(['mcp-vibes-app', 'github']);

/** @param {string} id */
export function isMcpPlanningConnector(id) {
  return MCP_PLANNING_CONNECTOR_IDS.includes(String(id || '').toLowerCase());
}

/** @param {string} connectorId */
export function resolveMcpServerId(connectorId) {
  const id = String(connectorId || '').toLowerCase();
  if (id === 'mcp-vibes-app') return 'vibes-app';
  if (id === 'github') return 'github';
  if (id === 'cursor' || id === 'codex') return id;
  return null;
}

/** @param {string} connectorId */
export function resolveCliChannelForPlanningConnector(connectorId) {
  const id = String(connectorId || '').toLowerCase();
  if (isCliArchitectChannel(id)) return id;
  if (id === 'github' || id === 'mcp-vibes-app') return 'codex';
  return 'cursor';
}

/** @param {{ enabled?: boolean, servers?: { id?: string, state?: string, toolCount?: number }[] }} snap @param {string|null} serverId */
export function mcpConnectorReadyFor(snap, serverId) {
  if (!snap?.enabled) return false;
  const servers = snap.servers || [];
  if (!serverId) {
    return servers.some((s) => s.state === 'running' && (s.toolCount || 0) > 0);
  }
  const row = servers.find((s) => s.id === serverId);
  return row?.state === 'running' && (row.toolCount || 0) > 0;
}
