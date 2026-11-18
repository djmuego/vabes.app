/** Planning compose: nine heroes, architect channel, executor power (W160/W166 UI). */

export const PLANNING_SUPERHEROES = Object.freeze([
  { id: '01-vabes', nameRu: 'Vabes', nameEn: 'Vabes' },
  { id: '02-bid', nameRu: 'Bik', nameEn: 'Bik' },
  { id: '03-ada', nameRu: 'Ada', nameEn: 'Ada' },
  { id: '04-ori', nameRu: 'Ori', nameEn: 'Ori' },
  { id: '05-evi', nameRu: 'Evi', nameEn: 'Evi' },
  { id: '06-sofa', nameRu: 'Sofa', nameEn: 'Sofa' },
  { id: '07-pip', nameRu: 'Pip', nameEn: 'Pip' },
  { id: '08-patch', nameRu: 'Patch', nameEn: 'Patch' },
  { id: '09-adam', nameRu: 'Adam', nameEn: 'Adam' },
]);

/** @type {ReadonlyArray<{ id: string, labelRu: string, labelEn: string }>} */
export const PLANNING_ARCHITECT_CHANNELS = Object.freeze([
  { id: 'mcp-vibes-app', labelRu: 'MCP vibes.app', labelEn: 'MCP vibes.app' },
  { id: 'github', labelRu: 'GitHub (MCP)', labelEn: 'GitHub (MCP)' },
  { id: 'cursor', labelRu: 'Cursor (подписка, CLI)', labelEn: 'Cursor (subscription, CLI)' },
  { id: 'codex', labelRu: 'Codex (подписка, CLI)', labelEn: 'Codex (subscription, CLI)' },
  { id: 'claude', labelRu: 'Claude Code (подписка, CLI)', labelEn: 'Claude Code (subscription, CLI)' },
  { id: 'deepseek', labelRu: 'DeepSeek API', labelEn: 'DeepSeek API' },
  { id: 'gemini', labelRu: 'Gemini API', labelEn: 'Gemini API' },
]);

/** @type {ReadonlyArray<{ id: string, labelRu: string, labelEn: string }>} */
export const PLANNING_EXECUTOR_POWER = Object.freeze([
  { id: 'economy', labelRu: 'Экономно — лёгкие модели', labelEn: 'Economy — lighter models' },
  { id: 'balanced', labelRu: 'Стандарт', labelEn: 'Standard' },
  { id: 'max', labelRu: 'Максимум — самые мощные', labelEn: 'Maximum — strongest models' },
]);

export const PLANNING_DEFAULT_ARCHITECT_CHANNEL = 'claude';
export const PLANNING_DEFAULT_EXECUTOR_POWER = 'balanced';
export const PLANNING_DEFAULT_HERO_ID = '01-vabes';

/** MVP planning: subscription CLI only; MCP/API channels behind advanced toggle. */
export const PLANNING_MVP_ARCHITECT_CHANNEL_IDS = Object.freeze(['codex', 'cursor', 'claude']);
export const PLANNING_ADVANCED_ARCHITECT_CHANNEL_IDS = Object.freeze([
  'gemini',
  'deepseek',
]);

/** Unified planning route select (MVP row). */
export const PLANNING_ARCHITECT_ROUTE_AUTO_ID = 'auto';
export const PLANNING_ARCHITECT_ROUTE_MVP_IDS = Object.freeze([
  PLANNING_ARCHITECT_ROUTE_AUTO_ID,
  'cursor',
  'codex',
  'claude',
]);

/**
 * @param {{ advanced?: boolean }} [opts]
 */
export function planningArchitectChannelsForUi(opts = {}) {
  const advanced = opts.advanced === true;
  const ids = advanced
    ? [...PLANNING_MVP_ARCHITECT_CHANNEL_IDS, ...PLANNING_ADVANCED_ARCHITECT_CHANNEL_IDS]
    : PLANNING_MVP_ARCHITECT_CHANNEL_IDS;
  return PLANNING_ARCHITECT_CHANNELS.filter((c) => ids.includes(c.id));
}

const ROUTE_LABEL = {
  auto: { ru: 'Авто (Codex CLI)', en: 'Auto (Codex CLI)' },
  cursor: { ru: 'Cursor CLI', en: 'Cursor CLI' },
  codex: { ru: 'Codex CLI', en: 'Codex CLI' },
  claude: { ru: 'Claude CLI', en: 'Claude Code CLI' },
};

