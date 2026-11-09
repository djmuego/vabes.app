/**
 * Meta-architect / planning: only subscription CLI routes (Cursor, Codex, Claude Code).
 * Active route = channel enabled in settings + CLI binary on PATH (probe).
 * Local licenseActive in owl.json (Settings) or WebMoon tier: pass licenseActive === false to block.
 */
import { isCliArchitectChannel, isApiArchitectChannel, PLANNING_DEFAULT_ARCHITECT_CHANNEL } from './planning-compose-options.mjs';
import { normalizeReasoningSettings, reasoningPrefersMcpPrimary } from './owl-reasoning-route.mjs';
import { probePlanningArchitectCli } from './planning-architect-cli.mjs';
import { resolveVabesConnectorRoute, VABES_CONNECTOR_ROUTE } from './vabes-connector-route.mjs';
import {
  isMcpPlanningConnector,
  mcpConnectorReadyFor,
  resolveCliChannelForPlanningConnector,
  resolveMcpServerId,
} from './vabes-mcp-connector-id.mjs';

export const ARCHITECT_SUBSCRIPTION_GATE = Object.freeze({
  OK: 'ok',
  LICENSE: 'license-inactive',
  API_CHANNEL: 'api-channel-blocked',
  CHANNEL_DISABLED: 'channel-disabled',
  CLI_MISSING: 'cli-missing',
  MCP_PRIMARY: 'mcp-primary',
});

const MSG = {
  license: {
    ru: 'Лицензия Vabes выключена. Включи «Локальная лицензия (разработка)» в Настройках → Лицензия или подключи тариф WebMoon, затем повтори.',
    en: 'Vabes license is off. Turn on “Local license (development)” under Settings → License or enable your WebMoon plan, then retry.',
  },
  apiChannel: {
    ru: 'Мета-архитектор работает через подписку (CLI). Выбери Cursor, Codex или Claude Code — не платный API.',
    en: 'The meta-architect runs on your subscription (CLI). Pick Cursor, Codex, or Claude Code — not a paid API channel.',
  },
  channelDisabled: {
    ru: (ch) => `Канал «${ch}» выключен в настройках. Включи его или выбери другой маршрут подписки.`,
    en: (ch) => `Channel «${ch}» is off in Settings. Enable it or pick another subscription route.`,
  },
  cliMissing: {
    ru: (ch) => `Подписка «${ch}»: CLI не найден в PATH. Установи инструмент и проверь Connect в настройках.`,
    en: (ch) => `Subscription «${ch}»: CLI not found in PATH. Install the tool and check Connect in Settings.`,
  },
};

function tr(lang, bag) {
  return lang === 'en' ? bag.en : bag.ru;
}

/**
 * @param {{
 *   channel?: string,
 *   architectProvider?: string,
 *   lang?: 'ru'|'en',
 *   reasoning?: Record<string, unknown>,
 *   licenseActive?: boolean|null,
 *   probeResult?: { ok: boolean, message?: string },
 *   skipProbe?: boolean,
 *   mcp?: { enabled?: boolean, privacy?: boolean, primaryConnector?: boolean },
 *   mcpSnapshot?: { enabled?: boolean, servers?: { state?: string, toolCount?: number }[] },
 * }} input
 */
