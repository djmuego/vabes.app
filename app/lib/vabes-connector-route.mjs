/** Vabes answer route: CLI for model replies, independent MCP tool availability. */
import { normalizeReasoningSettings, reasoningPrefersMcpPrimary } from './owl-reasoning-route.mjs';
import {
  mcpConnectorReady,
  resolveMcpHostEnabled,
  resolveMcpPrimaryConnector,
} from './vabes-mcp-runtime.mjs';

export const VABES_CONNECTOR_ROUTE = Object.freeze({
  MCP: 'mcp-connector',
  CLI: 'subscription-cli',
  LOCAL: 'local',
});

/**
 * @param {{
 *   licenseActive?: boolean,
 *   mcp?: { enabled?: boolean, privacy?: boolean, primaryConnector?: boolean },
 *   mcpSnapshot?: { enabled?: boolean, servers?: { state?: string, toolCount?: number }[] },
 *   reasoning?: { mode?: string },
 * }} input
 */
export function resolveVabesConnectorRoute(input = {}) {
  const license = input.licenseActive === true;
  const mcpSettings = input.mcp || {};
  const hostOn = resolveMcpHostEnabled(mcpSettings, license);
  const primary = resolveMcpPrimaryConnector(mcpSettings);
  const snap = input.mcpSnapshot || { enabled: hostOn, servers: [] };
  const ready = hostOn && mcpConnectorReady(snap);
  const reasoning = normalizeReasoningSettings(input.reasoning || {});
  const mode = reasoning.mode;

  if (mode === 'local') {
    return { route: VABES_CONNECTOR_ROUTE.LOCAL, mcpHost: hostOn, mcpReady: ready, primary };
  }

  if (mode === 'auto') {
    return {
      route: VABES_CONNECTOR_ROUTE.CLI,
      mcpHost: hostOn,
      mcpReady: ready,
      primary: false,
      mcpBoost: ready,
      fallback: null,
    };
  }

  const mcpFirst = reasoningPrefersMcpPrimary(reasoning) && hostOn && primary;
  if (mcpFirst) {
    return {
      route: VABES_CONNECTOR_ROUTE.CLI,
      mcpHost: true,
      mcpReady: ready,
      primary: true,
      fallback: null,
    };
  }
  return { route: VABES_CONNECTOR_ROUTE.CLI, mcpHost: hostOn, mcpReady: ready, primary: false, fallback: null };
}