/**
 * Options for the single «Архитектор (маршрут)» select in planning compose.
 * @param {{ advanced?: boolean, language?: 'ru' | 'en' }} [opts]
 */
export function planningArchitectRouteForUi(opts = {}) {
  const advanced = opts.advanced === true;
  const language = opts.language === 'en' ? 'en' : 'ru';
  const label = (id) => {
    const custom = ROUTE_LABEL[id];
    if (custom) return { id, labelRu: custom.ru, labelEn: custom.en };
    const row = PLANNING_ARCHITECT_CHANNELS.find((c) => c.id === id);
    if (!row) return { id, labelRu: id, labelEn: id };
    const short = CHANNEL_LABEL[id];
    return {
      id,
      labelRu: short?.ru || row.labelRu,
      labelEn: short?.en || row.labelEn,
    };
  };
  return PLANNING_ARCHITECT_ROUTE_MVP_IDS.map((id) => label(id));
}

/**
 * @param {string} stored localStorage project.planning.channel value
 */
export function normalizePlanningRouteSelection(stored) {
  const v = String(stored || '').trim().toLowerCase();
  if (!v) return PLANNING_ARCHITECT_ROUTE_AUTO_ID;
  if (v === PLANNING_ARCHITECT_ROUTE_AUTO_ID) return v;
  if (
    [...PLANNING_MVP_ARCHITECT_CHANNEL_IDS, ...PLANNING_ADVANCED_ARCHITECT_CHANNEL_IDS].includes(v)
  ) {
    return v;
  }
  return PLANNING_ARCHITECT_ROUTE_AUTO_ID;
}

/**
 * @param {string} routeId
 * @returns {string|undefined} architectProvider for /api/owl chat (auto → server default)
 */
export function planningRouteToArchitectProvider(routeId) {
  const route = normalizePlanningRouteSelection(routeId);
  if (route === PLANNING_ARCHITECT_ROUTE_AUTO_ID) return undefined;
  return route;
}

/**
 * @param {{ advanced?: boolean, language?: 'ru' | 'en' }} [opts]
 */
export function planningExecutorPowerForUi(opts = {}) {
  const advanced = opts.advanced === true;
  const lang = opts.language === 'en' ? 'en' : 'ru';
  if (advanced) return [...PLANNING_EXECUTOR_POWER];
  const balanced = PLANNING_EXECUTOR_POWER.find((p) => p.id === PLANNING_DEFAULT_EXECUTOR_POWER);
  if (!balanced) return [...PLANNING_EXECUTOR_POWER];
  return [
    {
      ...balanced,
      labelRu: 'Авто (MVP)',
      labelEn: 'Auto (MVP)',
    },
  ];
}

/** Project-local architect chat (not portfolio meta-architect). */
export const PROJECT_ARCHITECT_THREAD_ID = 'project-architect';

const PLANNING_HERO_ID_SET = new Set(PLANNING_SUPERHEROES.map((h) => h.id));

/** Default mascot per project key when modules.json has no planningHero. */
export const PROJECT_PLANNING_HERO_BY_KEY = Object.freeze({
  vabes: '09-adam',
  luna: '06-sofa',
  'ai-assistant-luna': '06-sofa',
  pulsatoria: '05-evi',
  webmoon: '03-ada',
  redhub: '02-bid',
});

/** Optional display nicknames for project-local architect (overrides roster name). */
export const PROJECT_ARCHITECT_NICKNAME_BY_KEY = Object.freeze({
  vabes: { en: 'Adam', ru: 'Адам' },
  pulsatoria: { en: 'Eva', ru: 'Ева' },
  redhub: { en: 'Big', ru: 'Big' },
});

/**
 * Label for the project-architect chat thread (not portfolio meta).
 * @param {string} projectKey
 * @param {string} heroId
 * @param {'ru' | 'en'} language
 */
export function projectPlanningArchitectNickname(projectKey, heroId, language = 'ru') {
  const key = String(projectKey || '').trim().toLowerCase();
  const lang = language === 'en' ? 'en' : 'ru';
  const custom = PROJECT_ARCHITECT_NICKNAME_BY_KEY[key];
  if (custom) return lang === 'en' ? custom.en : custom.ru;
  const hero = PLANNING_SUPERHEROES.find((h) => h.id === String(heroId || '').trim());
  if (!hero) return lang === 'en' ? 'Architect' : 'Архитектор';
  return lang === 'en' ? hero.nameEn : hero.nameRu;
}