export function gateArchitectSubscriptionRoute(input = {}) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const channel = String(input.channel || input.architectProvider || PLANNING_DEFAULT_ARCHITECT_CHANNEL).toLowerCase();
  const reasoning = normalizeReasoningSettings(input.reasoning);
  const connector = resolveVabesConnectorRoute({
    licenseActive: input.licenseActive === true,
    mcp: input.mcp,
    mcpSnapshot: input.mcpSnapshot,
    reasoning,
  });

  if (input.licenseActive === false) {
    return {
      allowed: false,
      code: ARCHITECT_SUBSCRIPTION_GATE.LICENSE,
      channel,
      route: null,
      message: tr(lang, MSG.license),
    };
  }

  if (isMcpPlanningConnector(channel)) {
    const serverId = resolveMcpServerId(channel);
  const cliChannel = resolveCliChannelForPlanningConnector(channel);
    if (
      reasoningPrefersMcpPrimary(reasoning) &&
      connector.primary &&
      mcpConnectorReadyFor(input.mcpSnapshot, serverId)
    ) {
      return {
        allowed: true,
        code: ARCHITECT_SUBSCRIPTION_GATE.MCP_PRIMARY,
        channel,
        route: VABES_CONNECTOR_ROUTE.MCP,
        probe: { ok: true },
        connector: { ...connector, mcpReady: true, planningConnector: channel },
        message: '',
      };
    }
    if (reasoning.enabled[cliChannel] === false) {
      return {
        allowed: false,
        code: ARCHITECT_SUBSCRIPTION_GATE.CHANNEL_DISABLED,
        channel,
        route: 'subscription-cli',
        message: lang === 'en' ? MSG.channelDisabled.en(cliChannel) : MSG.channelDisabled.ru(cliChannel),
      };
    }
    const probe = input.skipProbe
      ? input.probeResult || { ok: true }
      : input.probeResult || probePlanningArchitectCli(cliChannel, lang);
    if (!probe.ok) {
      return {
        allowed: false,
        code: ARCHITECT_SUBSCRIPTION_GATE.CLI_MISSING,
        channel,
        route: 'subscription-cli',
        message: probe.message || (lang === 'en' ? MSG.cliMissing.en(cliChannel) : MSG.cliMissing.ru(cliChannel)),
        probe,
        connector,
      };
    }
    return {
      allowed: true,
      code: ARCHITECT_SUBSCRIPTION_GATE.OK,
      channel,
      route: VABES_CONNECTOR_ROUTE.CLI,
      probe,
      connector,
      fallbackCli: cliChannel,
      message: '',
    };
  }

  if (!isCliArchitectChannel(channel)) {
    if (isApiArchitectChannel(channel)) {
      return {
        allowed: false,
        code: ARCHITECT_SUBSCRIPTION_GATE.API_CHANNEL,
        channel,
        route: 'api',
        message: tr(lang, MSG.apiChannel),
      };
    }
    return {
      allowed: false,
      code: ARCHITECT_SUBSCRIPTION_GATE.API_CHANNEL,
      channel,
      route: null,
      message: tr(lang, MSG.apiChannel),
    };
  }

  if (reasoning.enabled[channel] === false) {
    const label = channel;
    return {
      allowed: false,
      code: ARCHITECT_SUBSCRIPTION_GATE.CHANNEL_DISABLED,
      channel,
      route: 'subscription-cli',
      message: lang === 'en' ? MSG.channelDisabled.en(label) : MSG.channelDisabled.ru(label),
    };
  }

  const probe = input.skipProbe
    ? input.probeResult || { ok: true }
    : input.probeResult || probePlanningArchitectCli(channel, lang);

  if (reasoningPrefersMcpPrimary(reasoning) && connector.primary && connector.mcpHost && connector.mcpReady) {
    const msg = connector.mcpReady
      ? (lang === 'en'
          ? 'Primary connector: MCP host (stdio). CLI is fallback.'
          : 'Основной коннектор: MCP (stdio). CLI — запасной.')
      : (lang === 'en'
          ? 'MCP primary — refresh servers in Connections; CLI used if MCP drops.'
          : 'Коннектор MCP основной — обнови серверы в «Подключения»; при сбое MCP — CLI.');
    return {
      allowed: true,
      code: ARCHITECT_SUBSCRIPTION_GATE.MCP_PRIMARY,
      channel,
      route: VABES_CONNECTOR_ROUTE.MCP,
      probe,
      connector,
      mcpPending: !connector.mcpReady,
      message: msg,
    };
  }

  if (!probe.ok) {
    return {
      allowed: false,
      code: ARCHITECT_SUBSCRIPTION_GATE.CLI_MISSING,
      channel,
      route: 'subscription-cli',
      message:
        probe.message ||
        (lang === 'en' ? MSG.cliMissing.en(channel) : MSG.cliMissing.ru(channel)),
      probe,
      connector,
    };
  }

  return {
    allowed: true,
    code: ARCHITECT_SUBSCRIPTION_GATE.OK,
    channel,
    route: connector.route === VABES_CONNECTOR_ROUTE.MCP ? VABES_CONNECTOR_ROUTE.MCP : 'subscription-cli',
    probe,
    connector,
    message: '',
  };
}
