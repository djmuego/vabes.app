/** W202 project sections and compatibility with the previous workspace. */
const tab = (id, ru, en) => Object.freeze({ id, label: { ru, en }, panelSub: id });
const section = (id, ru, en, purposeRu, purposeEn, tabs = []) => Object.freeze({
  id, label: { ru, en }, purpose: { ru: purposeRu, en: purposeEn }, tabs: Object.freeze(tabs),
});

export const PROJECT_NAV_V2_SECTIONS = Object.freeze([
  section('overview', 'Обзор', 'Overview', 'Цель, препятствия и текущие задачи проекта.', 'Project goal, blockers and current tasks.'),
  section('plan', 'План', 'Plan', 'Модули, сроки и решения архитектора проекта.', 'Modules, schedule and project architect decisions.', [
    tab('modules', 'Модули', 'Modules'), tab('planning', 'Планирование', 'Planning'),
    tab('scope', 'Объём и сроки', 'Scope and dates'), tab('plan-journal', 'История', 'History'),
  ]),
  section('work', 'Работа', 'Work', 'Циклы проекта, их настройки и тревоги.', 'Project agents, their settings and alerts.', [
    tab('cycles', 'Циклы', 'Agents'), tab('execution', 'Исполнители', 'Executors'),
    tab('alerts', 'Тревоги и защита', 'Alerts and safeguards'),
  ]),
  section('acceptance', 'Приёмка', 'Acceptance', 'Ревью, уровни готовности и слияние.', 'Reviews, readiness levels and integration.', [
    tab('merge', 'В main', 'Into main'), tab('reviews', 'Ревью', 'Reviews'),
    tab('board', 'Уровни', 'Levels'), tab('standards', 'Стандарты', 'Standards'),
  ]),
  section('materials', 'Материалы', 'Materials', 'Документы и рабочие файлы проекта.', 'Project documents and working files.'),
]);

const PANEL_ROUTES = new Map(PROJECT_NAV_V2_SECTIONS.flatMap(group => group.tabs.length
  ? group.tabs.map(item => [item.id, { section: group.id, tab: item.id, panelSub: item.id }])
  : [[group.id === 'materials' ? 'files' : group.id, { section: group.id, tab: null, panelSub: group.id === 'materials' ? 'files' : group.id }]]));
PANEL_ROUTES.set('module-card', { section: 'plan', tab: 'modules', panelSub: 'module-card' });

const LEGACY_PANELS = new Map(Object.entries({
  plan: 'modules', 'plan-launch': 'modules', receive: 'modules', chat: 'planning', assign: 'modules',
  journal: 'cycles', tokens: 'cycles', logs: 'cycles', archive: 'cycles', terminal: 'cycles',
  evidence: 'board', docs: 'files',
}));

export function resolveLegacyProjectSub(subId) {
  const id = String(subId ?? '').trim();
  const panel = LEGACY_PANELS.get(id) || (id.startsWith('knowledge-') ? 'files' : id);
  return { ...(PANEL_ROUTES.get(panel) || PANEL_ROUTES.get('overview')) };
}

export function projectNavModel() {
  return PROJECT_NAV_V2_SECTIONS.map(group => ({ ...group, tabs: [...group.tabs] }));
}

/** State-backed suggestions only. Cycle control still requires the existing dialog. */
export function nextActions(state = {}) {
  const tr = (ru, en) => state.language === 'en' ? en : ru;
  const actions = [];
  if (state.openAlerts > 0) actions.push({ kind: 'alerts', panelSub: 'alerts', label: tr(`Разобрать тревоги (${state.openAlerts})`, `Review alerts (${state.openAlerts})`) });
  if (state.pendingAcceptance > 0) actions.push({ kind: 'merge', panelSub: 'merge', label: tr(`Проверить слияние (${state.pendingAcceptance})`, `Review integration (${state.pendingAcceptance})`) });
  if (state.hasTasks && state.allCyclesStopped) actions.push({ kind: 'cycles', panelSub: 'cycles', label: tr('Открыть управление циклами', 'Open agent controls') });
  if (state.hasPlanModules === false) actions.push({ kind: 'plan', panelSub: 'planning', label: tr('Составить план', 'Build the plan') });
  return actions.slice(0, 3);
}
