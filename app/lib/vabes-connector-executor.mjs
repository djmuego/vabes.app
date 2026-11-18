/** Answer execution uses the subscription CLI; MCP provides separate tools. */
import { gateArchitectSubscriptionRoute } from './architect-subscription-gate.mjs';
import { runPlanningArchitectCliAsync } from './planning-architect-cli.mjs';
import { architectCliFailureMessage } from './architect-cli-errors.mjs';
import {
  ARCHITECT_FAILOVER_PROVIDERS,
  DEFAULT_FAILOVER_ORDER,
  buildFailoverProviderOrder,
} from './architect-provider-health.mjs';

const CURSOR_FAILOVER_CLASSES = new Set(['limit', 'auth', 'usage', 'not-installed']);
const CHANNEL_LABEL = Object.freeze({
  codex: { ru: 'Codex', en: 'Codex' },
  claude: { ru: 'Claude', en: 'Claude' },
  cursor: { ru: 'Cursor', en: 'Cursor' },
});

function channelLabel(channel, lang) {
  const bag = CHANNEL_LABEL[String(channel || '').toLowerCase()] || { ru: String(channel), en: String(channel) };
  return lang === 'en' ? bag.en : bag.ru;
}

function formatRetryShort(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return lang === 'en' ? `until ${stamp}` : `до ${stamp}`;
}

function skipReasonLine(provider, attempt, lang) {
  const label = channelLabel(provider, lang);
  const kind = attempt?.class || 'fail';
  if (kind === 'limit') {
    const when = formatRetryShort(attempt?.retryAt, lang);
    return lang === 'en' ? `${label}: limit ${when}`.trim() : `${label}: лимит ${when}`.trim();
  }
  if (kind === 'blocked') {
    const when = formatRetryShort(attempt?.blockedUntil, lang);
    return lang === 'en' ? `${label}: blocked ${when}`.trim() : `${label}: заблокирован ${when}`.trim();
  }
  if (kind === 'not-installed') {
    return lang === 'en' ? `${label}: not installed` : `${label}: не установлен`;
  }
  return lang === 'en' ? `${label}: ${kind}` : `${label}: ${kind}`;
}

function buildFailoverWarning({ answeredBy, attempts, lang }) {
  const answered = channelLabel(answeredBy, lang);
  const skipped = (attempts || []).filter((a) => a.provider !== answeredBy);
  if (!skipped.length) return '';
  const parts = skipped.map((a) => skipReasonLine(a.provider, a, lang));
  return lang === 'en'
    ? `Answered by ${answered} · ${parts.join(' · ')}`
    : `Ответил ${answered} · ${parts.join(' · ')}`;
}

function buildAllFailedMessage(attempts, lang) {
  const lines = (attempts || []).map((a) => skipReasonLine(a.provider, a, lang));
  const joined = lines.join(lang === 'en' ? '; ' : '; ');
  return lang === 'en'
    ? `No architect CLI could answer. ${joined}`
    : `Ни один архитектор CLI не смог ответить. ${joined}`;
}

function mayFailOverFrom(provider, failureClass) {
  if (provider !== 'cursor') return true;
  return CURSOR_FAILOVER_CLASSES.has(String(failureClass || ''));
}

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
    return {
      ok: false,
      source: channel,
      message: gate.message,
      gate: gate.code,
      route: 'subscription-cli',
      class: 'usage',
    };
  }
  const claudeBound = channel === 'claude' && input.claudeBound === true;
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
    claudeBound,
    claudeSessionId: claudeBound ? input.claudeSessionId : undefined,
    projectKey: input.projectKey,
    architectModel: input.architectModel,
    // The chat's thread decides the MCP scope; without it every chat is bound to one project.
    architectThread: input.architectThread,
  });
  const reply = typeof run.reply === 'string' ? run.reply : String(run.message || '');
  return run.ok
  ? {
      ok: true,
      source: run.source || channel,
      reply,
      sessionId: run.sessionId,
      route: 'subscription-cli',
      failoverFrom: input.failoverFrom || null,
      answeredBy: run.answeredBy || channel,
      model: run.model || 'default',
    }
    : {
      ok: false,
      source: run.source || channel,
      message: reply || run.message,
      route: 'subscription-cli',
      failoverFrom: input.failoverFrom || null,
      class: run.class || null,
      retryAt: run.retryAt || null,
      detail: run.detail || '',
      exitCode: run.exitCode ?? null,
      ms: run.ms ?? null,
    };
}

function resolveRequestedProvider(input) {
  const explicit = input.requestedProvider != null
    ? String(input.requestedProvider).toLowerCase()
    : String(input.channel || input.connectorId || 'auto').toLowerCase();
  if (explicit === 'auto' || !explicit) return 'auto';
  if (ARCHITECT_FAILOVER_PROVIDERS.includes(explicit)) return explicit;
  return String(input.channel || 'cursor').toLowerCase();
}

