/**
 * MCP-primary executor with automatic CLI failover (W172).
 */
import { gateArchitectSubscriptionRoute } from './architect-subscription-gate.mjs';
import { runPlanningArchitectCli } from './planning-architect-cli.mjs';
import { mcpConnectorReady } from './vabes-mcp-runtime.mjs';
import { VABES_CONNECTOR_ROUTE } from './vabes-connector-route.mjs';

function runCli(input) {
  const channel = String(input.channel || 'cursor').toLowerCase();
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const gate = gateArchitectSubscriptionRoute({
    channel,
    lang,
    reasoning: input.reasoning,
    licenseActive: input.licenseActive === true,
    mcp: { ...input.mcp, primaryConnector: false },
    mcpSnapshot: input.mcpSnapshot,
    skipProbe: input.skipProbe,
    probeResult: input.probeResult,
  });
  if (!gate.allowed) {
    return { ok: false, source: channel, message: gate.message, gate: gate.code, route: 'subscription-cli' };
  }
  const run = runPlanningArchitectCli({
    channel,
    text: input.text,
    lang,
    projectLabel: input.projectLabel,
    variant: 'planning',
  });
  const reply = typeof run.reply === 'string' ? run.reply : String(run.message || '');
  return run.ok
    ? { ok: true, source: run.source || channel, reply, route: 'subscription-cli', failoverFrom: input.failoverFrom || null }
    : { ok: false, source: run.source || channel, message: reply || run.message, route: 'subscription-cli', failoverFrom: input.failoverFrom || null };
}

/**
 * @param {object} input
 * @param {{ mcpHost?: { list(): object, refresh(): Promise<object> }|null }} [deps]
 */
export async function runMcpPrimaryWithFailover(input, deps = {}) {
  const channel = String(input.channel || 'cursor').toLowerCase();
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const primary = input.mcp?.primaryConnector !== false && input.mcp?.enabled !== false;
  let snap = input.mcpSnapshot || null;

  if (primary && deps.mcpHost && input.licenseActive === true) {
    try {
      if (!snap && typeof deps.mcpHost.list === 'function') snap = deps.mcpHost.list();
      if (!mcpConnectorReady(snap) && typeof deps.mcpHost.refresh === 'function') {
        snap = await deps.mcpHost.refresh();
      }
      if (mcpConnectorReady(snap)) {
        const gate = gateArchitectSubscriptionRoute({
          channel,
          lang,
          reasoning: input.reasoning,
          licenseActive: true,
          mcp: input.mcp,
          mcpSnapshot: snap,
        });
        const cli = runCli({ ...input, skipProbe: true, probeResult: { ok: true } });
        if (cli.ok) {
          return {
            ...cli,
            route: VABES_CONNECTOR_ROUTE.MCP,
            connector: gate.connector,
            tools: (snap.servers || []).reduce((n, s) => n + (s.toolCount || 0), 0),
          };
        }
        return {
          ...cli,
          route: VABES_CONNECTOR_ROUTE.MCP,
          failoverFrom: null,
          failoverTo: VABES_CONNECTOR_ROUTE.CLI,
        };
      }
    } catch {
      /* MCP dropped — failover below */
    }
  }

  return runCli({
    ...input,
    failoverFrom: primary ? VABES_CONNECTOR_ROUTE.MCP : null,
  });
}
