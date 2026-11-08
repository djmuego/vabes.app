/**
 * Meta-architect ensemble (W171): parallel CLI lanes + text meta-assembly.
 * Live CLI only when caller supplies runCli; default uses planning-architect-cli.
 */
import { gateArchitectSubscriptionRoute } from './architect-subscription-gate.mjs';
import { runPlanningArchitectCli } from './planning-architect-cli.mjs';

/** @type {readonly ('S'|'M'|'L'|'XL')[]} */
export const META_COMPLEXITY_LEVELS = Object.freeze(['S', 'M', 'L', 'XL']);

/** @type {Record<string, string[]>} */
export const META_ROUTE_BY_LEVEL = Object.freeze({
  S: ['cursor'],
  M: ['cursor', 'codex'],
  L: ['cursor', 'codex', 'claude'],
  XL: ['cursor', 'codex', 'claude'],
});

const CHANNEL_LABEL = Object.freeze({
  cursor: { ru: 'Cursor', en: 'Cursor' },
  codex: { ru: 'Codex', en: 'Codex' },
  claude: { ru: 'Claude Code', en: 'Claude Code' },
});

/**
 * @param {'S'|'M'|'L'|'XL'} level
 * @param {string[]} [enabled]
 */
export function routesForMetaLevel(level, enabled) {
  const L = String(level || 'M').toUpperCase();
  const base = META_ROUTE_BY_LEVEL[L] || META_ROUTE_BY_LEVEL.M;
  const allow = new Set((enabled && enabled.length ? enabled : base).map((c) => String(c).toLowerCase()));
  const picked = base.filter((c) => allow.has(c));
  return picked.length ? picked : ['cursor'];
}

/**
 * @param {{ lang?: 'ru'|'en', lanes: Array<{ channel: string, ok: boolean, reply?: string, message?: string }> }} input
 */
export function synthesizeMetaAssembly(input) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const lanes = Array.isArray(input.lanes) ? input.lanes : [];
  const ok = lanes.filter((l) => l && l.ok && String(l.reply || '').trim());
  const failed = lanes.filter((l) => !l || !l.ok);

  const titleOk = lang === 'en' ? '## Meta assembly\n\n### Agreed summary' : '## Мета-сборка\n\n### Сводка';
  const titleLanes = lang === 'en' ? '### Per route' : '### По маршрутам';
  const titleSkipped = lang === 'en' ? '### Skipped or failed' : '### Пропущено или ошибка';

  const summary =
    ok.length === 0
      ? lang === 'en'
        ? '_No route returned text._'
        : '_Ни один маршрут не вернул текст._'
      : ok
          .map((l) => String(l.reply).trim().split(/\n/).slice(0, 6).join('\n'))
          .join('\n\n—\n\n');

  const perLane = lanes
    .map((l) => {
      const ch = String(l.channel || '').toLowerCase();
      const label = CHANNEL_LABEL[ch]?.[lang] || ch || '?';
      const body = l.ok ? String(l.reply || '').trim() : String(l.message || '').trim();
      return `#### ${label}\n\n${body || (lang === 'en' ? '(empty)' : '(пусто)')}`;
    })
    .join('\n\n');

  const skipBlock =
    failed.length === 0
      ? ''
      : `${titleSkipped}\n\n${failed
          .map((l) => {
            const ch = String(l.channel || '').toLowerCase();
            const label = CHANNEL_LABEL[ch]?.[lang] || ch;
            return `- **${label}:** ${String(l.message || '').trim() || (lang === 'en' ? 'failed' : 'ошибка')}`;
          })
          .join('\n')}`;

  return [titleOk, summary, titleLanes, perLane, skipBlock].filter(Boolean).join('\n\n').trim();
}

/**
 * @param {{
 *   text: string,
 *   lang?: 'ru'|'en',
 *   level?: 'S'|'M'|'L'|'XL',
 *   enabledRoutes?: string[],
 *   projectLabel?: string,
 *   runCli?: (opts: object) => Promise<{ ok: boolean, source?: string, reply?: string, message?: string }>,
 *   reasoning?: Record<string, unknown>,
 *   licenseActive?: boolean|null,
 * }} input
 */
export async function runMetaArchitectEnsemble(input = {}) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const level = String(input.level || 'L').toUpperCase();
  const routes = routesForMetaLevel(level, input.enabledRoutes);
  const runCli =
    input.runCli ||
    ((opts) =>
      Promise.resolve(
        runPlanningArchitectCli({
          ...opts,
          variant: 'planning',
        }),
      ));

  const lanes = await Promise.all(
    routes.map(async (channel) => {
      const gate = gateArchitectSubscriptionRoute({
        channel,
        lang,
        reasoning: input.reasoning,
        licenseActive: input.licenseActive,
        skipProbe: input.skipSubscriptionProbe === true,
      });
      if (!gate.allowed) {
        return { channel, ok: false, message: gate.message, gateCode: gate.code };
      }
      const r = await runCli({
        channel,
        text: input.text,
        lang,
        projectLabel: input.projectLabel,
      });
      return {
        channel,
        ok: Boolean(r.ok),
        reply: r.reply,
        message: r.message,
      };
    }),
  );

  return {
    ok: lanes.some((l) => l.ok),
    level,
    routes,
    lanes,
    assembly: synthesizeMetaAssembly({ lang, lanes }),
  };
}
