/** W172: when MCP host is allowed at runtime (env kill-switch, license, owl.json). */

/**
 * @param {NodeJS.ProcessEnv} [env]
 */
export function mcpEnvKillSwitch(env = process.env) {
  return String(env.VABES_MCP_HOST || '') === '0';
}

/**
 * @param {{ enabled?: boolean, privacy?: boolean, primaryConnector?: boolean } | null | undefined} mcp
 * @param {boolean} licenseActive
 */
export function resolveMcpHostEnabled(mcp, licenseActive) {
  if (mcpEnvKillSwitch()) return false;
  if (licenseActive !== true) return false;
  if (mcp && mcp.enabled === false) return false;
  return true;
}

/**
 * @param {{ enabled?: boolean, privacy?: boolean, primaryConnector?: boolean } | null | undefined} mcp
 */
export function resolveMcpPrimaryConnector(mcp) {
  if (mcp && mcp.primaryConnector === false) return false;
  return true;
}

/**
 * @param {{ enabled?: boolean, servers?: { state?: string, toolCount?: number }[] }} snap
 */
export function mcpConnectorReady(snap) {
  if (!snap?.enabled) return false;
  const servers = snap.servers || [];
  if (!servers.length) return false;
  return servers.some((s) => s.state === 'running' && (s.toolCount || 0) > 0);
}