export function architectModelForProvider(input, provider) {
  const model = input.architectModel ? String(input.architectModel).trim() : '';
  if (!model) return undefined;
  const requested = resolveRequestedProvider(input);
  if (requested === 'auto') return undefined;
  const owner = String(input.channel || requested).toLowerCase();
  return provider === owner ? model : undefined;
}

/**
 * @param {object} input
 * @param {{ mcpHost?: { list(): object, refresh(): Promise<object> }|null, healthStore?: object, now?: () => number }} [deps]
 */
export async function runArchitectWithFailover(input, deps = {}) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const failoverEnabled = input.failover !== false;
  const order = Array.isArray(input.failoverOrder) ? input.failoverOrder : [...DEFAULT_FAILOVER_ORDER];
  const requested = resolveRequestedProvider(input);
  const healthStore = deps.healthStore || input.healthStore || null;
  const nowFn = typeof deps.now === 'function' ? deps.now : (typeof input.now === 'function' ? input.now : () => Date.now());

  if (!failoverEnabled) {
    const single = requested === 'auto' ? String(input.channel || order[0] || 'claude').toLowerCase() : requested;
    const run = await runCli({ ...input, channel: single, connectorId: single });
    if (healthStore) {
      if (run.ok) healthStore.recordSuccess(single, { at: nowFn() });
      else healthStore.recordFailure(single, { class: run.class || 'unknown', retryAt: run.retryAt, detail: run.detail, at: nowFn() });
    }
    return {
      ...run,
      answeredBy: run.ok ? single : null,
      model: run.model || 'default',
      failoverFrom: null,
      attempts: [{ provider: single, class: run.class || (run.ok ? 'ok' : 'unknown'), retryAt: run.retryAt || null }],
    };
  }

  const providers = buildFailoverProviderOrder({ requested, order });
  /** @type {Array<{ provider: string, class: string, retryAt: string|null, blockedUntil?: string|null }>} */
  const attempts = [];
  const skippedBlocked = [];
  let firstRequested = requested === 'auto' ? providers[0] : requested;

  for (const provider of providers) {
    if (healthStore && !healthStore.isAvailable(provider, nowFn())) {
      const row = healthStore.getState?.().providers?.[provider];
      const attempt = {
        provider,
        class: 'blocked',
        retryAt: row?.lastFailure?.class === 'limit' ? row?.blockedUntil : null,
        blockedUntil: row?.blockedUntil || null,
      };
      attempts.push(attempt);
      skippedBlocked.push(attempt);
      continue;
    }

    const hadClaudeAttempt = attempts.some((a) => a.provider === 'claude');
    const run = await runCli({
      ...input,
      architectModel: architectModelForProvider(input, provider),
      channel: provider,
      connectorId: provider,
      claudeBound: input.claudeBound === true && provider === 'claude' && !hadClaudeAttempt,
    });
    const failureClass = run.class || (run.ok ? 'ok' : run.gate ? 'usage' : 'unknown');
    const attempt = {
      provider,
      class: failureClass,
      retryAt: run.retryAt || null,
    };
    attempts.push(attempt);

    if (healthStore) {
      if (run.ok) healthStore.recordSuccess(provider, { at: nowFn() });
      else healthStore.recordFailure(provider, { class: failureClass, retryAt: run.retryAt, detail: run.detail, at: nowFn() });
    }

    if (run.ok) {
      const prior = [...attempts.slice(0, -1), ...skippedBlocked].find((a) => a.provider !== provider);
      const failoverFrom = prior?.provider || null;
      const answeredBy = provider;
      return {
        ...run,
        answeredBy,
        model: run.model || 'default',
        failoverFrom,
        attempts,
        failoverWarning: buildFailoverWarning({ answeredBy, attempts: [...attempts.slice(0, -1), ...skippedBlocked], lang }),
      };
    }

    const stopChain = provider === firstRequested && !mayFailOverFrom(provider, failureClass);
    if (stopChain && providers.length === 1) break;
    if (stopChain && provider === firstRequested) {
      return {
        ...run,
        answeredBy: null,
        failoverFrom: null,
        attempts,
        message: run.message || buildAllFailedMessage(attempts, lang),
      };
    }
    if (!mayFailOverFrom(provider, failureClass)) break;
  }

  const primaryFail = attempts.find((a) => a.provider === firstRequested) || attempts[0];
  const primaryRun = primaryFail
    ? {
      ok: false,
      source: primaryFail.provider,
      class: primaryFail.class,
      retryAt: primaryFail.retryAt,
      message: architectCliFailureMessage({
        channel: primaryFail.provider,
        lang,
        classified: { class: primaryFail.class, retryAt: primaryFail.retryAt },
      }),
    }
    : { ok: false, source: firstRequested, message: buildAllFailedMessage(attempts, lang) };

  return {
    ...primaryRun,
    answeredBy: null,
    failoverFrom: null,
    attempts,
    message: buildAllFailedMessage(attempts, lang),
  };
}

/**
 * @param {object} input
 * @param {{ mcpHost?: { list(): object, refresh(): Promise<object> }|null }} [deps]
 */
export async function runMcpPrimaryWithFailover(input, deps = {}) {
  return runArchitectWithFailover(input, deps);
}