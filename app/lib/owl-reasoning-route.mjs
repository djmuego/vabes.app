/**
 * Owl / planning reasoning: subscription CLI (Cursor, Codex, Claude Code) vs optional Gemini API.
 */
import {
  CLI_ARCHITECT_CHANNELS,
  PLANNING_DEFAULT_ARCHITECT_CHANNEL,
} from './planning-compose-options.mjs';

export const REASONING_MODES = Object.freeze(['auto', 'subscription', 'local', 'gemini', 'mcp-connector']);

export const REASONING_CHANNEL_LABELS = Object.freeze({
  cursor: { ru: 'Cursor (подписка, CLI)', en: 'Cursor (subscription, CLI)' },
  codex: { ru: 'Codex (кодекс, CLI)', en: 'Codex (CLI)' },
  claude: { ru: 'Claude Code (плот-кода, CLI)', en: 'Claude Code (CLI)' },
});

export const DEFAULT_REASONING = Object.freeze({
  mode: 'auto',
  channel: PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  enabled: Object.freeze({
    cursor: true,
    codex: true,
    claude: true,
  }),
  lastProbe: {},
});

/**
 * @param {Record<string, unknown>|null|undefined} raw
 */
export function normalizeReasoningSettings(raw = {}) {
  const base = raw && typeof raw === 'object' ? raw : {};
  const enabledIn = base.enabled && typeof base.enabled === 'object' ? base.enabled : {};
  const enabled = { cursor: true, codex: true, claude: true };
  for (const id of CLI_ARCHITECT_CHANNELS) enabled[id] = enabledIn[id] !== false;
  const mode = REASONING_MODES.includes(String(base.mode)) ? String(base.mode) : DEFAULT_REASONING.mode;
  let channel = String(base.channel || DEFAULT_REASONING.channel).toLowerCase();
  if (!CLI_ARCHITECT_CHANNELS.includes(channel)) channel = PLANNING_DEFAULT_ARCHITECT_CHANNEL;
  if (!enabled[channel]) {
    channel = CLI_ARCHITECT_CHANNELS.find((id) => enabled[id]) || PLANNING_DEFAULT_ARCHITECT_CHANNEL;
  }
  const lastProbe =
    base.lastProbe && typeof base.lastProbe === 'object' ? { ...base.lastProbe } : {};
  return { mode, channel, enabled, lastProbe };
}

/**
 * @param {{ reasoning?: Record<string, unknown>, architectProvider?: string, context?: string, fromPlanning?: boolean }} input
 * @returns {string|null} CLI channel id when subscription path applies
 */
export function resolveSubscriptionReasoningChannel(input = {}) {
  const planning = input.context === 'planning' || input.fromPlanning === true;
  if (planning && input.architectProvider) {
    return String(input.architectProvider).trim().toLowerCase();
  }
  if (planning) return PLANNING_DEFAULT_ARCHITECT_CHANNEL;
  const r = normalizeReasoningSettings(input.reasoning);
  if (r.mode !== 'subscription' && r.mode !== 'auto') return null;
  return r.channel;
}

/** @param {string|{ mode?: string }|null|undefined} reasoning */
export function reasoningPrefersMcpPrimary(reasoning) {
  const mode =
    reasoning && typeof reasoning === 'object' && reasoning.mode != null
      ? String(reasoning.mode)
      : normalizeReasoningSettings(reasoning).mode;
  return mode === 'mcp-connector';
}

/** @param {string|{ mode?: string }|null|undefined} reasoning */
export function reasoningUsesSubscriptionCli(reasoning) {
  const mode = normalizeReasoningSettings(
    reasoning && typeof reasoning === 'object' ? reasoning : {},
  ).mode;
  return mode === 'auto' || mode === 'subscription' || mode === 'mcp-connector';
}

/**
 * @param {ReturnType<typeof normalizeReasoningSettings>} reasoning
 * @param {Record<string, { ok?: boolean }>} probes
 */
export function reasoningSubscriptionReady(reasoning, probes = {}) {
  if (reasoning.mode !== 'subscription' && reasoning.mode !== 'auto') return false;
  const ch = reasoning.channel;
  const p = probes[ch];
  if (p && p.ok === true) return true;
  if (p && p.ok === false) return false;
  return null;
}
