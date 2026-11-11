/** Answer execution uses the subscription CLI; MCP provides separate tools. */
import { gateArchitectSubscriptionRoute } from './architect-subscription-gate.mjs';
import { runPlanningArchitectCliAsync } from './planning-architect-cli.mjs';

async function runCli(input) {
  const channel = String(input.channel || 'cursor').toLowerCase();
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const gate = gateArchitectSubscriptionRoute({
    channel: input.connectorId || channel,
    lang,
    reasoning: input.reasoning,
    licenseActive: input.licenseActive === true,
    mcp: { ...input.mcp, primaryConnector: false },
    mcpSnapshot: input.mcpSnapshot,
    skipProbe: true,
    probeResult: { ok: true },
  });
  if (!gate.allowed) {
    return { ok: false, source: channel, message: gate.message, gate: gate.code, route: 'subscription-cli' };
  }
  const run = await runPlanningArchitectCliAsync({
    channel,
    text: input.text,
    history: input.history,
    lang,
    projectLabel: input.projectLabel,
    workdir: input.workdir,
    variant: input.variant || 'planning',
    boardDigest: input.boardDigest,
    projectSystemPrompt: input.projectSystemPrompt,
    architectScope: input.architectScope,
    passportContext: input.passportContext,
    claudeBound: input.claudeBound === true,
    claudeSessionId: input.claudeSessionId,
  });
  const reply = typeof run.reply === 'string' ? run.reply : String(run.message || '');
  return run.ok
    ? { ok: true, source: run.source || channel, reply, sessionId: run.sessionId, route: 'subscription-cli', failoverFrom: input.failoverFrom || null }
    : { ok: false, source: run.source || channel, message: reply || run.message, route: 'subscription-cli', failoverFrom: input.failoverFrom || null };
}

/**
 * @param {object} input
 * @param {{ mcpHost?: { list(): object, refresh(): Promise<object> }|null }} [deps]
 */
export async function runMcpPrimaryWithFailover(input, deps = {}) {
  const channel = String(input.channel || 'cursor').toLowerCase();
  const connectorId = String(input.connectorId || channel).toLowerCase();
  // Never block a reply on MCP discovery: MCP is a tool transport, not a model transport.
  return runCli({ ...input, channel, connectorId });
}
