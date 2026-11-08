/** Marker in mcp.local.json args: subscription CLI connector (Cursor/Codex), not stdio MCP binary. */

export const VABES_MCP_SUBSCRIPTION_CLI_MARKER = 'vabes-mcp-subscription-cli';

/** @param {string[]} [args] */
export function subscriptionCliChannelFromArgs(args) {
  const list = Array.isArray(args) ? args : [];
  const i = list.indexOf(VABES_MCP_SUBSCRIPTION_CLI_MARKER);
  if (i < 0 || i + 1 >= list.length) return null;
  const ch = String(list[i + 1]).toLowerCase();
  return ch === 'cursor' || ch === 'codex' ? ch : null;
}

/** @param {{ args?: string[] }} config */
export function isSubscriptionCliMcpConfig(config) {
  return subscriptionCliChannelFromArgs(config?.args) != null;
}
