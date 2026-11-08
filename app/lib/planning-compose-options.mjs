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

export const PLANNING_DEFAULT_ARCHITECT_CHANNEL = 'cursor';
export const PLANNING_DEFAULT_EXECUTOR_POWER = 'balanced';
export const PLANNING_DEFAULT_HERO_ID = '01-vabes';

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