export function isKnownPlanningHeroId(id) {
  return PLANNING_HERO_ID_SET.has(String(id || '').trim());
}

/**
 * Resolve the project-local planning mascot from modules.json, status, or key alias.
 * @param {{ projectKey?: string, modules?: Record<string, unknown> | null, status?: Record<string, unknown> | null, preferredHeroId?: string }} input
 */
export function resolveProjectPlanningHeroId(input = {}) {
  const key = String(input.projectKey || '').trim().toLowerCase();
  const modules = input.modules && typeof input.modules === 'object' ? input.modules : null;
  const status = input.status && typeof input.status === 'object' ? input.status : null;
  const project = input.project && typeof input.project === 'object' ? input.project : null;
  const mascot =
    modules?.mascot && typeof modules.mascot === 'object' ? /** @type {Record<string, unknown>} */ (modules.mascot) : null;
  const fromProject = String(project?.planningHero || project?.architectHero || '').trim();
  const fromModules = String(modules?.planningHero || modules?.architectHero || mascot?.heroId || '').trim();
  const fromStatus = String(status?.planningHero || status?.architectHero || '').trim();
  const preferred = String(input.preferredHeroId || '').trim();
  const byKey = PROJECT_PLANNING_HERO_BY_KEY[key];
  for (const c of [preferred, fromProject, fromModules, fromStatus, byKey, PLANNING_DEFAULT_HERO_ID]) {
    if (c && isKnownPlanningHeroId(c)) return c;
  }
  return PLANNING_DEFAULT_HERO_ID;
}

/**
 * Heroes shown in planning compose for the focused project — not the full nine-hero roster.
 * @param {{ projectKey?: string, focusKey?: string, projectHeroId?: string, preferredHeroId?: string, saved?: Array<Record<string, unknown>> }} input
 */
export function loadPlanningHeroes(input = {}) {
  const focus = String(input.focusKey || input.projectKey || '').trim();
  const projectKey = String(input.projectKey || focus).trim();
  const projectHeroId = resolveProjectPlanningHeroId({
    projectKey,
    preferredHeroId: input.projectHeroId || input.preferredHeroId,
  });
  return PLANNING_SUPERHEROES.filter((h) => h.id === projectHeroId);
}

export const CLI_ARCHITECT_CHANNELS = Object.freeze(['cursor', 'codex', 'claude']);
export const API_ARCHITECT_CHANNELS = Object.freeze(['gemini', 'deepseek']);

export function isCliArchitectChannel(id) {
  return CLI_ARCHITECT_CHANNELS.includes(String(id || '').toLowerCase());
}

export function isApiArchitectChannel(id) {
  return API_ARCHITECT_CHANNELS.includes(String(id || '').toLowerCase());
}

const CHANNEL_LABEL = {
  'mcp-vibes-app': { ru: 'MCP vibes.app', en: 'MCP vibes.app' },
  github: { ru: 'GitHub MCP', en: 'GitHub MCP' },
  cursor: { ru: 'Cursor CLI', en: 'Cursor CLI' },
  codex: { ru: 'Codex CLI', en: 'Codex CLI' },
  claude: { ru: 'Claude Code CLI', en: 'Claude Code CLI' },
  gemini: { ru: 'Gemini API', en: 'Gemini API' },
  deepseek: { ru: 'DeepSeek API', en: 'DeepSeek API' },
  local: { ru: 'локально', en: 'local' },
};

/**
 * @param {{ requestedChannel?: string, actualSource?: string }} input
 */
export function evaluatePlanningBillingRoute(input = {}) {
  const requested = String(input.requestedChannel || PLANNING_DEFAULT_ARCHITECT_CHANNEL).toLowerCase();
  const actual = String(input.actualSource || 'local').toLowerCase();
  const actualIsPaidApi = actual === 'gemini' || actual === 'deepseek';
  const apiFallback = isCliArchitectChannel(requested) && actualIsPaidApi;
  const reqLabel = CHANNEL_LABEL[requested] || { ru: requested, en: requested };
  const actLabel = CHANNEL_LABEL[actual] || { ru: actual, en: actual };
  return {
    requestedChannel: requested,
    actualSource: actual,
    apiFallback,
    showTopWarning: apiFallback,
    labelRu: apiFallback ? `⚠ Платный ${actLabel.ru} вместо ${reqLabel.ru}` : '',
    labelEn: apiFallback ? `⚠ Paid ${actLabel.en} instead of ${reqLabel.en}` : '',
  };
}
