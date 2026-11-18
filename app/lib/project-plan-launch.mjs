/** W143 scaffold: project workspace «План и запуск» + layout for all 10 subsections. */
import {
  buildProjectTaskRows,
  filterProjectTaskRows,
  launchCapacitySummary,
  listStallHints,
} from './plan-project-tasks.mjs';
import {
  PROJECT_PRIORITY_TIERS,
  PROJECT_PRIORITY_DEFAULT_RANK,
  coerceProjectPriorityTier,
  projectPriorityTierIndex,
  projectPriorityAriaText,
} from './project-priority.mjs';
import { renderChatMessageToolbarHTML } from './chat-message-chrome.mjs';
import {
  PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  PLANNING_DEFAULT_EXECUTOR_POWER,
  PLANNING_DEFAULT_HERO_ID,
  PROJECT_ARCHITECT_THREAD_ID,
  loadPlanningHeroes,
  planningArchitectChannelsForUi,
  planningArchitectRouteForUi,
  planningExecutorPowerForUi,
  normalizePlanningRouteSelection,
  resolveProjectPlanningHeroId,
  projectPlanningArchitectNickname,
} from './planning-compose-options.mjs';
import { renderPlanningArchitectScopeHTML } from './planning-architect-scope.mjs';
import {
  buildPlanningChatThreads,
  renderPlanningChatRailHTML,
  renderPlanningChatContextMenuHTML,
} from './planning-chat-threads.mjs';
import {
  renderAgentNetworkStripHTML,
  renderPlanningAddAgentDialogHTML,
  renderViaNetworkBadgeHTML,
  threadChannelsFromMeta,
} from './planning-agent-networks.mjs';
import {
  PROJECT_NAV_V2_SECTIONS,
  resolveLegacyProjectSub,
  nextActions,
} from './project-nav-model.mjs';

/** Top of sidebar — project chat (W156). */
export const PROJECT_NAV_CHAT = Object.freeze({
  id: 'chat',
  label: { ru: 'Чат', en: 'Chat' },
});

export const PROJECT_NAV_GROUP_PLAN = Object.freeze({
  id: 'plan',
  label: { ru: 'План', en: 'Plan' },
  children: Object.freeze([
    { id: 'planning', label: { ru: 'Планирование', en: 'Planning' } },
    { id: 'module-card', label: { ru: 'Карточка модуля', en: 'Module card' } },
    { id: 'plan', label: { ru: 'Обзор плана', en: 'Plan overview' } },
    { id: 'assign', label: { ru: 'Назначение циклов', en: 'Assign agents' } },
  ]),
});

/** Сайдбар: один пункт «Контроль»; подразделы — только во внутренней навигации панели. */
export const PROJECT_NAV_GROUP_CONTROL = Object.freeze({
  id: 'control',
  label: { ru: 'Контроль', en: 'Control' },
  sidebarPresentation: 'single',
  children: Object.freeze([
    { id: 'alerts', label: { ru: 'Тревоги', en: 'Alerts' } },
    { id: 'reviews', label: { ru: 'Обзоры', en: 'Reviews' } },
    { id: 'tokens', label: { ru: 'Токены', en: 'Tokens' } },
    { id: 'logs', label: { ru: 'Логи', en: 'Logs' } },
    { id: 'archive', label: { ru: 'Архивы работ', en: 'Work archives' } },
  ]),
});

/** @type {ReadonlySet<string>} */
export const PROJECT_CONTROL_SUB_IDS = new Set(PROJECT_NAV_GROUP_CONTROL.children.map((c) => c.id));

export const PROJECT_NAV_GROUP_RUN = Object.freeze({
  id: 'run',
  label: { ru: 'Исполнение', en: 'Execution' },
  children: Object.freeze([
    { id: 'cycles', label: { ru: 'Циклы', en: 'Agents' } },
    { id: 'execution', label: { ru: 'Настройки исполнителя', en: 'Executor settings' } },
  ]),
});

/** Журнал работы + журнал плана. */
export const PROJECT_NAV_GROUP_JOURNALS = Object.freeze({
  id: 'journals',
  label: { ru: 'Журналы', en: 'Journals' },
  children: Object.freeze([
    { id: 'journal', label: { ru: 'Работа по проекту', en: 'Project activity' } },
    { id: 'plan-journal', label: { ru: 'Изменения плана', en: 'Plan changes' } },
  ]),
});

export const PROJECT_NAV_GROUP_ACCEPTANCE = Object.freeze({
  id: 'acceptance',
  label: { ru: 'Приёмка', en: 'Acceptance' },
  children: Object.freeze([
    { id: 'merge', label: { ru: 'Слияние в main', en: 'Merge to main' } },
    { id: 'board', label: { ru: 'Доска BOARD', en: 'BOARD' } },
  ]),
});

export const PROJECT_FRAMEWORK_NAV_GROUP = Object.freeze({
  id: 'framework',
  label: { ru: 'Каркас проекта', en: 'Project framework' },
  children: Object.freeze([
    { id: 'standards', label: { ru: 'Стандарты', en: 'Standards' } },
    { id: 'evidence', label: { ru: 'Доказательства', en: 'Evidence' } },
  ]),
});

export const PROJECT_NAV_GROUP_KNOWLEDGE = Object.freeze({
  id: 'knowledge',
  label: { ru: 'База знаний', en: 'Knowledge base' },
  children: Object.freeze([
    { id: 'knowledge-prompts', label: { ru: 'Промпты', en: 'Prompts' } },
    { id: 'knowledge-skills', label: { ru: 'Skills', en: 'Skills' } },
    { id: 'knowledge-methodologies', label: { ru: 'Методики', en: 'Methodologies' } },
    { id: 'knowledge-owner-prompts', label: { ru: 'Промпты владельца', en: 'Owner prompts' } },
    { id: 'knowledge-repos', label: { ru: 'Репозитории', en: 'Repositories' } },
    { id: 'knowledge-stacks', label: { ru: 'Стеки', en: 'Stacks' } },
  ]),
});

export const PROJECT_NAV_GROUP_TOOLS = Object.freeze({
  id: 'tools',
  label: { ru: 'Среда', en: 'Workspace' },
  children: Object.freeze([
    { id: 'files', label: { ru: 'Файлы', en: 'Files' } },
    { id: 'terminal', label: { ru: 'Терминал', en: 'Terminal' } },
  ]),
});

export const PROJECT_NAV_SIDEBAR_GROUPS = Object.freeze([
  PROJECT_NAV_GROUP_PLAN,
  PROJECT_NAV_GROUP_CONTROL,
  PROJECT_NAV_GROUP_RUN,
  PROJECT_NAV_GROUP_JOURNALS,
  PROJECT_NAV_GROUP_ACCEPTANCE,
  PROJECT_FRAMEWORK_NAV_GROUP,
  PROJECT_NAV_GROUP_KNOWLEDGE,
  PROJECT_NAV_GROUP_TOOLS,
]);

/** Panel maturity for walkthrough UI (live / partial / stub). */
export const PROJECT_PANEL_STATUS = Object.freeze({
  chat: 'stub',
  plan: 'live',
  planning: 'partial',
  'module-card': 'live',
  assign: 'stub',
  alerts: 'live',
  reviews: 'live',
  tokens: 'stub',
  logs: 'stub',
  archive: 'stub',
  cycles: 'live',
  execution: 'live',
  journal: 'stub',
  'plan-journal': 'live',
  merge: 'live',
  board: 'live',
  standards: 'live',
  evidence: 'stub',
  'knowledge-prompts': 'stub',
  'knowledge-skills': 'stub',
  'knowledge-methodologies': 'stub',
  'knowledge-owner-prompts': 'stub',
  'knowledge-repos': 'stub',
  'knowledge-stacks': 'stub',
  files: 'live',
  terminal: 'stub',
});

/** @deprecated use group children */
export const PROJECT_PLANNING_SECTION = Object.freeze({
  id: 'planning',
  label: { ru: 'Планирование', en: 'Planning' },
});

/**
 * @param {ReadonlyArray<{ id: string, label: { ru: string, en: string }, children: ReadonlyArray<{ id: string, label: { ru: string, en: string } }> }>} groups
 */
function flattenProjectNavLeaves(groups) {
  /** @type {Array<{ id: string, label: { ru: string, en: string }, default?: boolean }>} */
  const leaves = [{ ...PROJECT_NAV_CHAT }];
  for (const group of groups) {
    for (const child of group.children) {
      leaves.push({
        id: child.id,
        label: child.label,
        ...(child.id === 'plan' ? { default: true } : {}),
      });
    }
  }
  return leaves;
}

/** All routable subsection ids (receive removed). */
export const PROJECT_SIDE_NAV = Object.freeze(flattenProjectNavLeaves(PROJECT_NAV_SIDEBAR_GROUPS));

/** Flat sidebar order — chat first, then each group’s children. */
export const PROJECT_WORKSPACE_NAV = Object.freeze(PROJECT_SIDE_NAV);

/** @deprecated use PROJECT_SIDE_NAV */
export const PROJECT_SUBSECTIONS = PROJECT_WORKSPACE_NAV;

/** @param {string} id */
function projectNavItemMeta(id) {
  if (id === PROJECT_NAV_CHAT.id) return PROJECT_NAV_CHAT;
  for (const group of PROJECT_NAV_SIDEBAR_GROUPS) {
    const child = group.children.find((item) => item.id === id);
    if (child) return { id: child.id, label: child.label };
  }
  return null;
}

/** @param {string} subId */
function projectNavGroupForSub(subId) {
  if (subId === PROJECT_NAV_CHAT.id) return null;
  for (const group of PROJECT_NAV_SIDEBAR_GROUPS) {
    if (group.children.some((c) => c.id === subId)) return group;
  }
  return null;
}

/**
 * @param {string} subId
 * @param {string} bodyHtml
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function wrapProjectWorkspacePanel(subId, bodyHtml, ctx) {
  const esc = ctx.esc;
  if (ctx.navV2) {
    return `<div class="ppl-workspace-panel ppl-workspace-panel--v2" data-project-part="${esc(subId)}">
    <div class="ppl-workspace-panel-inner">${bodyHtml}</div>
  </div>`;
  }
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const meta = projectNavItemMeta(subId);
  const group = projectNavGroupForSub(subId);
  const sectionTitle = meta ? trProject(language, meta.label.ru, meta.label.en) : subId;
  const groupTitle = group
    ? trProject(language, group.label.ru, group.label.en)
    : subId === 'chat'
      ? trProject(language, 'Чат', 'Chat')
      : '';
  const crumb = groupTitle
    ? `${groupTitle} · ${sectionTitle}`
    : sectionTitle;
  const status = PROJECT_PANEL_STATUS[subId] || 'stub';
  const badge =
    status === 'live'
      ? trProject(language, 'Рабочий экран', 'Live screen')
      : status === 'partial'
        ? trProject(language, 'Частично', 'Partial')
        : trProject(language, 'Заглушка', 'Stub');
  const badgeCls =
    status === 'live' ? 'ppl-workspace-badge--live' : status === 'partial' ? 'ppl-workspace-badge--partial' : 'ppl-workspace-badge--stub';
  return `<div class="ppl-workspace-panel" data-project-part="${esc(subId)}" data-panel-status="${esc(status)}">
    <header class="ppl-workspace-panel-head">
      <p class="ppl-workspace-crumb mut">${esc(crumb)}</p>
      <span class="ppl-workspace-badge ${badgeCls}">${esc(badge)}</span>
    </header>
    <div class="ppl-workspace-panel-inner">${bodyHtml}</div>
  </div>`;
}

export function renderProjectNavV2SectionTabs(navCtx, esc, language) {
  const tabs = PROJECT_NAV_V2_SECTIONS.map((section) => {
    const on = section.id === navCtx.section ? ' ppl-nav-v2-tab--on' : '';
    const current = section.id === navCtx.section ? ' aria-current="true"' : '';
    const label = trProject(language, section.label.ru, section.label.en);
    const panel = section.tabs[0]?.panelSub || (section.id === 'materials' ? 'files' : section.id);
    return `<button type="button" class="ppl-nav-v2-tab ppl-nav-v2-tab--section${on}" data-project-nav-v2-section="${esc(section.id)}" data-project-sub="${esc(panel)}"${current}>${esc(label)}</button>`;
  }).join('');
  return `<nav class="ppl-nav-v2-tabs ppl-nav-v2-tabs--sections" aria-label="${esc(trProject(language, 'Разделы проекта', 'Project sections'))}">${tabs}</nav>`;
}

export function renderProjectNavV2InnerTabs(section, navCtx, esc, language) {
  if (!section?.tabs?.length) return '';
  const tabs = section.tabs.map((tab) => {
    const on = tab.id === navCtx.tab ? ' ppl-nav-v2-tab--on' : '';
    const current = tab.id === navCtx.tab ? ' aria-current="true"' : '';
    const label = trProject(language, tab.label.ru, tab.label.en);
    return `<button type="button" class="ppl-nav-v2-tab ppl-nav-v2-tab--inner${on}" data-project-nav-v2-tab="${esc(tab.id)}" data-project-sub="${esc(tab.panelSub)}"${current}>${esc(label)}</button>`;
  }).join('');
  return `<nav class="ppl-nav-v2-tabs ppl-nav-v2-tabs--inner" aria-label="${esc(trProject(language, 'Вкладки раздела', 'Section tabs'))}">${tabs}</nav>`;
}

export function renderProjectCompactHeader(input, navCtx, esc, language) {
  const bar = moduleBarModel(input.written, input.verified, language);
  const section = PROJECT_NAV_V2_SECTIONS.find((s) => s.id === navCtx.section);
  const purpose = section ? trProject(language, section.purpose.ru, section.purpose.en) : '';
  return `<header class="ppl-header ppl-header--compact">
    <p class="ppl-header-compact-line"><strong data-user-content>${esc(input.projectName)}</strong> · ${esc(trProject(language, 'проверено', 'verified'))} ${esc(bar.verifiedPct)}${input.target ? ` · ${esc(String(input.target))}` : ''}</p>
    ${purpose ? `<p class="ppl-header-purpose mut">${esc(purpose)}</p>` : ''}
  </header>`;
}

export function renderProjectNextActionsBlock(input, esc, language) {
  const lanes = input.lanes || [];
  const projectStatus = input.projectStatus || {};
  const tasks = buildProjectTaskRows({ tasks: projectStatus.tasks || {}, decisions: projectStatus.decisions || [], lanes, plan: input.plan });
  const [action] = nextActions({
    language,
    openAlerts: input.monitorNavState?.openAlerts ?? input.attention?.filter(row => row && row.level !== 'gray').length,
    pendingAcceptance: input.pendingMergeCount,
    hasTasks: tasks.length > 0,
    allCyclesStopped: lanes.length > 0 && lanes.every(lane => lane.power === 'off' && lane.state === 'stopped'),
    hasPlanModules: input.plan?.state === 'ok' ? collectPlanModules(input.plan, language).length > 0
      : input.plan?.state === 'no-data' && ['missing-modules', 'modules.json-missing'].includes(input.plan.reason) ? false : undefined,
  });
  const age = input.projectRecord?.ageMin;
  const freshness = Number.isFinite(age) ? trProject(language, `Статус обновлён ${age} мин назад`, `Status updated ${age} min ago`)
    : trProject(language, 'Время обновления статуса недоступно', 'Status update time unavailable');
  const actionTarget = action?.kind === 'cycles' ? 'data-project-nav-v2-power'
    : action ? `data-project-sub="${esc(action.panelSub)}"` : '';
  return `<section class="ppl-panel-body">
    <p class="mut">${esc(freshness)}</p>
    ${action ? `<button type="button" class="btn pri ppl-nav-v2-action" ${actionTarget}>${esc(action.label)}</button>` : ''}
    <div class="ppl-now box"><h3>${esc(trProject(language, 'Задачи сейчас', 'Tasks now'))}</h3>
      ${renderTasksNow(tasks.slice(0, 5), { esc, language })}
      ${tasks.length > 5 ? `<button type="button" class="btn" data-project-sub="modules">${esc(trProject(language, 'Все задачи плана', 'All plan tasks'))}</button>` : ''}
    </div>
  </section>`;
}

export function renderProjectMaterialsSoonBlock(esc, language) {
  const text = trProject(
    language,
    'Готовятся база знаний, ссылки на доказательства, назначение циклов и журнал проекта.',
    'Project knowledge, evidence links, agent assignments and activity are in preparation.',
  );
  return `<details class="ppl-materials-soon"><summary>${esc(trProject(language, 'Скоро', 'Soon'))}</summary><p class="mut">${esc(text)}</p></details>`;
}

const PROJECT_SUB_IDS = new Set(PROJECT_WORKSPACE_NAV.map((item) => item.id));

export const DEFAULT_PROJECT_SUB = 'plan';

const LEGACY_PROJECT_SUB = Object.freeze({
  'plan-launch': 'plan',
  docs: 'files',
  receive: 'plan',
});

/** @param {string | undefined} id */
export function normalizeProjectSub(id) {
  const raw = String(id ?? '').trim();
  if (!raw) return DEFAULT_PROJECT_SUB;
  const mapped = LEGACY_PROJECT_SUB[raw] || raw;
  return PROJECT_SUB_IDS.has(mapped) ? mapped : DEFAULT_PROJECT_SUB;
}

/** @param {string} subId */
export function isProjectControlSub(subId) {
  return PROJECT_CONTROL_SUB_IDS.has(normalizeProjectSub(subId));
}

/**
 * @param {number | null | undefined} pct
 * @returns {'blue' | 'gold' | 'red' | 'muted'}
 */
export function planBarTone(pct) {
  if (pct == null || !Number.isFinite(pct)) return 'muted';
  if (pct >= 50) return 'blue';
  if (pct >= 25) return 'gold';
  return 'red';
}

/**
 * @param {number | null | undefined} value
 * @param {{ estimate?: boolean, language?: 'ru' | 'en' }} [options]
 */
export function formatPlanPercent(value, options = {}) {
  const { estimate = false, language = 'ru' } = options;
  if (value == null || !Number.isFinite(value)) {
    return language === 'en' ? 'no data' : 'нет данных';
  }
  const n = Math.max(0, Math.min(100, Math.round(value)));
  const core = `${n}%`;
  if (estimate) return language === 'en' ? `${core} · est.` : `${core} · оценка`;
  return core;
}

/**
 * @param {number | null | undefined} written
 * @param {number | null | undefined} verified
 */
export function moduleBarModel(written, verified, language = 'ru') {
  const estimate = written == null && verified == null;
  const w = Number.isFinite(written) ? written : null;
  const v = Number.isFinite(verified) ? verified : null;
  const tone = planBarTone(v ?? w);
  return {
    written: w,
    verified: v,
    writtenPct: formatPlanPercent(w ?? (estimate ? null : written), { estimate: estimate && w == null, language }),
    verifiedPct: formatPlanPercent(v ?? (estimate ? null : verified), { estimate: estimate && v == null, language }),
    tone,
  };
}

/**
 * @param {string} language
 * @param {string} ru
 * @param {string} en
 */
export function trProject(language, ru, en) {
  return language === 'en' ? en : ru;
}

/**
 * @param {string | undefined} reason
 * @param {'ru' | 'en'} language
 */
export function planNoDataReasonText(reason, language = 'ru') {
  const r = String(reason ?? '').trim();
  const map = {
    'modules.json-missing': trProject(language, 'нет файла modules.json', 'no modules.json file'),
    'modules.json-unreadable': trProject(language, 'modules.json не читается', 'modules.json unreadable'),
    'api-missing': trProject(language, 'сервер без /api/plan — перезапусти табло', 'server without /api/plan — restart board'),
    network: trProject(language, 'нет связи с табло', 'no connection to board'),
    timeout: trProject(language, 'табло долго не отвечает на /api/plan', 'board timed out on /api/plan'),
    'unknown-project': trProject(language, 'проект не в реестре', 'project not in registry'),
  };
  if (map[r]) return map[r];
  if (r.startsWith('modules.json:')) return trProject(language, 'битый JSON в modules.json', 'invalid JSON in modules.json');
  return r || trProject(language, 'причина не указана', 'reason unknown');
}

/** @param {Record<string, unknown> | null} plan @param {string} moduleId */
/**
 * @param {number | null | undefined} verified
 * @param {number | null | undefined} written
 * @param {string | undefined} planState
 * @param {'ru' | 'en'} language
 */
/**
 * @param {number | null | undefined} verified
 * @param {'ru' | 'en'} language
 */
export function projectCompletionPhase(verified, language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  if (verified == null || !Number.isFinite(Number(verified))) {
    return { label: trProject(lang, 'Нет данных', 'No data'), tone: 'muted' };
  }
  const v = Number(verified);
  const tone = planBarTone(v);
  let label;
  if (v >= 85) label = trProject(lang, 'Финиш', 'Finishing');
  else if (v >= 55) label = trProject(lang, 'Сборка', 'Build-out');
  else if (v >= 25) label = trProject(lang, 'Разработка', 'Development');
  else label = trProject(lang, 'Старт', 'Kickoff');
  return { label, tone };
}

export function formatProjectStage(verified, written, planState, language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  if (planState !== 'ok' || verified == null || !Number.isFinite(Number(verified))) {
    return {
      text: trProject(lang, 'Стадия: нет данных плана', 'Stage: no plan data'),
      tone: 'muted',
    };
  }
  const v = Number(verified);
  const tone = planBarTone(v);
  const w =
    written != null && Number.isFinite(Number(written))
      ? ` · ${trProject(lang, 'в main', 'in main')} ${formatPlanPercent(Number(written), { language: lang })}`
      : '';
  return {
    text: `${trProject(lang, 'Стадия', 'Stage')}: ${formatPlanPercent(v, { language: lang })}${w}`,
    tone,
  };
}

export function findPlanModule(plan, moduleId) {
  if (!plan || !moduleId) return null;
  const id = String(moduleId).trim();
  for (const g of plan.groups || []) {
    const hit = (g.modules || []).find((m) => m && String(m.id) === id);
    if (hit) return { ...hit, groupId: g.id, groupTitle: g.title };
  }
  const flat = (plan.modules || []).find((m) => m && String(m.id) === id);
  return flat ? { ...flat, groupId: flat.group, groupTitle: '' } : null;
}

/**
 * @param {{
 *   projectName: string,
 *   goal?: string | null,
 *   target?: string | null,
 *   written?: number | null,
 *   verified?: number | null,
 *   blockers?: string[],
 *   description?: string | null,
 *   projectKey?: string,
 *   projectEditable?: boolean,
 *   language?: 'ru' | 'en',
 *   esc: (s: string) => string,
 * }} input
 */
export function renderProjectHeader(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const bar = moduleBarModel(input.written, input.verified, language);
  const blockers = [
    ...(Array.isArray(input.stallHints) ? input.stallHints : []),
    ...(Array.isArray(input.blockers) ? input.blockers.filter(Boolean) : []),
  ].slice(0, 4);
  const goal = input.goal ? String(input.goal) : '';
  const target = input.target ? String(input.target) : '';
  const instructions = projectInstructionsBlurb({ language, description: input.description, goal: input.goal });
  const instructionsHtml = instructions && !(input.navV2 && instructions === goal)
    ? `<p class="ppl-project-instructions"><span class="instructions-label">${esc(trProject(language, 'Инструкции', 'Instructions'))}</span> <span data-user-content>${esc(instructions)}</span></p>`
    : '';
  const blockersHtml = blockers.length
    ? `<ul class="ppl-blockers">${blockers.map((b) => `<li data-user-content>${esc(String(b))}</li>`).join('')}</ul>`
    : `<p class="mut">${esc(trProject(language, 'Блокеров в статусе нет', 'No blockers in status'))}</p>`;
  const editKey = String(input.projectKey || '').trim();
  const editBtn =
    input.projectEditable && editKey
      ? `<button type="button" class="btn ppl-project-edit" data-project-edit="${esc(editKey)}">${esc(trProject(language, 'Изменить проект', 'Edit project'))}</button>`
      : '';
  return `<header class="ppl-header" data-project-part="header">
    <div class="ppl-header-main">
      <div class="ppl-header-title-row"><h2 class="ppl-project-name" data-user-content>${esc(input.projectName)}</h2>${editBtn}</div>
      ${instructionsHtml}
      ${goal ? `<p class="ppl-goal"><span class="goal-label">${esc(trProject(language, 'Цель', 'Goal'))}</span> <span data-user-content>${esc(goal)}</span></p>` : `<p class="ppl-goal mut">${esc(trProject(language, 'Цель пока не указана', 'Goal not set yet'))}</p>`}
    </div>
    <dl class="ppl-header-stats">
      <div data-tone="${esc(bar.tone)}"><dt>${esc(trProject(language, 'Проверено', 'Verified'))}</dt><dd>${esc(bar.verifiedPct)}</dd></div>
      <div><dt>${esc(trProject(language, 'Написано', 'Written'))}</dt><dd>${esc(bar.writtenPct)}</dd></div>
      <div><dt>${esc(trProject(language, 'Целевая дата', 'Target'))}</dt><dd>${esc(target || trProject(language, 'не задана', 'not set'))}</dd></div>
    </dl>
    <section class="ppl-stuck" aria-labelledby="ppl-stuck-title">
      <h3 id="ppl-stuck-title">${esc(trProject(language, 'Где буксуем', 'Where we stall'))}</h3>
      ${blockersHtml}
    </section>
  </header>`;
}

/**
 * @param {{ id: string, title?: string, written?: number | null, verified?: number | null, hidden?: boolean }} mod
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderModuleBlock(mod, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (mod?.hidden) return '';
  const id = String(mod?.id ?? '').trim();
  const title = String(mod?.title ?? (id || '—'));
  const bar = moduleBarModel(mod?.written, mod?.verified, language);
  const isEstimate = mod?.dataState === 'estimate' || mod?.estimateOnly;
  const isNoData = mod?.dataState === 'no-data';
  const wStyle = bar.written != null ? ` style="width:${Math.max(0, Math.min(100, bar.written))}%"` : '';
  const vStyle = bar.verified != null ? ` style="width:${Math.max(0, Math.min(100, bar.verified))}%"` : '';
  const estCls = isEstimate ? ' ppl-bar--estimate' : '';
  const modCls = isNoData ? ' ppl-module--nodata' : isEstimate ? ' ppl-module--estimate' : '';
  return `<button type="button" class="ppl-module${modCls}" data-plan-module="${esc(id)}" data-tone="${esc(bar.tone)}">
  <span class="ppl-module-title" data-user-content>${esc(title)}</span>
  <span class="ppl-bars" aria-hidden="true">
    <span class="ppl-bar ppl-bar-written${estCls}"><i${wStyle}></i></span>
    <span class="ppl-bar ppl-bar-verified${estCls}"><i${vStyle}></i></span>
  </span>
  <span class="ppl-module-pct">
    <span class="ppl-pct-written" title="${esc(trProject(language, 'Написано (в main)', 'Written (in main)'))}">${esc(bar.writtenPct)}</span>
    <span class="ppl-pct-verified" title="${esc(trProject(language, 'Проверено (уровень)', 'Verified (level)'))}">${esc(bar.verifiedPct)}</span>
  </span>
</button>`;
}

/**
 * @param {{ verified?: number | null }[]} points
 * @param {(s: string) => string} esc
 */
function renderModuleSparkline(points, esc) {
  const rows = Array.isArray(points) ? points.filter((p) => p && p.verified != null) : [];
  if (!rows.length) {
    return `<span class="ppl-module-spark mut" aria-hidden="true">—</span>`;
  }
  const slice = rows.slice(-10);
  const max = Math.max(100, ...slice.map((p) => Number(p.verified) || 0));
  const bars = slice
    .map((p) => {
      const h = Math.max(4, Math.round(((Number(p.verified) || 0) / max) * 100));
      return `<i style="height:${h}%"></i>`;
    })
    .join('');
  return `<span class="ppl-module-spark" aria-hidden="true" title="${esc('verified %')}">${bars}</span>`;
}

/**
 * Per-module readiness and execution mini-graphs for inside-project view.
 * @param {Record<string, unknown> | null} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderProjectModulesDashboard(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!plan || plan.state === 'no-data') {
    return `<section class="ppl-modules-dash ppl-modules-dash--empty box"><p class="mut">${esc(trProject(language, 'Модули появятся после modules.json — архитектор задаёт состав.', 'Modules appear after modules.json — the architect defines the set.'))}</p></section>`;
  }
  const modular = plan.modular;
  if (modular && modular.ok === false) {
    return `<section class="ppl-modules-dash box"><p class="mut">${esc(trProject(language, 'Нужна карта модулей: архитектор должен завести modules.json по функционалу проекта.', 'A module map is required: the architect must seed modules.json for this project.'))}</p></section>`;
  }
  const modules = Array.isArray(plan.modules) ? plan.modules.filter((m) => m && !m.hidden) : [];
  if (!modules.length) {
    return `<section class="ppl-modules-dash box"><p class="mut">${esc(trProject(language, 'Нет видимых модулей.', 'No visible modules.'))}</p></section>`;
  }
  const graphs = plan.graphs?.modules && typeof plan.graphs.modules === 'object' ? plan.graphs.modules : {};
  const cards = modules
    .map((mod) => {
      const id = String(mod.id ?? '').trim();
      const title = String(mod.title ?? id);
      const bar = moduleBarModel(mod.written, mod.verified, language);
      const phase = projectCompletionPhase(mod.verified, language);
      const docN = Array.isArray(mod.docs) ? mod.docs.length : 0;
      const sliceN = Array.isArray(mod.slices) ? mod.slices.length : 0;
      const spark = renderModuleSparkline(graphs[id]?.points, esc);
      const meta = [
        docN ? trProject(language, `${docN} док.`, `${docN} docs`) : null,
        sliceN ? trProject(language, `${sliceN} срез.`, `${sliceN} slices`) : null,
      ]
        .filter(Boolean)
        .join(' · ');
      return `<article class="ppl-module-dash-card" data-tone="${esc(bar.tone)}">
        <button type="button" class="ppl-module-dash-open" data-plan-module="${esc(id)}">
          <span class="ppl-module-dash-title" data-user-content>${esc(title)}</span>
          <span class="ppl-module-dash-phase" data-stage-tone="${esc(phase.tone)}">${esc(phase.label)}</span>
          <strong class="ppl-module-dash-pct">${esc(bar.verifiedPct)}</strong>
          ${spark}
          <span class="ppl-module-dash-meta mut">${esc(meta || '—')}</span>
        </button>
      </article>`;
    })
    .join('');
  return `<section class="ppl-modules-dash" aria-labelledby="ppl-modules-dash-title">
    <h3 id="ppl-modules-dash-title" class="ppl-section-title">${esc(trProject(language, 'Модули проекта', 'Project modules'))}</h3>
    <p class="mut ppl-modules-dash-lead">${esc(trProject(language, 'Каждый модуль — свой % готовности и мини-граф по снимкам. Документация ведётся по полю docs в modules.json.', 'Each module has its own readiness % and snapshot sparkline. Docs live in modules.json per module.'))}</p>
    <div class="ppl-modules-dash-grid" role="list">${cards}</div>
  </section>`;
}

export function renderPlanGroup(group, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const modules = Array.isArray(group?.modules) ? group.modules : [];
  const visible = modules.filter((m) => m && !m.hidden);
  if (!visible.length) return '';
  const gid = String(group?.id ?? group?.title ?? 'group');
  const title = String(group?.title ?? gid);
  const gBar = moduleBarModel(group?.written, group?.verified, language);
  return `<details class="ppl-group" data-plan-group="${esc(gid)}" open>
  <summary class="ppl-group-head">
    <span class="ppl-group-title" data-user-content>${esc(title)}</span>
    <span class="ppl-group-pct" data-tone="${esc(gBar.tone)}">${esc(gBar.verifiedPct)}</span>
  </summary>
  <div class="ppl-group-grid">${visible.map((m) => renderModuleBlock(m, ctx)).join('')}</div>
</details>`;
}

export function renderPlanMap(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!plan || plan.state === 'no-data') {
    const reason = planNoDataReasonText(plan?.reason, language);
    return `<div class="ppl-empty box"><p><b>${esc(trProject(language, 'Пока нет данных плана', 'No plan data yet'))}</b></p><p class="mut">${esc(reason)}</p></div>`;
  }
  const groups = Array.isArray(plan.groups) ? plan.groups : [];
  const grouped = new Set(groups.flatMap(group => (group.modules || []).map(module => String(module.id))));
  const ungrouped = (Array.isArray(plan.modules) ? plan.modules : []).filter(module => module && !grouped.has(String(module.id)));
  const orphan = ungrouped.length
    ? renderPlanGroup({ id: '_ungrouped', title: trProject(language, 'Другие модули', 'Other modules'), modules: ungrouped }, ctx)
    : '';
  const body = groups.map(group => renderPlanGroup(group, ctx)).join('') + orphan;
  if (!body) {
    return `<p class="ppl-empty mut">${esc(trProject(language, 'Список модулей пуст.', 'Module list is empty.'))}</p>`;
  }
  const readiness = plan.readiness && typeof plan.readiness === 'object' ? plan.readiness : null;
  const totals = plan.totals && typeof plan.totals === 'object' ? plan.totals : {};
  const v = readiness?.verified ?? totals.verified;
  const w = readiness?.written ?? totals.written;
  const totalBar = moduleBarModel(w, v, language);
  const source =
    readiness?.source === 'standards'
      ? trProject(language, 'стандарты', 'standards')
      : plan.source === 'evidence'
        ? trProject(language, 'по BOARD', 'from BOARD')
        : trProject(language, 'оценка', 'estimate');
  return `<header class="ppl-map-head">
    <div class="ppl-totals" data-tone="${esc(totalBar.tone)}">
      <span>${esc(trProject(language, 'Проект', 'Project'))}</span>
      <strong>${esc(totalBar.verifiedPct)}</strong>
      <span class="mut">· ${esc(trProject(language, 'написано', 'written'))} ${esc(totalBar.writtenPct)}</span>
      <span class="dim">· ${esc(source)}</span>
    </div>
  </header>
  ${renderScopeSummary(plan, ctx)}
  <div class="ppl-map">${body}</div>`;
}

/**
 * @param {Record<string, unknown>} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderScopeSummary(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const totals = plan.totals && typeof plan.totals === 'object' ? plan.totals : {};
  const modules = Array.isArray(plan.modules) ? plan.modules.filter((m) => m && !m.hidden) : [];
  let sliceCount = 0;
  let docCount = 0;
  for (const m of modules) {
    if (Array.isArray(m.slices)) sliceCount += m.slices.length;
    if (Array.isArray(m.docs)) docCount += m.docs.length;
  }
  const baseline = plan.baseline && typeof plan.baseline === 'object' ? plan.baseline : null;
  const baselineNote = baseline?.note ? String(baseline.note) : '';
  const hidden = Number(totals.hiddenCount) || 0;
  return `<aside class="ppl-scope box" aria-labelledby="ppl-scope-title">
    <h3 id="ppl-scope-title">${esc(trProject(language, 'Сколько заложено', 'Planned scope'))}</h3>
    <dl class="ppl-scope-grid">
      <div><dt>${esc(trProject(language, 'Модули', 'Modules'))}</dt><dd>${esc(String(totals.moduleCount ?? modules.length))}${hidden ? ` <span class="mut">+${hidden} ${esc(trProject(language, 'скрыто', 'hidden'))}</span>` : ''}</dd></div>
      <div><dt>${esc(trProject(language, 'Срезы', 'Slices'))}</dt><dd>${esc(String(sliceCount))}</dd></div>
      <div><dt>${esc(trProject(language, 'Документы', 'Docs'))}</dt><dd>${esc(String(docCount))}</dd></div>
      <div><dt>${esc(trProject(language, 'База', 'Baseline'))}</dt><dd>${baselineNote ? esc(baselineNote) : esc(trProject(language, 'не зафиксирована', 'not recorded'))}</dd></div>
    </dl>
    <p class="mut ppl-legend">${esc(trProject(language, 'Светлая полоса — написано в main; сплошная — уровень проверки. Пунктир — только оценка.', 'Light bar — written in main; solid — verified level. Dashed — estimate only.'))}</p>
  </aside>`;
}

export function renderLaunchTray(power, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const on = Number.isFinite(power?.on) ? power.on : 0;
  const total = Number.isFinite(power?.total) ? power.total : 0;
  const draft = Number.isFinite(ctx.draftCount) ? ctx.draftCount : 0;
  const status = trProject(
    language,
    `${on}/${total} циклов в работе · в очереди ${draft}`,
    `${on}/${total} agents running · queued ${draft}`,
  );
  const cap = launchCapacitySummary(ctx.lanes || []);
  const extra =
    cap.capTotal > 0
      ? trProject(
          language,
          `Осталось итераций сегодня: ${cap.capLeft} из ${cap.capTotal} · остановлено циклов: ${cap.stopped}`,
          `Iterations left today: ${cap.capLeft} of ${cap.capTotal} · stopped agents: ${cap.stopped}`,
        )
      : trProject(
          language,
          `Остановлено циклов: ${cap.stopped} (лимиты не заданы)`,
          `Stopped agents: ${cap.stopped} (no caps set)`,
        );
  return `<footer class="ppl-launch-tray" aria-label="${esc(trProject(language, 'Запуск циклов', 'Cycle launch'))}">
    <p class="ppl-launch-status mut">${esc(status)}</p>
    <div class="ppl-launch-actions">
      <button type="button" class="btn" data-plan-launch="add" title="${esc(trProject(language, 'W154 — позже', 'W154 — later'))}">+ ${esc(trProject(language, 'В запуск', 'Add to run'))}</button>
      <button type="button" class="btn" data-plan-launch="prepare" disabled>${esc(trProject(language, 'Подготовить', 'Prepare'))}</button>
      <button type="button" class="btn pri" data-plan-launch="start">${esc(trProject(language, 'Запустить', 'Start'))}</button>
    </div>
    <p class="ppl-launch-extra mut">${esc(extra)}</p>
  </footer>`;
}

/**
 * @param {Array<Record<string, unknown>>} rows
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderTasksNow(rows, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!rows.length) {
    return `<p class="mut">${esc(trProject(language, 'Нет задач в выбранном фильтре.', 'No tasks for this filter.'))}</p>`;
  }
  const list = rows
    .slice(0, 12)
    .map((r) => {
      const mod =
        r.moduleTitle != null
          ? `<span class="ppl-task-mod">${esc(String(r.moduleTitle))}</span>`
          : `<span class="mut">—</span>`;
      const who =
        r.lane != null
          ? `<span class="ppl-task-lane">${esc(String(r.lane))}</span>`
          : r.kind === 'decision'
            ? `<span class="ppl-task-lane">${esc(trProject(language, 'Решение', 'Decision'))}</span>`
            : `<span class="mut">${esc(trProject(language, 'очередь', 'queue'))}</span>`;
      const meta = [r.vendor, r.model].filter(Boolean).join(' · ');
      return `<li class="ppl-task" data-task-kind="${esc(String(r.kind))}">
        <div class="ppl-task-top"><strong>${esc(String(r.id))}</strong> ${mod}</div>
        <p class="ppl-task-text" data-user-content>${esc(String(r.text))}</p>
        <p class="ppl-task-meta mut">${who}${meta ? ` · ${esc(meta)}` : ''}</p>
      </li>`;
    })
    .join('');
  return `<ul class="ppl-task-list">${list}</ul>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   plan: unknown,
 *   power: unknown,
 *   loading?: boolean,
 *   taskFilter?: string,
 *   projectStatus?: { tasks?: Record<string, string>, decisions?: unknown[], queue?: unknown, waiting?: unknown },
 *   lanes?: unknown[],
 * }} ctx
 */
export function renderPlanLaunchPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const filter = ctx.taskFilter === 'owner' || ctx.taskFilter === 'today' ? ctx.taskFilter : 'all';
  const filters = ['owner', 'all', 'today'].map((id) => {
    const labels = {
      owner: trProject(language, 'Ждёт меня', 'Waiting on me'),
      all: trProject(language, 'Все', 'All'),
      today: trProject(language, '★ Сегодня', '★ Today'),
    };
    const on = id === filter ? ' on' : '';
    return `<button type="button" class="ppl-filter${on}" data-plan-filter="${esc(id)}">${esc(labels[id])}</button>`;
  });
  const ps = ctx.projectStatus || {};
  const taskRows = filterProjectTaskRows(
    buildProjectTaskRows({
      tasks: ps.tasks || {},
      lanes: ctx.lanes || [],
      decisions: Array.isArray(ps.decisions) ? ps.decisions : [],
      plan: ctx.plan && typeof ctx.plan === 'object' ? ctx.plan : null,
    }),
    filter,
  );
  const map = ctx.loading
    ? `<p class="ppl-empty mut">${esc(trProject(language, 'Загружаю план…', 'Loading plan…'))}</p>`
    : renderPlanMap(ctx.plan, { esc, language });
  return `<section class="ppl-panel-body" data-project-part="plan-launch">
    <div class="ppl-filters" role="group" aria-label="${esc(trProject(language, 'Фильтр задач', 'Task filter'))}">${filters.join('')}</div>
    <div class="ppl-now box">
      <h3>${esc(trProject(language, 'Задачи сейчас', 'Tasks now'))}</h3>
      ${renderTasksNow(taskRows, { esc, language })}
    </div>
    ${ctx.loading || ctx.navV2 ? '' : renderProjectModulesDashboard(ctx.plan, { esc, language })}
    <h3 class="ppl-section-title">${esc(trProject(language, 'Карта модулей', 'Module map'))}</h3>
    ${map}
    ${ctx.navV2 ? '' : renderLaunchTray(ctx.power || {}, { esc, language, draftCount: 0, lanes: ctx.lanes })}
  </section>`;
}

function powerClass(power) {
  const p = String(power ?? '').toLowerCase();
  if (p === 'on' || p === 'stopping') return 'on';
  if (p === 'stuck' || p === 'down') return 'bad';
  if (p === 'hold') return 'warn';
  return 'off';
}

/**
 * @param {{
 *   n: number,
 *   lane?: string,
 *   vendor?: string,
 *   model?: string,
 *   state?: string,
 *   stateLabel?: string,
 *   power?: string,
 *   cap?: number | null,
 *   capUsed?: number | null,
 *   taskItem?: string,
 *   taskLabel?: string,
 * }} lane
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderProjectCycleRow(lane, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const n = Number(lane?.n);
  if (!Number.isFinite(n)) return '';
  const pwr = powerClass(lane.power);
  const cap =
    lane.cap != null && Number.isFinite(lane.cap)
      ? `${lane.capUsed ?? 0}/${lane.cap}`
      : trProject(language, '—', '—');
  const task = lane.taskItem
    ? `<span class="k">${esc(lane.taskLabel || '')}</span> <span data-user-content>${esc(lane.taskItem)}</span>`
    : '';
  const note = task || `<span class="mut">${esc(lane.stateLabel || lane.state || '')}</span>`;
  return `<article class="ppl-cycle ppl-cycle--${esc(pwr)}">
    <button type="button" class="ppl-cycle-power" data-tog="${esc(String(n))}" title="${esc(trProject(language, 'Запуск / остановка', 'Start / stop'))}"><span class="lamp"></span></button>
    <div class="ppl-cycle-main">
      <span class="ppl-cycle-n">№${esc(String(n))}</span>
      <b class="ppl-cycle-lane" data-user-content>${esc(String(lane.lane || ''))}</b>
      <span class="ppl-cycle-meta mut">${esc([lane.vendor, lane.model].filter(Boolean).join(' · '))}</span>
    </div>
    <div class="ppl-cycle-now">${note}</div>
    <div class="ppl-cycle-cap" title="${esc(trProject(language, 'Итерации сегодня', 'Iterations today'))}">${esc(cap)}</div>
    <button type="button" class="btn ppl-cycle-open" data-lane-open="${esc(String(n))}">${esc(trProject(language, 'Окно', 'Open'))}</button>
  </article>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projectKey?: string,
 *   lanes?: unknown[],
 * }} ctx
 */
/**
 * @param {{ level?: string, who?: string, text?: string, action?: string | null, n?: number | null }} item
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
function renderAlertRow(item, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const act = String(item.action || '');
  const n = item.n;
  let btn = '';
  if (act === 'restart' && n != null) {
    btn = `<button type="button" class="btn st" data-act="restart" data-n="${esc(String(n))}">${esc(trProject(language, '⟳ Перезапустить', '⟳ Restart'))}</button>`;
  } else if (act === 'start' && n != null) {
    btn = `<button type="button" class="btn go" data-act="start" data-n="${esc(String(n))}">${esc(trProject(language, '▶ Запустить', '▶ Start'))}</button>`;
  } else if (act === 'log' && n != null) {
    btn = `<button type="button" class="btn" data-act="log" data-n="${esc(String(n))}">${esc(trProject(language, 'Последняя итерация', 'Last iteration'))}</button>`;
  } else if (act === 'dedupe' && n != null) {
    btn = `<button type="button" class="btn st" data-act="dedupe" data-n="${esc(String(n))}">${esc(trProject(language, 'Убрать лишние копии', 'Remove duplicates'))}</button>`;
  }
  return `<div class="arow"><span class="lv ${esc(String(item.level || 'orange'))}"></span><span class="who">${esc(String(item.who || ''))}</span><span class="txt">${esc(String(item.text || ''))}</span>${btn}</div>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projectKey?: string,
 *   attention?: unknown[],
 *   monitorAvailability?: { alerts?: string, guard?: string },
 *   guardEvents?: unknown[],
 *   guardMeta?: { dups?: number[], burstIters?: number, burstMin?: number, repeatSame?: number, capMax?: number, capConfirm?: number },
 * }} ctx
 */
export function renderProjectAlertsPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const all = Array.isArray(ctx.attention) ? ctx.attention : [];
  const at = all.filter((a) => a && a.level !== 'gray');
  const off = all.filter((a) => a && a.level === 'gray');
  const ev = Array.isArray(ctx.guardEvents) ? ctx.guardEvents : [];
  const g = ctx.guardMeta || {};
  const body =
    (at.length
      ? `<div class="box alr"><h3>${esc(trProject(language, `Тревоги: ${at.length}`, `Alerts: ${at.length}`))}</h3>${at.map((row) => renderAlertRow(row, ctx)).join('')}</div>`
      : ctx.monitorAvailability?.alerts === 'unavailable' || (ctx.navV2 && !Array.isArray(ctx.attention))
        ? `<div class="box mut">${esc(trProject(language, 'Данные о тревогах проекта недоступны.', 'Project alert data is unavailable.'))}</div>`
        : `<div class="box okline">✓ ${esc(trProject(language, 'Тревог нет — циклы проекта в норме', 'No alerts — project agents are healthy'))}</div>`) +
    (off.length
      ? `<div class="box"><h3>${esc(trProject(language, `Выключено вручную: ${off.length}`, `Manually off: ${off.length}`))}</h3>${off.map((row) => renderAlertRow(row, ctx)).join('')}</div>`
      : '');
  const guardHint = trProject(
    language,
    `Второй запуск одного цикла запрещён${g.dups?.length ? ` — дубли: ${g.dups.map((n) => '№' + n).join(', ')}` : ''}; ${g.burstIters || 6} ит. за ${g.burstMin || 30} мин без результата или ${g.repeatSame || 4} одинаковых подряд → AUTO-STOP; лимит с табло не выше ${g.capMax || 200}, выше ${g.capConfirm || 100} — переспрос.`,
    `Duplicate agent launches are blocked${g.dups?.length ? ` — duplicates: ${g.dups.map((n) => '#' + n).join(', ')}` : ''}; ${g.burstIters || 6} iters in ${g.burstMin || 30} min without output or ${g.repeatSame || 4} identical in a row → AUTO-STOP; board cap max ${g.capMax || 200}, above ${g.capConfirm || 100} needs confirm.`,
  );
  const guardBody = ev.length
    ? ev.map((e) => renderAlertRow({ level: 'orange', who: `${e.t ? String(e.t) : ''} · №${e.n} ${e.project || ''} · ${e.lane || ''}`, text: e.text, action: 'start', n: e.n }, ctx)).join('')
    : `<div class="mut" style="font-size:12px">${esc(ctx.monitorAvailability?.guard === 'unavailable' || (ctx.navV2 && !Array.isArray(ctx.guardEvents))
      ? trProject(language, 'Данные журнала защиты недоступны.', 'Safeguard log data is unavailable.')
      : trProject(language, 'Срабатываний защиты по этому проекту не было.', 'No guard trips for this project.'))}</div>`;
  const guardBox = `<div class="box"><h3>${esc(trProject(language, 'Защита от дурака', 'Safety guard'))}</h3><p class="mut" style="font-size:12.5px;line-height:1.55;margin-bottom:6px">${esc(guardHint)}</p>${guardBody}</div>`;
  return `<section class="ppl-panel-body ppl-alerts-defense" data-project-part="alerts">
    <p class="mut">${esc(trProject(language, 'Только тревоги и HOLD этого проекта. Общие тревоги «Компьютер» — в настройках и на главной.', 'Alerts for this project only. Machine-wide items stay on Home and in settings.'))}</p>
    <div class="service-alerts-grid ppl-alerts-defense-grid" role="region" aria-label="${esc(trProject(language, 'Тревоги и защита', 'Alerts and safeguards'))}">
      <div class="service-alerts-col service-alerts-col--alerts">
        <h2 class="service-col-title">${esc(trProject(language, 'Тревоги', 'Alerts'))}</h2>
        ${body}
      </div>
      <div class="service-alerts-col service-alerts-col--guard">
        <h2 class="service-col-title">${esc(trProject(language, 'Защита', 'Safeguards'))}</h2>
        ${guardBox}
      </div>
    </div>
  </section>`;
}

/**
 * @param {Record<string, unknown> | null | undefined} status
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
function renderProjectBriefBlock(status, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!status || typeof status !== 'object') {
    return `<div class="project-brief"><div class="brief-item"><span class="lb">${esc(trProject(language, 'Статус', 'Status'))}</span><div class="tx mut">${esc(trProject(language, 'Ещё не заполнен архитектором', 'Not filled by architect yet'))}</div></div></div>`;
  }
  const entries = [
    [trProject(language, 'Блокер', 'Blocker'), status.blocker, 'blocker'],
    [trProject(language, 'Дальше', 'Next'), status.nextStep, ''],
  ].filter(([, value]) => value);
  if (!entries.length) return '';
  return `<div class="project-brief">${entries
    .map(([label, value, cls]) => `<div class="brief-item ${esc(String(cls))}"><span class="lb">${esc(String(label))}</span><div class="tx" data-user-content>${esc(String(value))}</div></div>`)
    .join('')}</div>`;
}

/**
 * @param {Record<string, unknown> | null | undefined} status
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en', hm?: (t: unknown) => string }} ctx
 */
function renderProjectNewsBlock(status, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const hm = typeof ctx.hm === 'function' ? ctx.hm : () => '';
  const list = status && Array.isArray(status.whatsNew) ? status.whatsNew : [];
  if (!list.length) return '';
  return `<div class="wn"><h5>${esc(trProject(language, 'Что нового для тебя', 'What’s new for you'))}</h5>${list
    .slice(0, 5)
    .map((w) => {
      const where = w.where && !['—', '-'].includes(String(w.where).trim()) ? String(w.where) : '';
      const at = w.at ? ` · ${hm(Date.parse(String(w.at)))}` : '';
      return `<span class="rc">${esc(String(w.rc || ''))}${at}</span><span class="tx" data-user-content title="${esc(String(w.text || ''))}">${esc(String(w.text || ''))}${where ? ` <i>· ${esc(trProject(language, 'где', 'where'))}: ${esc(where)}</i>` : ''}</span>`;
    })
    .join('')}</div>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projectKey?: string,
 *   projectName?: string,
 *   projectStatus?: Record<string, unknown> | null,
 *   projectRecord?: { ageMin?: number } | null,
 *   power?: { lamp?: string, on?: number, total?: number } | null,
 *   lanes?: unknown[],
 *   feed?: unknown[],
 *   monitorAvailability?: { reviews?: string },
 *   hm?: (t: unknown) => string,
 * }} ctx
 */
export function renderProjectReviewsPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const status = ctx.projectStatus && typeof ctx.projectStatus === 'object' ? ctx.projectStatus : null;
  const pipeline = status?.pipeline && typeof status.pipeline === 'object' ? status.pipeline : {};
  const keys = [
    ['inReview', trProject(language, 'на ревью', 'in review')],
    ['needsFix', trProject(language, 'на доработке', 'needs fix')],
    ['readyNotReleased', trProject(language, 'готово к выпуску', 'ready not released')],
    ['released24h', trProject(language, 'выпущено за 24 ч', 'released 24h')],
    ['verifiedByOwner', trProject(language, 'проверено тобой', 'verified by you')],
  ].filter(([key]) => pipeline[key] != null);
  const pipelineHtml = keys.length
    ? `<div class="project-pipeline">${keys.map(([key, label]) => `<span class="pipeline-item">${esc(label)}<b>${esc(String(pipeline[key]))}</b></span>`).join('')}</div>`
    : '';
  const feed = Array.isArray(ctx.feed) ? ctx.feed : [];
  const reviewTypes = new Set(['REVIEW', 'POSTREVIEW', 'RELEASE']);
  const recent = feed.filter((e) => e && reviewTypes.has(String(e.type))).slice(0, 12);
  const feedHtml = recent.length
    ? `<div class="ppl-review-feed">${recent
        .map(
          (e) => `<div class="ev"><span class="t">${esc(ctx.hm ? ctx.hm(e.t) : '')}</span><span class="w" data-user-content>${esc(String(e.lane || ''))}</span><span class="ex"><span class="k ${esc(String(e.type))}">${esc(String(e.label || e.type))}</span> <span data-user-content>${esc(String(e.text || ''))}</span></span></div>`,
        )
        .join('')}</div>`
    : `<p class="mut">${esc(ctx.monitorAvailability?.reviews === 'unavailable' || (ctx.navV2 && !Array.isArray(ctx.feed))
      ? trProject(language, 'Лента ревью проекта недоступна.', 'The project review feed is unavailable.')
      : trProject(language, 'Записей ревью и выпусков по проекту пока нет в ленте.', 'No review or release events for this project in the feed yet.'))}</p>`;
  const lanes = Array.isArray(ctx.lanes) ? ctx.lanes : [];
  const cycleHint =
    lanes.length > 0
      ? `<div class="ppl-reviews-cycles"><button type="button" class="btn" data-project-sub="cycles">${esc(trProject(language, 'Циклы проекта', 'Project agents'))}</button><button type="button" class="btn" data-go="lanes">${esc(trProject(language, 'Все карточки', 'All cards'))}</button></div>`
      : '';
  const age =
    ctx.projectRecord?.ageMin != null
      ? `<span class="age mut">${esc(trProject(language, `Статус ${ctx.projectRecord.ageMin} мин назад`, `Status ${ctx.projectRecord.ageMin} min ago`))}</span>`
      : '';
  return `<section class="ppl-panel-body" data-project-part="reviews">
    <p class="mut">${esc(trProject(language, 'Сводка по одному проекту. Полный список циклов — «Работы» в боковом меню табло.', 'Single-project summary. Full agent grid — «Works» in the dashboard sidebar.'))}</p>
    ${age}
    ${pipelineHtml}
    ${renderProjectBriefBlock(status, ctx)}
    ${renderProjectNewsBlock(status, { ...ctx, hm: ctx.hm })}
    <h3>${esc(trProject(language, 'Ревью и выпуски', 'Reviews & releases'))}</h3>
    ${feedHtml}
    ${cycleHint}
  </section>`;
}

export function renderProjectCyclesPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const lanes = Array.isArray(ctx.lanes) ? ctx.lanes : [];
  const key = String(ctx.projectKey || '');
  const full = typeof ctx.renderCycleCard === 'function';
  const list = lanes.length
    ? `<div class="${full ? 'ppl-cycle-cards' : 'ppl-cycle-list'}">${lanes.map(lane => {
        if (!full) return renderProjectCycleRow(lane, ctx);
        const module = lane.taskItem ? buildProjectTaskRows({ lanes: [lane], plan: ctx.plan })[0] : null;
        const moduleLabel = module?.moduleTitle || '';
        return `<div class="ppl-cycle-card">${ctx.renderCycleCard(lane)}${moduleLabel
          ? `<p class="mut">${esc(trProject(language, 'Модуль', 'Module'))} · ${esc(moduleLabel)}</p>`
          : ''}</div>`;
      }).join('')}</div>`
    : `<p class="ppl-empty mut">${esc(trProject(language, 'У этого проекта пока нет циклов.', 'This project has no agents yet.'))}</p>`;
  return `<section class="ppl-panel-body ppl-cycles" data-project-part="cycles">
    <div class="ppl-cycle-toolbar"><h3>${esc(trProject(language, 'Циклы проекта', 'Project agents'))}</h3>
      <button type="button" class="btn pri" data-project-action="cycle" data-project-key="${esc(key)}">${esc(trProject(language, 'Добавить цикл', 'Add agent'))}</button>
    </div>
    ${list}
  </section>`;
}


/**
 * @param {string} subsectionId
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en', moduleId?: string }} ctx
 */
/**
 * @param {Record<string, unknown> | null} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderDocsPanel(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const mapDocs = Array.isArray(plan?.mapDocs) ? plan.mapDocs : [];
  const hot = Array.isArray(plan?.hotFiles) ? plan.hotFiles : [];
  const mapList = mapDocs.length
    ? `<ul class="ppl-doc-list">${mapDocs.map((p) => `<li><code data-user-content>${esc(String(p))}</code></li>`).join('')}</ul>`
    : `<p class="mut">${esc(trProject(language, 'Карта в lanes.json (mapDocs) не задана.', 'No mapDocs in lanes.json.'))}</p>`;
  const hotList = hot.length
    ? `<ul class="ppl-doc-list">${hot.map((p) => `<li><code>${esc(String(p))}</code></li>`).join('')}</ul>`
    : '';
  return `<section class="ppl-panel-body" data-project-part="docs">
    <h3>${esc(trProject(language, 'Карта и Obsidian', 'Map & vault'))}</h3>
    ${mapList}
    ${hot.length ? `<h4>${esc(trProject(language, 'Горячие файлы (merge)', 'Hot files (merge)'))}</h4>${hotList}` : ''}
    <p class="mut">${esc(trProject(language, 'Открытие файлов — в проводнике или Obsidian. Скелет vault на диске позже.', 'Open files in Explorer or Obsidian. Vault skeleton deploy later.'))}</p>
  </section>`;
}

/**
 * @param {Record<string, unknown> | null} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderPlanJournalPanel(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const ch = plan?.changes && typeof plan.changes === 'object' ? plan.changes : null;
  const hist = plan?.history && typeof plan.history === 'object' ? plan.history : null;
  const status = !ch?.present
    ? trProject(language, 'Файл modules-changes.jsonl ещё не создан.', 'modules-changes.jsonl not created yet.')
    : trProject(
        language,
        `Записей: ${ch.lines ?? 0}${ch.badLines ? ` · битых строк: ${ch.badLines}` : ''}`,
        `Entries: ${ch.lines ?? 0}${ch.badLines ? ` · bad lines: ${ch.badLines}` : ''}`,
      );
  const histText = hist?.present
    ? trProject(language, `Снимков: ${hist.lines ?? 0}`, `Snapshots: ${hist.lines ?? 0}`)
    : trProject(language, 'modules-history.jsonl пишет только табло.', 'modules-history.jsonl is board-only.');
  return `<section class="ppl-panel-body" data-project-part="plan-journal">
    <h3>${esc(trProject(language, 'Журнал изменений плана', 'Plan change log'))}</h3>
    <p>${esc(status)}</p>
    <p class="mut">${esc(histText)}</p>
  </section>`;
}

/**
 * @param {Record<string, unknown> | null} plan
 * @param {string | null | undefined} moduleId
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderModuleCardPanel(plan, moduleId, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const mod = findPlanModule(plan, moduleId);
  const returnPanel = ctx.navV2 ? 'modules' : 'plan';
  if (!mod) {
    return `<section class="ppl-panel-body ppl-overlay-stub" data-project-part="module-card">
      <p class="mut">${esc(trProject(language, 'Выбери модуль на карте.', 'Pick a module on the map.'))}</p>
      <button type="button" class="btn" data-project-sub="${returnPanel}">${esc(trProject(language, 'К плану', 'Back to plan'))}</button>
    </section>`;
  }
  const bar = moduleBarModel(mod.written, mod.verified, language);
  const moduleIdText = String(mod.id);
  const rows = buildProjectTaskRows({ tasks: ctx.projectStatus?.status?.tasks || ctx.projectStatus?.tasks || {}, lanes: ctx.lanes, plan });
  const tasks = rows.filter(row => row.moduleId === moduleIdText);
  const evidence = Array.isArray(mod.sliceEvidence) ? mod.sliceEvidence : [];
  const evidenceLabels = {
    0: ['В плане', 'Planned'], 10: ['В работе', 'In progress'], 25: ['На ревью', 'In review'],
    50: ['В main', 'In main'], 75: ['Проверено', 'Verified'], 100: ['Принято владельцем', 'Accepted by owner'],
  };
  const evidenceList = evidence.length
    ? `<ul>${evidence.map(item => {
        const label = evidenceLabels[item.level] || [String(item.level), String(item.level)];
        return `<li><code>${esc(item.sliceId)}</code> · ${esc(trProject(language, ...label))}</li>`;
      }).join('')}</ul>`
    : `<p class="mut">${esc(trProject(language, 'Подтверждения по срезам ещё не записаны.', 'No slice evidence has been recorded.'))}</p>`;
  const sliceList = Array.isArray(mod.slices) && mod.slices.length
    ? `<p><code>${esc(mod.slices.join(', '))}</code></p>`
    : `<p class="mut">${esc(trProject(language, 'Срезы пока не заданы.', 'No slices have been defined.'))}</p>`;
  const documents = Array.isArray(mod.docs) && mod.docs.length
    ? `<ul>${mod.docs.map(doc => `<li>${ctx.projectKey
      ? `<button class="btn" type="button" data-project-module-doc="${esc(String(doc))}">${esc(String(doc))}</button>`
      : `<code>${esc(String(doc))}</code>`}</li>`).join('')}</ul>`
    : `<p class="mut">${esc(trProject(language, 'Документы пока не привязаны.', 'No documents are linked.'))}</p>`;
  const taskList = tasks.length
    ? `<ul>${tasks.map(row => `<li><b>${esc(row.id)}</b>${row.text && row.text !== row.id ? ` · ${esc(row.text)}` : ''}${row.lane ? ` · ${esc(row.lane)}` : ''}</li>`).join('')}</ul>`
    : `<p class="mut">${esc(trProject(language, 'В очереди проекта задач для модуля нет.', 'The project queue has no tasks for this module.'))}</p>`;
  const details = `<div class="ppl-module-details">
    ${mod.description ? `<section><h4>${esc(trProject(language, 'Назначение', 'Purpose'))}</h4><p data-user-content>${esc(mod.description)}</p></section>` : ''}
    <section><h4>${esc(trProject(language, 'Состав модуля', 'Scope'))}</h4>${sliceList}</section>
    <section><h4>${esc(trProject(language, 'Что сделано и проверено', 'Implementation and acceptance'))}</h4>${evidenceList}</section>
    <section><h4>${esc(trProject(language, 'Следующий шаг и задачи', 'Next step and tasks'))}</h4>
      ${mod.nextStep ? `<p data-user-content>${esc(mod.nextStep)}</p>` : ''}
      ${taskList}
      ${ctx.projectKey ? `<button type="button" class="btn pri" data-project-action="cycle" data-project-key="${esc(ctx.projectKey)}" data-project-module="${esc(moduleIdText)}">${esc(trProject(language, 'Добавить цикл для модуля', 'Add agent for this module'))}</button>` : ''}
    </section>
    <section><h4>${esc(trProject(language, 'Документы модуля', 'Module docs'))}</h4>${documents}</section>
  </div>`;
  return `<section class="ppl-panel-body ppl-module-card" data-project-part="module-card">
    <button type="button" class="btn ppl-back" data-project-sub="${returnPanel}">← ${esc(trProject(language, 'План', 'Plan'))}</button>
    <header class="ppl-module-card-head">
      <h3 data-user-content>${esc(String(mod.title))}</h3>
      <p class="mut">${esc([mod.groupTitle, mod.weight, mod.phase].filter(Boolean).join(' · '))}</p>
    </header>
  <div class="ppl-bars ppl-bars-lg" data-tone="${esc(bar.tone)}">
      <span class="ppl-bar ppl-bar-written${mod.dataState === 'estimate' ? ' ppl-bar--estimate' : ''}"><i style="width:${bar.written != null ? Math.max(0, Math.min(100, bar.written)) : 0}%"></i></span>
      <span class="ppl-bar ppl-bar-verified${mod.dataState === 'estimate' ? ' ppl-bar--estimate' : ''}"><i style="width:${bar.verified != null ? Math.max(0, Math.min(100, bar.verified)) : 0}%"></i></span>
    </div>
    <p><b>${esc(bar.verifiedPct)}</b> <span class="mut">/ ${esc(bar.writtenPct)}</span></p>
    ${details}
  </section>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   lanes?: unknown[],
 *   waiting?: Record<string, string>,
 * }} ctx
 */
export function renderExecutionPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const lanes = Array.isArray(ctx.lanes) ? ctx.lanes : [];
  const waiting = ctx.waiting && typeof ctx.waiting === 'object' ? ctx.waiting : {};
  const rows = lanes
    .map((l) => {
      const cap =
        l.cap != null
          ? `${l.capUsed ?? 0}/${l.cap}`
          : trProject(language, 'без лимита', 'no cap');
      return `<tr>
        <td>№${esc(String(l.n))}</td>
        <td data-user-content>${esc(String(l.lane || ''))}</td>
        <td>${esc(String(l.model || l.vendor || ''))}</td>
        <td>${esc(String(l.stateLabel || l.state || ''))}</td>
        <td><code>${esc(cap)}</code></td>
        <td><button type="button" class="btn sm" data-tog="${esc(String(l.n))}">⏻</button></td>
      </tr>`;
    })
    .join('');
  const waitList = Object.entries(waiting)
    .map(([k, v]) => `<li><b>${esc(k)}</b>: <span data-user-content>${esc(String(v))}</span></li>`)
    .join('');
  return `<section class="ppl-panel-body" data-project-part="execution">
    <p class="mut">${esc(trProject(language, 'Дневные лимиты и питание циклов проекта. Смена модели — в настройках цикла (карточка).', 'Daily caps and agent power for this project.'))}</p>
    <div class="ppl-table-wrap"><table class="ppl-table"><thead><tr>
      <th>#</th><th>${esc(trProject(language, 'Цикл', 'Agent'))}</th><th>${esc(trProject(language, 'Модель', 'Model'))}</th><th>${esc(trProject(language, 'Состояние', 'State'))}</th><th>cap</th><th></th>
    </tr></thead><tbody>${rows || `<tr><td colspan="6" class="mut">${esc(trProject(language, 'Нет циклов', 'No agents'))}</td></tr>`}</tbody></table></div>
    ${waitList ? `<h4>${esc(trProject(language, 'Ожидание', 'Waiting'))}</h4><ul class="ppl-wait-list">${waitList}</ul>` : ''}
  </section>`;
}

export const DEFAULT_BOARD_SORT = 'level';

/** @param {unknown} raw */
export function normalizeBoardFilter(raw) {
  const out = { level: null, main: null, source: null, module: null };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(out)) {
    const v = /** @type {Record<string, unknown>} */ (raw)[key];
    if (v != null && String(v).trim() !== '') out[key] = String(v);
  }
  return out;
}

/** @param {Record<string, unknown> | null | undefined} plan */
export function collectBoardRows(plan) {
  if (!plan || plan.state !== 'ok') return [];
  const rows = [];
  for (const g of plan.groups || []) {
    for (const m of g.modules || []) {
      if (!m || m.hidden) continue;
      const id = String(m.id ?? m.title ?? '').trim();
      rows.push({
        id,
        title: String(m.title ?? id),
        verified: m.verified,
        written: m.written,
        source: String(m.dataState || 'unknown'),
      });
    }
  }
  return rows;
}

/**
 * @param {ReturnType<typeof collectBoardRows>} items
 * @param {ReturnType<typeof normalizeBoardFilter>} filter
 */
export function applyBoardFilters(items, filter) {
  const f = normalizeBoardFilter(filter);
  return items.filter((row) => {
    if (f.module && row.id !== f.module && row.title !== f.module) return false;
    if (f.level != null && boardMetricKey(row.verified) !== f.level) return false;
    if (f.main != null && boardMetricKey(row.written) !== f.main) return false;
    if (f.source && row.source !== f.source) return false;
    return true;
  });
}

/** @param {number | null | undefined} n */
function boardMetricKey(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  return String(Math.round(Number(n)));
}

/**
 * @param {ReturnType<typeof collectBoardRows>} items
 * @param {'level' | 'alpha' | string | undefined} sort
 */
export function sortBoardRows(items, sort) {
  const rows = [...items];
  const locale = 'ru';
  if (sort === 'alpha') {
    rows.sort((a, b) => a.title.localeCompare(b.title, locale, { sensitivity: 'base' }));
    return rows;
  }
  rows.sort((a, b) => (Number(b.verified) || 0) - (Number(a.verified) || 0));
  return rows;
}

function boardCellFilterBtn(esc, dim, value, label, active) {
  const on = active ? ' ppl-board-cell--on' : '';
  return `<button type="button" class="ppl-board-cell${on}" data-board-filter="${esc(dim)}" data-board-value="${esc(value)}">${label}</button>`;
}

/**
 * @param {Record<string, unknown> | null} plan
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   boardFilter?: ReturnType<typeof normalizeBoardFilter>,
 *   boardSort?: string,
 * }} ctx
 */
export function renderBoardPanel(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  if (!plan || plan.state !== 'ok') {
    return `<section class="ppl-panel-body ppl-stub" data-project-part="board">
      <p class="mut">${esc(trProject(language, 'Нужна карта modules.json и BOARD для уровней.', 'Need modules.json and BOARD for levels.'))}</p>
    </section>`;
  }
  const source =
    plan.source === 'evidence'
      ? trProject(language, 'Уровни с BOARD', 'Levels from BOARD')
      : trProject(language, 'Только оценка', 'Estimate only');
  const filter = normalizeBoardFilter(ctx.boardFilter);
  const sort = ctx.boardSort === 'alpha' ? 'alpha' : 'level';
  const all = collectBoardRows(plan);
  const filtered = sortBoardRows(applyBoardFilters(all, filter), sort);
  const hasFilter = Object.values(filter).some(Boolean);
  const sortLevelOn = sort === 'level';
  const sortAlphaOn = sort === 'alpha';
  const toolbar = `<div class="ppl-board-toolbar" role="toolbar" aria-label="${esc(trProject(language, 'Фильтры доски', 'Board filters'))}">
    <span class="ppl-board-toolbar-label mut">${esc(trProject(language, 'Сортировка:', 'Sort:'))}</span>
    <button type="button" class="ppl-board-sort${sortLevelOn ? ' on' : ''}" data-board-sort="level" aria-pressed="${sortLevelOn}">${esc(trProject(language, 'По уровню', 'By level'))}</button>
    <button type="button" class="ppl-board-sort${sortAlphaOn ? ' on' : ''}" data-board-sort="alpha" aria-pressed="${sortAlphaOn}">${esc(trProject(language, 'А–Я', 'A–Z'))}</button>
    ${hasFilter ? `<button type="button" class="btn sm ppl-board-clear" data-board-filter-clear>${esc(trProject(language, 'Сбросить фильтры', 'Clear filters'))}</button>` : ''}
    <span class="ppl-board-count mut">${esc(trProject(language, `${filtered.length} из ${all.length}`, `${filtered.length} of ${all.length}`))}</span>
  </div>`;
  const list = filtered
    .map((m) => {
      const bar = moduleBarModel(m.written, m.verified, language);
      const levelKey = boardMetricKey(m.verified);
      const mainKey = boardMetricKey(m.written);
      return `<tr data-tone="${esc(bar.tone)}">
        <td>${boardCellFilterBtn(esc, 'module', m.id, esc(m.title), filter.module === m.id || filter.module === m.title)}</td>
        <td>${boardCellFilterBtn(esc, 'level', levelKey, esc(bar.verifiedPct), filter.level === levelKey)}</td>
        <td>${boardCellFilterBtn(esc, 'main', mainKey, esc(bar.writtenPct), filter.main === mainKey)}</td>
        <td>${boardCellFilterBtn(esc, 'source', m.source, esc(m.source), filter.source === m.source)}</td>
      </tr>`;
    })
    .join('');
  const empty = filtered.length
    ? ''
    : `<tr><td colspan="4" class="mut">${esc(trProject(language, 'Нет строк по выбранным фильтрам.', 'No rows match the filters.'))}</td></tr>`;
  return `<section class="ppl-panel-body ppl-board" data-project-part="board">
    <p class="mut">${esc(source)}${plan.updated ? ` · ${esc(String(plan.updated))}` : ''}</p>
    ${toolbar}
    <div class="ppl-table-wrap"><table class="ppl-table ppl-board-table"><thead><tr>
      <th>${esc(trProject(language, 'Модуль', 'Module'))}</th>
      <th>${esc(trProject(language, 'Уровень', 'Level'))}</th>
      <th>${esc(trProject(language, 'В main', 'In main'))}</th>
      <th>${esc(trProject(language, 'Источник', 'Source'))}</th>
    </tr></thead><tbody>${list || empty}</tbody></table></div>
  </section>`;
}

/**
 * Merge-to-main panel: integrator window, local build, tests, cleanup, git helpers.
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en', projectKey?: string, integrOutput?: string | null }} ctx
 */
export function renderProjectMergePanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const out = String(ctx.integrOutput ?? '').trim();
  const idle = trProject(
    language,
    'Нажми «Статус git» — увидишь ветку, мусор на диске и оценку уборки.',
    'Press “Git status” to see branch, debris size, and cleanup estimate.',
  );
  const buttons = [
    ['merge-open', 'pri', trProject(language, 'Залить в main', 'Merge to main')],
    ['build-local', '', trProject(language, 'Локальная сборка', 'Local build')],
    ['build', '', trProject(language, 'Собрать', 'Build')],
    ['test', '', trProject(language, 'Тесты', 'Tests')],
    ['cleanup', 'warn', trProject(language, 'Уборка мусора', 'Clean debris')],
    ['status', '', trProject(language, 'Статус git', 'Git status')],
    ['branch', '', trProject(language, 'Новая ветка', 'New branch')],
    ['commit', '', trProject(language, 'Коммит', 'Commit')],
    ['rollback', '', trProject(language, 'Точка отката', 'Rollback point')],
  ]
    .map(([id, tone, label]) => {
      const cls = tone ? `btn ${tone}` : 'btn';
      return `<button type="button" class="${cls}" data-project-integr="${esc(id)}">${esc(label)}</button>`;
    })
    .join('');
  return `<section class="ppl-panel-body ppl-merge" data-project-part="merge">
    <header class="ppl-merge-head">
      <h3>${esc(trProject(language, 'Приёмка в main', 'Merge to main'))}</h3>
      <p class="mut">${esc(trProject(language, 'Сборка и тесты на этом компьютере; push в origin с табло не делаем. «Залить» — строка в BOARD для лейна интегратора.', 'Build and test on this machine; no push from the board. Merge adds a BOARD line for the integrator lane.'))}</p>
    </header>
    <div class="ppl-merge-toolbar" role="toolbar" aria-label="${esc(trProject(language, 'Действия приёмки', 'Merge actions'))}">${buttons}</div>
    <p class="settings-note ppl-merge-cleanup-hint">${esc(trProject(language, 'Уборка удаляет: .worktrees, worktrees, _to_delete, .tmp и node_modules внутри .worktrees. Исходники, .git и .dispatch не трогаем.', 'Cleanup removes: .worktrees, worktrees, _to_delete, .tmp, and node_modules inside .worktrees. Source, .git, and .dispatch stay.'))}</p>
    <pre class="ppl-merge-output" data-project-integr-out role="status" aria-live="polite">${esc(out || idle)}</pre>
  </section>`;
}

/**
 * @param {Record<string, unknown> | null | undefined} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderProjectStandardsPanel(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const st = plan && typeof plan === 'object' ? plan.standards : null;
  const items = st && Array.isArray(st.items) ? st.items : [];
  const pct = st?.percent != null && Number.isFinite(Number(st.percent)) ? Math.round(Number(st.percent)) : null;
  const head = trProject(
    language,
    'Стартовые стандарты проекта — чек-лист каркаса, пока нет полных доказательств по срезам.',
    'Project startup standards — framework checklist until slice evidence is available.',
  );
  if (!items.length) {
    return `<section class="ppl-panel-body ppl-standards" data-project-part="standards">
      <p class="mut">${esc(head)}</p>
      <p class="mut">${esc(trProject(language, 'Нет данных плана — подключи .dispatch/modules.json.', 'No plan data — connect .dispatch/modules.json.'))}</p>
    </section>`;
  }
  const met = Number(st.met) || 0;
  const total = Number(st.total) || items.length;
  const summary =
    pct != null
      ? trProject(language, `Выполнено ${met} из ${total} · ${pct}%`, `Done ${met} of ${total} · ${pct}%`)
      : trProject(language, `Выполнено ${met} из ${total}`, `Done ${met} of ${total}`);
  const rows = items
    .map((it) => {
      const label = language === 'en' ? it.label?.en || it.id : it.label?.ru || it.id;
      const mark = it.met ? '✓' : '·';
      const cls = it.met ? 'ppl-standards-row--met' : 'ppl-standards-row--open';
      return `<li class="ppl-standards-row ${cls}"><span class="ppl-standards-mark" aria-hidden="true">${mark}</span><span>${esc(String(label))}</span></li>`;
    })
    .join('');
  return `<section class="ppl-panel-body ppl-standards" data-project-part="standards">
    <p class="mut">${esc(head)}</p>
    <p class="ppl-standards-summary"><strong>${esc(summary)}</strong></p>
    <ul class="ppl-standards-list">${rows}</ul>
  </section>`;
}

const PROJECT_KNOWLEDGE_PATH = Object.freeze({
  'knowledge-prompts': 'knowledge/prompts/',
  'knowledge-skills': 'knowledge/skills/',
  'knowledge-methodologies': 'knowledge/methodologies/',
  'knowledge-owner-prompts': 'knowledge/owner-prompts/',
  'knowledge-repos': 'knowledge/repos/',
  'knowledge-stacks': 'knowledge/stacks/',
});

/**
 * @param {string} subsectionId
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderProjectKnowledgeStub(subsectionId, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const meta = projectNavItemMeta(subsectionId);
  const title = meta ? trProject(language, meta.label.ru, meta.label.en) : subsectionId;
  const folder = PROJECT_KNOWLEDGE_PATH[subsectionId] || 'knowledge/';
  const lead = trProject(
    language,
    'W159: база знаний на диске проекта. Связь с modules.json и подгрузка skills в цикл — впереди.',
    'W159: project knowledge folder on disk. Link to modules.json and skill injection — planned.',
  );
  const note = trProject(
    language,
    `Канон папки: ${folder} — владелец наполняет в планах; UI прочитает файлы, когда раздел подключат.`,
    `Canonical folder: ${folder} — owner fills in plans; UI will read files when wired.`,
  );
  const linkSubsections = new Set([
    'knowledge-repos',
    'knowledge-methodologies',
    'knowledge-stacks',
    'knowledge-prompts',
  ]);
  const previewNote = linkSubsections.has(subsectionId)
    ? trProject(
        language,
        'Ссылка HTTPS: табло подставит title за ~3 с и, для статей, краткое описание (тот же API, что в разделе «Библиотека знаний»). Карточка: url, title, description, kind.',
        'HTTPS link: the board fills title in ~3s and, for articles, a short blurb (same API as Knowledge library). Card shape: url, title, description, kind.',
      )
    : '';
  return `<section class="ppl-panel-body ppl-stub ppl-knowledge-stub" data-project-part="${esc(subsectionId)}" aria-label="${esc(title)}">
    <p class="mut ppl-stub-lead">${esc(lead)}</p>
    <p class="ppl-stub-path"><code>${esc(folder)}</code></p>
    <p class="mut">${esc(note)}</p>${previewNote ? `<p class="mut">${esc(previewNote)}</p>` : ''}
  </section>`;
}

export function renderSubsectionStub(subsectionId, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const meta = projectNavItemMeta(subsectionId);
  const title = meta ? trProject(language, meta.label.ru, meta.label.en) : subsectionId;
  if (subsectionId.startsWith('knowledge-')) {
    return renderProjectKnowledgeStub(subsectionId, ctx);
  }
  if (subsectionId === 'module-card') {
    return renderModuleCardPanel(ctx.plan || null, ctx.moduleId, ctx);
  }
  if (subsectionId === 'merge') {
    return renderProjectMergePanel(ctx);
  }
  const empty = trProject(language, 'Пока пусто — раздел на месте, данные подтянутся позже.', 'Empty for now — section is reserved; data will appear later.');
  const notes = {
    assign: trProject(
      language,
      'Назначение циклов на модули и брифы. Здесь появится связь с knowledge/skills по карте (W159). ' + empty,
      'Assign agents to modules and briefs. Link to knowledge/skills from the map (W159) will appear here. ' + empty,
    ),
    journal: trProject(language, 'Журнал событий и активности по проекту (не журнал лейна). ' + empty, 'Project activity journal (not lane log). ' + empty),
    evidence: trProject(language, 'Доказательства и GO на SHA — BOARD-2. Уровни срезов уже в API плана.', 'Evidence and GO at SHA — BOARD-2. Slice levels already in plan API.'),
    chat: trProject(
      language,
      'Чат проекта (W156): архитектор, история, окно контекста, сжатие. ' + empty,
      'Project chat (W156): architect, history, context window, compaction. ' + empty,
    ),
    terminal: trProject(
      language,
      'Встроенный терминал проекта (W155). Сначала — виджет/CLI на рабочем столе. ' + empty,
      'In-project terminal (W155). Desktop widget/CLI first. ' + empty,
    ),
    tokens: trProject(
      language,
      'Токены и лимиты по проекту — срез с табло «Токены», без отдельного пункта в меню. ' + empty,
      'Tokens and limits for this project — a slice from the board Tokens section. ' + empty,
    ),
    logs: trProject(
      language,
      'Логи циклов проекта — срез с табло «Логи». ' + empty,
      'Project agent logs — a slice from the board Logs section. ' + empty,
    ),
    archive: trProject(
      language,
      'Архивы работ по проекту — дневные итоги и выписки из раздела «Архивы» табло. ' + empty,
      'Work archives for this project — daily summaries from the board Archive section. ' + empty,
    ),
  };
  const note = notes[subsectionId] || empty;
  return `<section class="ppl-panel-body ppl-stub" data-project-part="${esc(subsectionId)}" aria-label="${esc(title)}">
    <p class="mut ppl-stub-lead">${esc(note)}</p>
  </section>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projects?: Array<{
 *     key: string,
 *     name: string,
 *     lamp?: string,
 *     on?: number,
 *     total?: number,
 *     goal?: string | null,
 *     description?: string | null,
 *     verified?: number | null,
 *     written?: number | null,
 *     planState?: string | null,
 *     openDecisions?: number,
 *     taskCount?: number,
 *     priorityTier?: string,
 *     priorityRank?: number | null,
 *   }>,
 *   viewMode?: 'grid' | 'list',
 * }} input
 */
/**
 * @param {{ priorityTier?: string, priorityRank?: number | null }} p
 */
function hubPrioritySortKey(p) {
  const rank = p?.priorityRank;
  if (rank != null && Number.isFinite(Number(rank))) return Number(rank);
  const tier = coerceProjectPriorityTier(p?.priorityTier || 'spark');
  return PROJECT_PRIORITY_DEFAULT_RANK[tier] ?? PROJECT_PRIORITY_DEFAULT_RANK.spark;
}

/** Short hub popover labels (RU). */
const HUB_PRIORITY_LABEL_RU = Object.freeze({
  idle: 'слабо',
  water: 'низко',
  spark: 'среднее',
  fire: 'высоко',
});

const HUB_PRIORITY_LABEL_EN = Object.freeze({
  idle: 'minimal',
  water: 'low',
  spark: 'medium',
  fire: 'high',
});

/**
 * Dashboard token bucket for tier icon color (`data-priority-tier` + CSS).
 * @param {'idle'|'water'|'spark'|'fire'|string} tier
 * @returns {'dim'|'water'|'warn'|'ok'}
 */
export function hubPriorityTierColor(tier) {
  const t = coerceProjectPriorityTier(tier);
  if (t === 'fire') return 'ok';
  if (t === 'spark') return 'warn';
  if (t === 'water') return 'water';
  return 'dim';
}

/**
 * @param {'idle'|'water'|'spark'|'fire'|string} tier
 */
function projectPriorityKnobIconMarkup(tier) {
  const t = coerceProjectPriorityTier(tier);
  if (t === 'fire') {
    return `<svg class="ppl-priority-slider-glyph" viewBox="0 0 16 16" focusable="false" aria-hidden="true"><path d="M8 14.2c2.1-1 3.5-2.9 3.5-5.4 0-1.8-1-3-1.7-4.2-.3.9-.9 1.6-1.6 2-.9-1-1.5-2.2-1.5-3.6 0 0-2.6 2.4-2.6 5.6 0 3.3 1.9 5.4 4.4 5.6z" fill="currentColor"/></svg>`;
  }
  if (t === 'spark') {
    return `<svg class="ppl-priority-slider-glyph" viewBox="0 0 16 16" focusable="false" aria-hidden="true"><path d="M9.2 1.2 4.4 8.6h2.9l-.9 6.2 5.8-8.4H8.4l.8-5.2z" fill="currentColor"/></svg>`;
  }
  if (t === 'water') {
    return `<svg class="ppl-priority-slider-glyph" viewBox="0 0 16 16" focusable="false" aria-hidden="true"><path d="M8 2.2s-3.6 3.8-3.6 6.8c0 2.1 1.6 3.7 3.6 3.7s3.6-1.6 3.6-3.7c0-3-3.6-6.8-3.6-6.8z" fill="currentColor"/></svg>`;
  }
  return `<svg class="ppl-priority-slider-glyph" viewBox="0 0 16 16" focusable="false" aria-hidden="true"><path d="M8 3.2v9.6M5.2 9.6 8 12.4l2.8-2.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/**
 * Popover slider + four tier labels (opened from card icon).
 * @param {'ru'|'en'} language
 * @param {(s: string) => string} esc
 */
export function renderHubPriorityPopoverContent(language, esc) {
  const max = PROJECT_PRIORITY_TIERS.length - 1;
  const label = trProject(language, 'Приоритет проекта', 'Project priority');
  const labels = PROJECT_PRIORITY_TIERS.map((tier, i) => {
    const text = language === 'en' ? HUB_PRIORITY_LABEL_EN[tier] : HUB_PRIORITY_LABEL_RU[tier];
    return `<button type="button" class="ppl-priority-popover-label" data-priority-level="${esc(String(i))}" data-priority-tier="${esc(tier)}">${esc(text)}</button>`;
  }).join('');
  const stops = PROJECT_PRIORITY_TIERS.map((_, i) => `<span class="ppl-priority-slider-stop" style="left:${(i / max) * 100}%"></span>`).join('');
  return `<div class="ppl-priority-popover-inner">
    <p class="ppl-priority-popover-title">${esc(label)}</p>
    <div class="ppl-priority-slider" role="slider" tabindex="0" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${esc(String(max))}" aria-valuenow="2" data-project-priority-slider data-project-key="" data-priority-tier="spark">
      <span class="ppl-priority-slider-track" aria-hidden="true"></span>
      <span class="ppl-priority-slider-fill" style="width:66.6667%" aria-hidden="true"></span>
      <span class="ppl-priority-slider-stops" aria-hidden="true">${stops}</span>
      <span class="ppl-priority-slider-knob" style="left:66.6667%" aria-hidden="true">${projectPriorityKnobIconMarkup('spark')}</span>
    </div>
    <div class="ppl-priority-popover-labels" role="group" aria-label="${esc(label)}">${labels}</div>
  </div>`;
}

/**
 * Compact tier icon on hub card (popover hosts the slider).
 * @param {{ key: string, priorityTier?: string, priorityRank?: number | null }} p
 * @param {'ru'|'en'} language
 * @param {(s: string) => string} esc
 */
function renderProjectPriorityField(p, language, esc) {
  const tier = coerceProjectPriorityTier(p.priorityTier || 'spark');
  const rank =
    p.priorityRank != null && Number.isFinite(Number(p.priorityRank))
      ? Math.round(Number(p.priorityRank))
      : PROJECT_PRIORITY_DEFAULT_RANK[tier];
  const level = projectPriorityTierIndex(tier);
  const label = trProject(language, 'Приоритет проекта', 'Project priority');
  const valueText = esc(projectPriorityAriaText(language, tier));
  const color = hubPriorityTierColor(tier);
  return `<div class="ppl-hub-priority-wrap" data-priority-tone="${esc(tier)}" data-priority-tier="${esc(tier)}" data-project-key="${esc(p.key)}" data-priority-rank="${esc(String(rank))}" data-priority-level="${esc(String(level))}">
    <button type="button" class="ppl-priority-icon-btn" data-priority-tone="${esc(color)}" data-priority-tier="${esc(tier)}" data-project-priority-trigger data-project-key="${esc(p.key)}" data-priority-level="${esc(String(level))}" aria-label="${esc(label)}: ${valueText}" aria-haspopup="dialog" aria-expanded="false" title="${valueText}">${projectPriorityKnobIconMarkup(tier)}</button>
  </div>`;
}

/**
 * Hub connection dot — four visual states (maps to `.ppl-conn-dot--*`).
 *
 * Mapping (inputs are assembled in `buildProjectListRows` on the board):
 * - `error` (red): agent/power lamp is red (stuck/down), or plan API returned hard `no-data` with no status.json.
 * - `unconnected` (grey): project is on the hub list but neither local folder nor GitHub/repo link is known.
 * - `warn` (yellow): only one of local/GitHub is set, status.json older than 7 days, plan still `pending`,
 *   or power lamp is amber (partial run).
 * - `connected` (green): local folder and/or GitHub link present, no error/warn signals above.
 *
 * @param {{ localConnected?: boolean, githubLinked?: boolean, inRegistry?: boolean, statusAgeMin?: number | null, planState?: string | null, lamp?: string, hasStatus?: boolean }} p
 * @returns {'connected'|'unconnected'|'warn'|'error'}
 */
export function projectConnectionState(p) {
  const lamp = String(p?.lamp || 'gray');
  const local = p?.localConnected === true;
  const github = p?.githubLinked === true;
  const linked = local || github;
  const inRegistry = p?.inRegistry !== false;
  const age = Number(p?.statusAgeMin);
  const stale = Number.isFinite(age) && age > 7 * 24 * 60;
  const planState = String(p?.planState || '');
  const hasStatus = p?.hasStatus === true;

  if (lamp === 'red') return 'error';
  if (!linked) {
    if (inRegistry || p?.inRegistry === true) return 'unconnected';
    return hasStatus ? 'warn' : 'unconnected';
  }
  if (!hasStatus && !local && github) return 'warn';
  if (planState === 'no-data' && !hasStatus) return 'error';
  if (lamp === 'amber' || stale || planState === 'pending' || (local !== github)) return 'warn';
  return 'connected';
}

/**
 * @param {{ connectionState?: string, localConnected?: boolean, githubLinked?: boolean, inRegistry?: boolean, statusAgeMin?: number | null, planState?: string | null, lamp?: string, hasStatus?: boolean }} p
 * @param {'ru'|'en'} language
 * @param {(s: string) => string} esc
 */
function renderProjectConnDot(p, language, esc) {
  const state = p.connectionState || projectConnectionState(p);
  const labels = {
    connected: trProject(language, 'Проект подключён: папка или GitHub', 'Project connected: folder or GitHub'),
    unconnected: trProject(language, 'В реестре, ещё не подключён', 'In registry, not connected yet'),
    warn: trProject(language, 'Подключение неполное или требует внимания', 'Partial or stale connection'),
    error: trProject(language, 'Проблема подключения или циклов', 'Connection or agent problem'),
  };
  const label = labels[state] || labels.unconnected;
  return `<span class="ppl-conn-dot ppl-conn-dot--${esc(state)}" data-conn-state="${esc(state)}" aria-hidden="false" aria-label="${esc(label)}" title="${esc(label)}"></span>`;
}

/**
 * @param {HTMLElement} slider
 * @param {string} tier
 * @param {number} level
 * @param {'ru'|'en'} language
 */
export function hubPrioritySliderApplyState(slider, tier, level, language) {
  const t = coerceProjectPriorityTier(tier);
  const max = PROJECT_PRIORITY_TIERS.length - 1;
  const pct = max > 0 ? (level / max) * 100 : 0;
  const rank = PROJECT_PRIORITY_DEFAULT_RANK[t];
  const key = slider.dataset.projectKey;
  slider.dataset.priorityTier = t;
  slider.setAttribute('aria-valuenow', String(level));
  slider.setAttribute('aria-valuetext', projectPriorityAriaText(language, t));
  const fill = slider.querySelector('.ppl-priority-slider-fill');
  const knob = slider.querySelector('.ppl-priority-slider-knob');
  if (fill) fill.style.width = `${pct}%`;
  if (knob) {
    knob.style.left = `${pct}%`;
    knob.innerHTML = projectPriorityKnobIconMarkup(t);
  }
  const syncWrap = (wrap) => {
    if (!wrap) return;
    wrap.dataset.priorityTone = t;
    wrap.dataset.priorityTier = t;
    wrap.dataset.priorityRank = String(rank);
    wrap.dataset.priorityLevel = String(level);
  };
  syncWrap(slider.closest('.ppl-hub-priority-wrap'));
  if (key) {
    document.querySelectorAll(`[data-project-priority-trigger][data-project-key="${key}"]`).forEach((btn) => {
      syncWrap(btn.closest('.ppl-hub-priority-wrap'));
      btn.dataset.priorityTier = t;
      btn.dataset.priorityLevel = String(level);
      btn.dataset.priorityTone = hubPriorityTierColor(t);
      const label = trProject(language, 'Приоритет проекта', 'Project priority');
      const vt = projectPriorityAriaText(language, t);
      btn.setAttribute('aria-label', `${label}: ${vt}`);
      btn.title = vt;
      btn.innerHTML = projectPriorityKnobIconMarkup(t);
    });
  }
}

/**
 * Traffic-light class for hub cycle chips (matches board `miniCls`).
 * @param {{ power?: string, state?: string }} lane
 */
export function hubCycleMiniClass(lane) {
  const l = lane || {};
  if (l.power === 'limited' || l.state === 'provider-limit') return 'm-limited';
  if (l.state === 'stuck' || l.power === 'down') return 'm-down';
  if (l.power === 'off') return 'm-off';
  if (l.power === 'stopping' || l.power === 'hold') return 'm-amber';
  return l.state === 'working' ? 'm-work' : 'm-on';
}

/**
 * Short process line for hub card (lanes.json role/description, else lane name).
 * @param {{ lane?: string, role?: string, description?: string, label?: string, taskItem?: string }} lane
 */
/** Fixed cycle slots per hub card — uniform grid on every project. */
export const HUB_CYCLE_SLOT_COUNT = 5;

export function hubLaneCycleDescription(lane) {
  const l = lane || {};
  const laneName = String(l.lane || '').trim();
  const role = String(l.role || '').trim();
  const meta = String(l.description || l.label || role || '').trim();
  if (meta && laneName) return `${laneName} — ${meta}`;
  if (meta) return meta;
  if (laneName) return laneName;
  const task = String(l.taskItem || '').trim();
  return task;
}

/** Short label under battery cell (role / task, no lane prefix). */
export function hubLaneCycleShort(lane) {
  const l = lane || {};
  const meta = String(l.description || l.label || l.role || '').trim();
  if (meta) return meta;
  const laneName = String(l.lane || '').trim();
  if (laneName) return laneName;
  return String(l.taskItem || '').trim();
}

/**
 * @param {string} lamp
 * @param {number | undefined} on
 * @param {number | undefined} total
 * @param {'ru' | 'en'} language
 */
function hubProjectLampStatusText(lamp, on, total, language) {
  const tone = ['green', 'red', 'amber', 'gray'].includes(lamp) ? lamp : 'gray';
  const labels = {
    green: trProject(language, 'Все циклы работают', 'All agents running'),
    red: trProject(language, 'Есть сбой или зависание', 'Crash or stall'),
    amber: trProject(language, 'Часть циклов не работает', 'Some agents stopped'),
    gray: trProject(language, 'Выключено', 'Stopped'),
  };
  const count =
    Number.isFinite(on) && Number.isFinite(total) && total > 0
      ? ` · ${on}/${total}`
      : '';
  return { text: (labels[tone] || labels.gray) + count, tone };
}

/**
 * @param {Array<{ n?: number, power?: string, state?: string, lane?: string, role?: string, description?: string, label?: string, vendor?: string, stateLabel?: string, taskItem?: string }>} lanes
 * @param {'ru' | 'en'} language
 * @param {(s: string) => string} esc
 */
function hubCycleSlotNumbers(lanes) {
  const byNum = new Map();
  for (const lane of Array.isArray(lanes) ? lanes : []) {
    const n = lane?.n;
    if (n == null || !Number.isFinite(Number(n))) continue;
    byNum.set(Number(n), lane);
  }
  const sorted = [...byNum.keys()].sort((a, b) => a - b);
  const slots = [];
  for (let i = 0; i < HUB_CYCLE_SLOT_COUNT; i++) slots.push(sorted[i] ?? null);
  return { byNum, slots };
}

function renderHubCardCycles(lanes, language, esc, meta = {}) {
  const total = Number(meta.total) || 0;
  const { byNum, slots } = hubCycleSlotNumbers(lanes);
  const aria = trProject(language, 'Циклы проекта', 'Project agents');
  const cells = slots
    .map((n) => {
      if (n == null) {
        return `<span class="ppl-hub-cycle-cell ppl-hub-cycle-cell--empty" aria-hidden="true"></span>`;
      }
      const lane = byNum.get(n);
      if (!lane) {
        return `<span class="ppl-hub-cycle-cell ppl-hub-cycle-cell--empty" aria-hidden="true"></span>`;
      }
      const detail = [lane.lane, lane.vendor].filter(Boolean).join(' · ');
      const state = lane.stateLabel || lane.state || '';
      const task = lane.taskItem ? ` — ${lane.taskItem}` : '';
      const hintDown =
        lane.state === 'stuck' || lane.power === 'down' || lane.power === 'off';
      const action = hintDown
        ? trProject(language, 'Нажми — запустить', 'Click to start')
        : trProject(language, 'Нажми — подробности', 'Click for details');
      const title = `№${n}${detail ? ` ${detail}` : ''}${state ? `: ${state}` : ''}${task}. ${action}`;
      return `<button type="button" class="ppl-hub-cycle-cell ml ${hubCycleMiniClass(lane)}" data-ml="${esc(String(n))}" title="${esc(title)}"><span class="ppl-hub-cycle-cell-n">${esc(String(n))}</span></button>`;
    })
    .join('');
  const descCells = slots
    .map((n) => {
      if (n == null) return `<span class="ppl-hub-cycle-desc-cell ppl-hub-cycle-desc-cell--empty" aria-hidden="true"></span>`;
      const lane = byNum.get(n);
      const text = lane ? hubLaneCycleShort(lane) : '';
      if (!text) return `<span class="ppl-hub-cycle-desc-cell ppl-hub-cycle-desc-cell--empty" aria-hidden="true"></span>`;
      return `<span class="ppl-hub-cycle-desc-cell" title="${esc(hubLaneCycleDescription(lane))}"><span class="ppl-hub-card-cycle-desc-t" data-user-content>${esc(text)}</span></span>`;
    })
    .join('');
  const emptyHint =
    !slots.some((n) => n != null) && total < 1
      ? `<p class="ppl-hub-card-cycles ppl-hub-card-cycles--empty mut" role="status">${esc(trProject(language, 'Нет агентов', 'No agents'))}</p>`
      : '';
  return `<div class="ppl-hub-card-cycles-block">
    <div class="ppl-hub-cycle-battery" role="group" aria-label="${esc(aria)}">${cells}</div>
    <div class="ppl-hub-cycle-desc-row" aria-label="${esc(trProject(language, 'Роли циклов', 'Agent roles'))}">${descCells}</div>
    ${emptyHint}
  </div>`;
}

/**
 * Hub play / pause / stop mirrors strip `data-pw` + batch: fix · pause (on lanes) · stop (soft).
 * @param {{ key: string, lamp?: string, on?: number }} p
 * @param {'ru'|'en'} language
 * @param {(s: string) => string} esc
 */
function renderProjectHubPlayButton(p, language, esc) {
  const lamp = String(p.lamp || 'gray');
  const label = trProject(language, 'Запустить циклы проекта', 'Start project agents');
  const off = lamp === 'green';
  return `<button type="button" class="ppl-hub-power g-${esc(lamp)}" data-project-hub-play data-project-key="${esc(p.key)}" aria-label="${esc(label)}" title="${esc(label)}"${off ? ' disabled' : ''}><span class="ppl-hub-power-glyph" aria-hidden="true">▶</span></button>`;
}

function renderProjectHubPauseButton(p, language, esc) {
  const lamp = String(p.lamp || 'gray');
  const on = Number(p.on) || 0;
  const label = trProject(language, 'Пауза: циклы остановятся после итерации', 'Pause: agents stop after this iteration');
  const off = on < 1 || lamp === 'gray';
  return `<button type="button" class="ppl-hub-power g-${esc(lamp)}" data-project-hub-pause data-project-key="${esc(p.key)}" aria-label="${esc(label)}" title="${esc(label)}"${off ? ' disabled' : ''}><span class="ppl-hub-power-glyph" aria-hidden="true">⏸</span></button>`;
}

function renderProjectHubStopButton(p, language, esc) {
  const lamp = String(p.lamp || 'gray');
  const on = Number(p.on) || 0;
  const label = trProject(language, 'Остановить циклы проекта', 'Stop project agents');
  const off = on < 1;
  return `<button type="button" class="ppl-hub-power g-${esc(lamp)}" data-project-hub-stop data-project-key="${esc(p.key)}" aria-label="${esc(label)}" title="${esc(label)}"${off ? ' disabled' : ''}><span class="ppl-hub-power-glyph" aria-hidden="true">■</span></button>`;
}

function renderProjectHubEditButton(p, language, esc) {
  if (!p.editable) return '';
  const label = trProject(language, 'Изменить проект', 'Edit project');
  return `<button type="button" class="ppl-hub-edit btn" data-project-edit="${esc(p.key)}" aria-label="${esc(label)}" title="${esc(label)}">${esc(trProject(language, 'Изменить', 'Edit'))}</button>`;
}

/**
 * @param {{ key: string, priorityTier?: string, priorityRank?: number | null, lamp?: string, on?: number, localConnected?: boolean, githubLinked?: boolean }} p
 * @param {'ru'|'en'} language
 * @param {(s: string) => string} esc
 */
function renderProjectHubCardActions(p, language, esc) {
  return `<div class="ppl-hub-card-actions" onclick="event.stopPropagation()" aria-label="${esc(trProject(language, 'Управление циклами', 'Agent controls'))}">
    ${renderProjectHubEditButton(p, language, esc)}
    ${renderProjectHubPlayButton(p, language, esc)}
    ${renderProjectHubPauseButton(p, language, esc)}
    ${renderProjectHubStopButton(p, language, esc)}
  </div>`;
}

/** Registry folder path for hub card (full path in title). */
function hubCardFolderPath(p) {
  return String(p.folderPath || p.folder || p.rootPath || p.path || '').trim();
}

/** Short repo label for card face; full remote in title. */
export function hubCardRepoDisplay(repository) {
  const full = String(repository || '').trim();
  if (!full) return { short: '', full: '' };
  const gh = full.match(/github\.com[/:]([^/?\s#]+\/[^/?\s#]+)/i);
  if (gh) {
    const short = gh[1].replace(/\.git$/i, '');
    return { short, full };
  }
  const ssh = full.match(/@[^:]+:([^/\s]+\/[^/\s]+)/);
  if (ssh) {
    const short = ssh[1].replace(/\.git$/i, '');
    return { short, full };
  }
  try {
    const u = new URL(full);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length >= 2) {
      const short = `${parts[parts.length - 2]}/${parts[parts.length - 1]}`.replace(/\.git$/i, '');
      return { short, full };
    }
  } catch {
    /* not a URL */
  }
  const short = full.length > 42 ? `${full.slice(0, 41).trim()}…` : full;
  return { short, full };
}

function renderHubCardLocationLines(p, esc) {
  const folder = hubCardFolderPath(p);
  const folderHtml = folder
    ? `<span class="ppl-hub-card-path" title="${esc(folder)}">${esc(folder)}</span>`
    : '';
  const repo = hubCardRepoDisplay(p.repository);
  const repoHtml = repo.full
    ? `<span class="ppl-hub-card-repo" title="${esc(repo.full)}">${esc(repo.short)}</span>`
    : '';
  if (!folderHtml && !repoHtml) return '';
  return `<span class="ppl-hub-card-loc">${folderHtml}${repoHtml}</span>`;
}

/** Description on card face (CSS clamps to 2 lines; full string in title). */
function hubCardDescriptionFace(p, language) {
  const description = String(p.description || '').trim();
  const goal = String(p.goal || '').trim();
  const full = description || goal;
  if (!full) return '';
  const placeholder = trProject(
    language,
    'Краткое описание появится в status.json.',
    'Short description will come from status.json.',
  );
  if (full === placeholder) return '';
  return full;
}

/** Rich tooltip on card hit — readiness and meta tucked off the face. */
function hubCardHitTooltip(p, language, esc) {
  const parts = [];
  const cnt = `${Number(p.on) || 0}/${Number(p.total) || 0}`;
  parts.push(`${cnt} ${trProject(language, 'циклов', 'agents')}`);
  const stage = formatProjectStage(p.verified, p.written, p.planState, language);
  if (stage?.text) parts.push(stage.text);
  const goal = String(p.goal || '').trim();
  const description = String(p.description || '').trim();
  if (goal) parts.push(goal);
  if (description && description !== goal) parts.push(description);
  if (p.openDecisions) {
    parts.push(trProject(language, `решений: ${p.openDecisions}`, `decisions: ${p.openDecisions}`));
  }
  if (p.taskCount) {
    parts.push(trProject(language, `задач: ${p.taskCount}`, `tasks: ${p.taskCount}`));
  }
  if (p.planState !== 'pending' && p.verified != null && Number.isFinite(Number(p.verified))) {
    const verified = Math.round(Number(p.verified));
    const phase = projectCompletionPhase(verified, language);
    parts.push(
      trProject(
        language,
        `${phase.label}: ${formatPlanPercent(verified, { language })} проверено`,
        `${phase.label}: ${formatPlanPercent(verified, { language })} verified`,
      ),
    );
  }
  return esc(parts.join(' · '));
}

export function renderProjectList(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const rows = Array.isArray(input.projects) ? input.projects.filter((p) => p && p.key && p.key !== 'all') : [];
  const sorted = [...rows].sort((a, b) => hubPrioritySortKey(b) - hubPrioritySortKey(a));
  const cards = sorted.map((p) => renderProjectHubCard(p, language, esc)).join('');
  const addBtn = esc(trProject(language, '+ Добавить проект', '+ Add project'));
  const empty = !rows.length
    ? emptyListMessage(esc, language)
    : `<div class="ppl-hub-grid" role="list">${cards}</div>`;
  return `<div class="ppl-list-screen" data-project-part="list" data-hub-view="grid">
    <header class="ppl-list-toolbar">
      <p class="mut ppl-list-lead">${esc(trProject(language, 'Выбери проект.', 'Pick a project.'))}</p>
      <div class="ppl-list-toolbar-actions">
        <button type="button" class="btn pri" id="projectHubAdd">${addBtn}</button>
      </div>
    </header>
    ${empty}
  </div>`;
}

/**
 * @param {{ key: string, name: string, lamp?: string, on?: number, total?: number, connectionState?: string, localConnected?: boolean, githubLinked?: boolean, inRegistry?: boolean, statusAgeMin?: number | null, hasStatus?: boolean, goal?: string | null, description?: string | null, verified?: number | null, written?: number | null, planState?: string | null, openDecisions?: number, taskCount?: number, priorityTier?: string, priorityRank?: number | null }} p
 * @param {'ru' | 'en'} language
 * @param {(s: string) => string} esc
 */
function renderProjectHubCard(p, language, esc) {
  const lamp = String(p.lamp || 'gray');
  const status = hubProjectLampStatusText(lamp, p.on, p.total, language);
  const tip = hubCardHitTooltip(p, language, esc);
  const tipWithLamp = `${status.text} · ${tip}`;
  const faceDesc = hubCardDescriptionFace(p, language);
  const descHtml = faceDesc
    ? `<p class="ppl-hub-card-desc" title="${esc(faceDesc)}">${esc(faceDesc)}</p>`
    : `<p class="ppl-hub-card-desc ppl-hub-card-desc--empty" aria-hidden="true">&#8203;</p>`;
  const cyclesHtml = renderHubCardCycles(p.lanes, language, esc, { total: p.total });
  const phaseHtml = renderProjectListCompletion(p, language, esc, 'compact');
  return `<article class="ppl-hub-card ppl-hub-card--grid" data-tone="${esc(lamp)}">
    <header class="ppl-hub-card-head">
      <button type="button" class="ppl-hub-hit" data-project-select="${esc(p.key)}" title="${tipWithLamp}">
        <div class="ppl-hub-card-identity">
          <span class="ppl-hub-card-status-line">${renderProjectConnDot(p, language, esc)}</span>
          <span class="ppl-hub-card-name" data-user-content>${esc(p.name)}</span>
          ${descHtml}
        </div>
      </button>
      ${renderProjectHubCardActions(p, language, esc)}
    </header>
    <div class="ppl-hub-card-mid">${cyclesHtml}</div>
    ${phaseHtml}
  </article>`;
}

function emptyListMessage(esc, language) {
  return `<p class="ppl-empty mut">${esc(trProject(language, 'Проекты ещё не зарегистрированы в табло.', 'No projects registered on the board yet.'))}</p>`;
}

/**
 * @param {{ verified?: number | null, written?: number | null, planState?: string | null }} row
 * @param {'ru' | 'en'} language
 * @param {(s: string) => string} esc
 * @param {'compact' | 'full'} [density]
 */
function renderProjectListCompletion(row, language, esc, density = 'full') {
  const compact = density === 'compact';
  const verifiedRaw = row.verified;
  const has =
    row.planState !== 'pending' && verifiedRaw != null && Number.isFinite(Number(verifiedRaw));
  const verified = has ? Math.max(0, Math.min(100, Math.round(Number(row.verified)))) : null;
  const written =
    row.written != null && Number.isFinite(Number(row.written))
      ? Math.max(0, Math.min(100, Math.round(Number(row.written))))
      : null;
  const phase = has ? projectCompletionPhase(verified, language) : projectCompletionPhase(null, language);
  let tone = has ? phase.tone : 'muted';
  let badgeLabel = phase.label;
  if (compact && !has) {
    const cycleStatus = hubProjectLampStatusText(String(row.lamp || 'gray'), row.on, row.total, language);
    badgeLabel = cycleStatus.text;
    tone = cycleStatus.tone;
  }
  const pct = has ? formatPlanPercent(verified, { language }) : '—';
  const caption = trProject(language, 'Фаза завершения', 'Completion phase');
  const wStyle = written != null ? ` style="width:${written}%"` : ' style="width:0%"';
  const vStyle = verified != null ? ` style="width:${verified}%"` : ' style="width:0%"';
  const src = String(row.readinessSource || '');
  const legend = has
    ? src === 'standards'
      ? trProject(language, `Стандарты ${verified}%`, `Standards ${verified}%`)
      : src === 'estimate'
        ? trProject(language, `Оценка ${verified}%`, `Estimate ${verified}%`)
        : written != null
          ? trProject(
              language,
              `Проверено ${verified}% · в main ${written}%`,
              `Verified ${verified}% · in main ${written}%`,
            )
          : trProject(language, `Проверено ${verified}%`, `Verified ${verified}%`)
    : row.planState === 'pending'
      ? trProject(language, 'План ещё не загружен', 'Plan not loaded yet')
      : trProject(language, 'Стадия: нет данных плана', 'Stage: no plan data');
  const aria = has
    ? trProject(language, `Фаза: ${phase.label}, ${verified}% проверено`, `Phase: ${phase.label}, ${verified}% verified`)
    : caption;
  const head = `<div class="ppl-list-phase-head">
      <span class="ppl-list-phase-badge">${esc(badgeLabel)}</span>
      <span class="ppl-list-phase-pct">${esc(pct)}</span>
    </div>`;
  const track = `<div class="ppl-list-phase-track${has ? '' : ' is-empty'}" aria-hidden="true">
      <span class="ppl-list-phase-fill ppl-list-phase-fill--written"${wStyle}></span>
      <span class="ppl-list-phase-fill ppl-list-phase-fill--verified"${vStyle}></span>
    </div>`;
  if (compact) {
    return `<div class="ppl-list-phase ppl-list-phase--compact ppl-hub-card-phase" data-tone="${esc(tone)}" role="group" aria-label="${esc(aria)}">
      ${head}
      ${track}
    </div>`;
  }
  return `<div class="ppl-list-phase" data-tone="${esc(tone)}" role="group" aria-label="${esc(aria)}">
    <p class="ppl-list-phase-caption mut">${esc(caption)}</p>
    ${head}
    ${track}
    <p class="ppl-list-phase-legend mut">${esc(legend)}</p>
  </div>`;
}

/** @param {string} folderPath */
function projectFolderBasename(folderPath) {
  const p = String(folderPath || '').trim().replace(/[/\\]+$/, '');
  if (!p) return '';
  const parts = p.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] || p;
}

/**
 * @param {Record<string, unknown> | null | undefined} plan
 * @returns {{ total: number, modules: number, docs: number }}
 */
export function projectContextItemCount(plan) {
  if (!plan || typeof plan !== 'object' || plan.state === 'no-data') {
    return { total: 0, modules: 0, docs: 0 };
  }
  const mapDocs = Array.isArray(plan.mapDocs) ? plan.mapDocs.length : 0;
  const hot = Array.isArray(plan.hotFiles) ? plan.hotFiles.length : 0;
  const fromTotals = Number(plan.totals?.moduleCount);
  let modules = Number.isFinite(fromTotals) ? fromTotals : 0;
  if (!modules && Array.isArray(plan.groups)) {
    modules = plan.groups.reduce((n, g) => n + (Array.isArray(g?.modules) ? g.modules.length : 0), 0);
  }
  const total = mapDocs + hot + modules;
  return { total, modules, docs: mapDocs + hot };
}

/**
 * Three readiness buckets from plan evidence (BOARD slices / cycle verification).
 * @param {number | { written?: number | null, verified?: number | null, slices?: unknown[] } | null | undefined} input
 * @returns {'idle' | 'started' | 'active'}
 */
export function moduleReadinessBucket(input) {
  if (input && typeof input === 'object') {
    const written = Number(input.written);
    const verified = Number(input.verified);
    const hasSlices = Array.isArray(input.slices) && input.slices.length > 0;
    const w = Number.isFinite(written) && written >= 1;
    const v = Number.isFinite(verified) && verified >= 1;
    if (!w && !v && !hasSlices) return 'idle';
    if (!v && (w || hasSlices)) return 'started';
    return 'active';
  }
  const v = Number(input);
  if (!Number.isFinite(v) || v < 1) return 'idle';
  return 'active';
}

/** @param {'idle' | 'started' | 'active'} bucket @param {'ru' | 'en'} language */
export function moduleReadinessStatusLabel(bucket, language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  const labels = {
    idle: trProject(lang, 'Не начат', 'Not started'),
    started: trProject(lang, 'Начат', 'Started'),
    active: trProject(lang, 'В работе', 'In progress'),
  };
  return labels[bucket] || labels.idle;
}

/**
 * @param {Record<string, unknown> | null | undefined} plan
 * @param {'ru' | 'en'} [language]
 */
export function collectPlanModules(plan, language = 'ru') {
  if (!plan || plan.state === 'no-data') return [];
  const byId = new Map();
  const add = (m) => {
    if (!m || m.hidden) return;
    const id = String(m.id ?? '').trim();
    if (!id) return;
    byId.set(id, m);
  };
  for (const g of plan.groups || []) {
    for (const m of g.modules || []) add(m);
  }
  for (const m of plan.modules || []) add(m);
  const locale = language === 'en' ? 'en' : 'ru';
  return [...byId.values()].sort((a, b) =>
    String(a.title || a.id).localeCompare(String(b.title || b.id), locale, { sensitivity: 'base' }),
  );
}

/**
 * @param {Record<string, unknown> | null | undefined} plan
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderProjectSideReadiness(plan, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const title = trProject(language, 'Готовность', 'Readiness');
  const modules = collectPlanModules(plan, language);
  if (!plan || plan.state === 'no-data' || !modules.length) {
    return `<section class="ppl-side-block ppl-side-block--readiness" data-project-side-block="readiness" aria-labelledby="ppl-readiness-title">
      <div class="ppl-side-block-head">
        <h3 id="ppl-readiness-title" class="ppl-side-block-title">${esc(title)}</h3>
      </div>
      <p class="ppl-side-copy mut">${esc(trProject(language, 'Нет данных modules.json — проценты появятся после плана.', 'No modules.json — percentages appear when the plan loads.'))}</p>
    </section>`;
  }
  const totals = plan.totals && typeof plan.totals === 'object' ? plan.totals : {};
  const readiness = plan.readiness && typeof plan.readiness === 'object' ? plan.readiness : null;
  const verified = readiness?.verified ?? totals.verified;
  const written = readiness?.written ?? totals.written;
  const bar = moduleBarModel(written, verified, language);
  const phase = projectCompletionPhase(verified, language);
  const projectBucket = moduleReadinessBucket({ written, verified });
  const projectStatus = moduleReadinessStatusLabel(projectBucket, language);
  const vPct = bar.verified != null ? Math.max(0, Math.min(100, Number(bar.verified))) : null;
  const wPct = bar.written != null ? Math.max(0, Math.min(100, Number(bar.written))) : null;
  const counts = { idle: 0, started: 0, active: 0 };

  const rows = modules
    .map((mod) => {
      const id = String(mod.id ?? '');
      const modTitle = String(mod.title ?? id);
      const mBar = moduleBarModel(mod.written, mod.verified, language);
      const bucket = moduleReadinessBucket(mod);
      counts[bucket] += 1;
      const pctValue =
        mBar.verified != null ? Number(mBar.verified) : mBar.written != null ? Number(mBar.written) : 0;
      const fill = Math.max(0, Math.min(100, pctValue));
      const status = moduleReadinessStatusLabel(bucket, language);
      return `<li class="ppl-side-mod-row" data-bucket="${esc(bucket)}" data-tone="${esc(mBar.tone)}">
        <button type="button" class="ppl-side-mod-hit" data-plan-module="${esc(id)}" title="${esc(modTitle)}">
          <span class="ppl-side-mod-name" data-user-content>${esc(modTitle)}</span>
          <span class="ppl-side-mod-meta">
            <span class="ppl-side-mod-pct">${esc(mBar.verifiedPct)}</span>
            <span class="ppl-side-mod-status ppl-side-mod-status--${esc(bucket)}">${esc(status)}</span>
          </span>
          <span class="ppl-side-mod-track" aria-hidden="true"><span class="ppl-side-mod-fill" style="width:${fill}%"></span></span>
        </button>
      </li>`;
    })
    .join('');

  const legend = trProject(
    language,
    `Не начато ${counts.idle} · начато ${counts.started} · в работе ${counts.active}`,
    `Not started ${counts.idle} · started ${counts.started} · in progress ${counts.active}`,
  );

  const vStyle = vPct != null ? `width:${vPct}%` : 'width:0';
  const wStyle = wPct != null ? `width:${wPct}%` : 'width:0';

  return `<section class="ppl-side-block ppl-side-block--readiness" data-project-side-block="readiness" aria-labelledby="ppl-readiness-title">
      <div class="ppl-side-block-head">
        <h3 id="ppl-readiness-title" class="ppl-side-block-title">${esc(title)}</h3>
      <button type="button" class="ppl-side-icon" data-project-sub="plan" title="${esc(trProject(language, 'Открыть план', 'Open plan'))}" aria-label="${esc(trProject(language, 'План', 'Plan'))}">↗</button>
    </div>
    <div class="ppl-side-readiness-project" data-tone="${esc(bar.tone)}" data-bucket="${esc(projectBucket)}">
      <div class="ppl-side-readiness-head">
        <span class="ppl-side-readiness-label">${esc(trProject(language, 'Проект', 'Project'))}</span>
        <strong class="ppl-side-readiness-pct">${esc(bar.verifiedPct)}</strong>
        <span class="ppl-side-mod-status ppl-side-mod-status--${esc(projectBucket)}">${esc(projectStatus)}</span>
      </div>
      <div class="ppl-side-readiness-bars" role="img" aria-label="${esc(trProject(language, `Проверено ${bar.verifiedPct}, написано ${bar.writtenPct}`, `Verified ${bar.verifiedPct}, written ${bar.writtenPct}`))}">
        <div class="ppl-side-readiness-track ppl-side-readiness-track--written" title="${esc(trProject(language, 'Написано в main', 'Written in main'))}"><span class="ppl-side-readiness-fill" style="${wStyle}"></span></div>
        <div class="ppl-side-readiness-track ppl-side-readiness-track--verified" title="${esc(trProject(language, 'Проверено', 'Verified'))}"><span class="ppl-side-readiness-fill" style="${vStyle}"></span></div>
      </div>
      <p class="ppl-side-readiness-phase mut">${esc(phase.label)} · ${esc(trProject(language, 'в main', 'in main'))} ${esc(bar.writtenPct)}</p>
    </div>
    <p class="ppl-side-readiness-legend mut">${esc(legend)}</p>
    <ul class="ppl-side-mod-list" aria-label="${esc(trProject(language, 'Модули проекта', 'Project modules'))}">${rows}</ul>
  </section>`;
}

/** Placeholder quota until W157 project storage metering. */
export function projectContextStoragePercent(itemCount, cap = 48) {
  const total = itemCount?.total ?? 0;
  if (total <= 0) return 2;
  return Math.max(2, Math.min(100, Math.round((total / cap) * 100)));
}

/**
 * @param {{
 *   language?: 'ru' | 'en',
 *   goal?: string | null,
 *   description?: string | null,
 * }} input
 */
/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   activeSub?: string,
 * }} input
 */
function renderProjectSideNavLink(item, active, esc, language, { nested = false, chat = false } = {}) {
  const label = trProject(language, item.label.ru, item.label.en);
  const on = item.id === active ? ' ppl-side-nav-link--on' : '';
  const selected = item.id === active ? ' aria-current="page"' : '';
  const child = nested ? ' ppl-side-nav-link--child' : '';
  const chatCls = chat ? ' ppl-side-nav-link--chat' : '';
  return `<button type="button" class="ppl-side-nav-link${child}${chatCls}${on}" data-project-sub="${esc(item.id)}"${selected}>${esc(label)}</button>`;
}

/**
 * @param {string} activeSub
 * @param {Record<string, boolean> | null | undefined} stored
 */
export function resolveProjectNavGroupsExpanded(activeSub, stored) {
  const active = normalizeProjectSub(activeSub);
  const saved = stored && typeof stored === 'object' ? stored : {};
  /** @type {Record<string, boolean>} */
  const out = {};
  for (const group of PROJECT_NAV_SIDEBAR_GROUPS) {
    const hasActive = group.children.some((c) => c.id === active);
    if (hasActive) {
      out[group.id] = true;
    } else if (typeof saved[group.id] === 'boolean') {
      out[group.id] = saved[group.id];
    } else {
      out[group.id] = true;
    }
  }
  return out;
}

function renderProjectSideNavGroup(group, active, esc, language, expanded) {
  const childIds = group.children.map((c) => c.id);
  const hasActive = childIds.includes(active);
  if (group.sidebarPresentation === 'single') {
    const label = trProject(language, group.label.ru, group.label.en);
    const entrySub = group.children[0]?.id || group.id;
    const on = hasActive ? ' ppl-side-nav-link--on' : '';
    const selected = hasActive ? ' aria-current="page"' : '';
    return `<button type="button" class="ppl-side-nav-link ppl-side-nav-link--group-leaf${on}" data-project-sub="${esc(entrySub)}"${selected}>${esc(label)}</button>`;
  }
  const isExpanded = expanded !== false;
  const label = trProject(language, group.label.ru, group.label.en);
  const kids = group.children
    .map((child) => renderProjectSideNavLink(child, active, esc, language, { nested: true }))
    .join('');
  const collapsedCls = isExpanded ? '' : ' ppl-side-nav-group--collapsed';
  const childrenHidden = isExpanded ? '' : ' hidden';
  return `<div class="ppl-side-nav-group${hasActive ? ' ppl-side-nav-group--open' : ''}${collapsedCls}" data-project-nav-group="${esc(group.id)}">
    <button type="button" class="ppl-side-nav-group-toggle" aria-expanded="${isExpanded ? 'true' : 'false'}" data-project-nav-group-toggle="${esc(group.id)}">
      <span class="ppl-side-nav-group-chevron" aria-hidden="true"><svg class="ppl-side-nav-chevron-icon" viewBox="0 0 16 16" width="14" height="14" focusable="false"><path d="M6 4.5 10 8 6 11.5" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      <span class="ppl-side-nav-group-label-text">${esc(label)}</span>
    </button>
    <div class="ppl-side-nav-children"${childrenHidden}>${kids}</div>
  </div>`;
}

/**
 * @param {string} activeSub
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
export function renderProjectControlInternalNav(activeSub, ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const tabs = PROJECT_NAV_GROUP_CONTROL.children
    .map((child) => {
      const label = trProject(language, child.label.ru, child.label.en);
      const on = child.id === activeSub ? ' ppl-control-tab--on' : '';
      const current = child.id === activeSub ? ' aria-current="true"' : '';
      return `<button type="button" class="ppl-control-tab${on}" data-project-sub="${esc(child.id)}"${current}>${esc(label)}</button>`;
    })
    .join('');
  const aria = trProject(language, 'Подразделы контроля', 'Control sections');
  return `<nav class="ppl-control-tabs" aria-label="${esc(aria)}">${tabs}</nav>`;
}

/**
 * @param {string} activeSub
 * @param {string} bodyHtml
 * @param {{ esc: (s: string) => string, language?: 'ru' | 'en' }} ctx
 */
function wrapProjectControlPanel(activeSub, bodyHtml, ctx) {
  if (!isProjectControlSub(activeSub)) return bodyHtml;
  return `${renderProjectControlInternalNav(activeSub, ctx)}<div class="ppl-control-panel-body">${bodyHtml}</div>`;
}

export function renderProjectSideNav(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const active = normalizeProjectSub(input.activeSub);
  const expandedMap = resolveProjectNavGroupsExpanded(active, input.navGroupsExpanded);
  const chatFirst = renderProjectSideNavLink(PROJECT_NAV_CHAT, active, esc, language, { chat: true });
  const groups = PROJECT_NAV_SIDEBAR_GROUPS.map((group) =>
    renderProjectSideNavGroup(group, active, esc, language, expandedMap[group.id] !== false),
  ).join('');
  return `<nav class="ppl-side-nav" aria-label="${esc(trProject(language, 'Разделы проекта', 'Project sections'))}">${chatFirst}${groups}</nav>`;
}

export function projectInstructionsBlurb(input) {
  const language = input.language === 'en' ? 'en' : 'ru';
  const desc = String(input.description || '').trim();
  const goal = String(input.goal || '').trim();
  if (desc && desc !== goal) return desc;
  if (goal) return goal;
  return trProject(
    language,
    'Методика проекта: бизнес-папка и Obsidian. Описание появится в status.json.',
    'Project method: business folder and Obsidian vault. Description will come from status.json.',
  );
}

/**
 * Vertical context column inspired by structured project sidebars (W156 layout shell).
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projectKey: string,
 *   projectName: string,
 *   goal?: string | null,
 *   description?: string | null,
 *   folderPath?: string | null,
 *   repository?: string | null,
 *   plan?: Record<string, unknown> | null,
 *   activeSub?: string,
 *   navGroupsExpanded?: Record<string, boolean>,
 * }} input
 */
export function renderProjectSideRail(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const counts = projectContextItemCount(input.plan);
  const storagePct = projectContextStoragePercent(counts);
  const repo = hubCardRepoDisplay(input.repository);
  const itemsLabel =
    counts.total === 0
      ? trProject(language, 'нет элементов', 'no items')
      : trProject(
          language,
          `${counts.total} ${counts.total === 1 ? 'элемент' : counts.total < 5 ? 'элемента' : 'элементов'}`,
          `${counts.total} item${counts.total === 1 ? '' : 's'}`,
        );
  const contextCards = [];
  if (counts.total > 0 || input.plan?.state === 'ok') {
    contextCards.push(`<div class="ppl-side-context-card">
      <span class="ppl-side-context-card-name" data-user-content>${esc(input.projectName)}</span>
      <span class="ppl-side-context-card-meta mut">${esc(itemsLabel)}</span>
    </div>`);
  }
  if (repo.short) {
    contextCards.push(`<div class="ppl-side-context-card ppl-side-context-card--repo" title="${esc(repo.full)}">
      <span class="ppl-side-context-card-name">${esc(repo.short)}</span>
      <span class="ppl-side-context-card-meta mut">${esc(trProject(language, 'GitHub', 'GitHub'))}</span>
    </div>`);
  }
  const contextCardsHtml = contextCards.length
    ? `<div class="ppl-side-context-cards">${contextCards.join('')}</div>`
    : `<p class="ppl-side-copy mut">${esc(trProject(language, 'Подключи план и mapDocs — карточки появятся здесь.', 'Connect plan and mapDocs — cards will appear here.'))}</p>`;

  const sideNav = renderProjectSideNav({
    esc,
    language,
    activeSub: input.activeSub,
    navGroupsExpanded: input.navGroupsExpanded,
  });

  return `<aside class="ppl-side-rail" aria-label="${esc(trProject(language, 'Контекст проекта', 'Project context'))}">
    <section class="ppl-side-block ppl-side-block--nav" data-project-side-block="nav">
      <div class="ppl-side-block-head">
        <h3 class="ppl-side-block-title">${esc(trProject(language, 'Меню разделов', 'Section menu'))}</h3>
      </div>
      ${sideNav}
    </section>
    <section class="ppl-side-block ppl-side-block--context" data-project-side-block="context">
      <div class="ppl-side-block-head">
        <h3 class="ppl-side-block-title">${esc(trProject(language, 'Контекст', 'Context'))}</h3>
        <div class="ppl-side-block-tools">
          <button type="button" class="ppl-side-icon" disabled title="${esc(trProject(language, 'Поиск по контексту — скоро', 'Context search — soon'))}" aria-label="${esc(trProject(language, 'Поиск', 'Search'))}">⌕</button>
          <button type="button" class="ppl-side-icon" data-project-sub="files" title="${esc(trProject(language, 'Окно с файлами', 'Files pane'))}" aria-label="${esc(trProject(language, 'Открыть файлы', 'Open files'))}">+</button>
        </div>
      </div>
      <div class="ppl-side-storage" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${storagePct}" aria-label="${esc(trProject(language, 'Оценка заполнения контекста проекта', 'Estimated project context fill'))}">
        <div class="ppl-side-storage-track"><span class="ppl-side-storage-fill" style="width:${storagePct}%"></span></div>
        <p class="ppl-side-storage-label mut">${esc(trProject(language, `Использовано ${storagePct} % контекста (оценка)`, `About ${storagePct}% of context used (estimate)`))}</p>
      </div>
      ${contextCardsHtml}
    </section>
    ${renderProjectSideReadiness(input.plan, { esc, language })}
  </aside>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projectKey: string,
 *   projectName?: string,
 *   messages?: Array<{ role: 'user' | 'assistant' | 'system', text: string, warning?: string, forwardedId?: string }>,
 *   companionName?: string,
 *   busy?: boolean,
 *   attachLabel?: string | null,
 *   focusPane?: boolean, // @deprecated section menu is in the workspace bar
 *   planningModels?: string[],
 *   planningModelSelected?: string,
 *   planningModelDefault?: string,
 *   planningHeroSelected?: string,
 *   planningChannelSelected?: string,
 *   planningExecutorPowerSelected?: string,
 *   chatsVscShell?: boolean,
 *   scopeProjects?: Array<{ key: string, name?: string }>,
 *   architectScopeSelected?: string[],
 * }} ctx
 */
function renderPlanningOptionRow(esc, language, projectKey, { id, labelFor, label, options, selected, dataAttr, busy, extraClass = '' }) {
  const opts = (Array.isArray(options) ? options : [])
    .map((o) => {
      const val = typeof o === 'string' ? o : o.id;
      const text =
        typeof o === 'string'
          ? o
          : language === 'en'
            ? o.labelEn || o.nameEn || o.id
            : o.labelRu || o.nameRu || o.id;
      return `<option value="${esc(String(val))}"${String(val) === String(selected || '') ? ' selected' : ''}>${esc(String(text))}</option>`;
    })
    .join('');
  return `<div class="ppl-planning-model-row${extraClass ? ' ' + extraClass : ''}">
    <label for="${esc(id)}">${esc(label)}</label>
    <select id="${esc(id)}" name="${esc(labelFor)}" ${dataAttr} data-planning-key="${esc(projectKey)}"${busy ? ' disabled' : ''}>${opts}</select>
  </div>`;
}

function renderPlanningRouteSelectHTML(esc, language, projectKey, { id, selected, busy, channelsAdvanced }) {
  const sel = normalizePlanningRouteSelection(selected);
  const mvp = planningArchitectRouteForUi({ advanced: false, language });
  const mvpHtml = mvp
    .map((o) => {
      const text = language === 'en' ? o.labelEn : o.labelRu;
      return `<option value="${esc(String(o.id))}"${String(o.id) === sel ? ' selected' : ''}>${esc(String(text))}</option>`;
    })
    .join('');
  let moreHtml = '';
  if (channelsAdvanced) {
    const extra = planningArchitectChannelsForUi({ advanced: true }).filter(
      (c) => !mvp.some((m) => m.id === c.id),
    );
    if (extra.length) {
      const groupLabel = esc(trProject(language, 'Ещё…', 'More…'));
      const inner = extra
        .map((c) => {
          const text = language === 'en' ? c.labelEn : c.labelRu;
          return `<option value="${esc(String(c.id))}"${String(c.id) === sel ? ' selected' : ''}>${esc(String(text))}</option>`;
        })
        .join('');
      moreHtml = `<optgroup label="${groupLabel}">${inner}</optgroup>`;
    }
  }
  return `<div class="ppl-planning-model-row ppl-planning-route-row">
    <label for="${esc(id)}">${esc(trProject(language, 'Архитектор (маршрут)', 'Architect (route)'))}</label>
    <select id="${esc(id)}" name="planningArchitectRoute" data-planning-channel data-planning-route data-planning-key="${esc(projectKey)}"${busy ? ' disabled' : ''}>${mvpHtml}${moreHtml}</select>
    ${channelsAdvanced ? '' : `<button type="button" class="btn btn--ghost ppl-planning-route-more" data-planning-channels-advanced data-planning-key="${esc(projectKey)}"${busy ? ' disabled' : ''}>${esc(trProject(language, 'Ещё…', 'More…'))}</button>`}
  </div>`;
}

function renderPlanningMessageBlockHTML(esc, language, m, index, opts) {
  const role = m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user';
  const label =
    role === 'assistant'
      ? opts.companion
      : role === 'system'
        ? trProject(language, 'Табло', 'Board')
        : trProject(language, 'Вы', 'You');
  const msgId = String(m.id || `p-${index}-${m.at || index}`);
  const warn = m.warning ? `<p class="ppl-planning-warn mut">${esc(String(m.warning))}</p>` : '';
  const fwd = m.forwardedId
    ? `<p class="ppl-planning-fwd mut">${esc(trProject(language, 'Поручение архитектору:', 'To the architect:'))} <code>${esc(String(m.forwardedId))}</code></p>`
    : '';
  const via =
    role === 'assistant' && (m.viaChannel || m.source)
      ? renderViaNetworkBadgeHTML(esc, language, String(m.viaChannel || m.source))
      : '';
  const multi =
    opts.activeChannels.length > 1 && role === 'assistant' ? ' ppl-planning-msg--multi-net' : '';
  const toolbar = renderChatMessageToolbarHTML(esc, language, {
    msgId,
    at: m.at,
    feedback: m.feedback === 'up' || m.feedback === 'down' ? m.feedback : null,
    ratable: role === 'assistant',
    editable: role === 'assistant',
    forwardable: role !== 'system',
  });
  const bubble = `<div class="ppl-planning-msg ppl-planning-msg--${role}${multi}" data-chat-msg-id="${esc(msgId)}" data-chat-project-key="${esc(opts.projectKey)}"><span class="ppl-planning-msg-label">${esc(label)}${via ? ` ${via}` : ''}</span><p class="vabes-chat-msg-body" data-user-content>${esc(String(m.text || ''))}</p>${warn}${fwd}${toolbar}</div>`;
  if (!opts.chatsVsc) return bubble;
  const rowRole = role === 'user' ? 'user' : role === 'assistant' ? 'assistant' : 'system';
  const userInitial = esc(trProject(language, 'Вы', 'You').charAt(0));
  const assistantHero = esc(String(opts.threadHeroId || PLANNING_DEFAULT_HERO_ID));
  const avatar =
    role === 'user'
      ? `<span class="ppl-planning-msg-avatar" aria-hidden="true"><span class="ppl-session-avatar ppl-session-avatar--user">${userInitial}</span></span>`
      : `<span class="ppl-planning-msg-avatar" aria-hidden="true"><span class="ppl-session-avatar" data-hero-id="${assistantHero}"></span></span>`;
  return `<div class="ppl-planning-msg-row ppl-planning-msg-row--${rowRole}" data-chat-msg-row="${rowRole}">${avatar}${bubble}</div>`;
}

/** Secondary settings for the compact chat composer. */
function renderPlanningChatsComposeOverflowHTML(esc, language, busy, projectKey) {
  const architectSettings = esc(
    trProject(language, 'Модели и мощность (архитектор)', 'Models and power (architect)'),
  );
  return `<div class="chats-vsc-compose-overflow" data-chats-compose-overflow>
    <button type="button" class="btn btn--ghost btn--icon chats-vsc-compose-overflow-btn" data-chats-compose-overflow-trigger aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(trProject(language, 'Настройки чата', 'Chat settings'))}" title="${esc(trProject(language, 'Настройки чата', 'Chat settings'))}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="16" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="11" cy="17" r="2" fill="currentColor" stroke="none"/></svg></button>
    <div class="chats-vsc-compose-menu ppl-planning-compose-menu" data-chats-compose-menu role="dialog" aria-label="${esc(trProject(language, 'Настройки чата', 'Chat settings'))}" hidden>
      <p class="chats-vsc-compose-menu-title">${esc(trProject(language, 'Настройки чата', 'Chat settings'))}</p>
      <div class="chats-vsc-compose-context" data-chats-compose-context></div>
      <button type="button" class="chats-vsc-compose-menu-item ppl-planning-compose-menu-item" data-chats-orchestrator-settings data-settings-page="architect">${architectSettings}</button>
    </div>
  </div>`;
}

/** Compose actions: inline compact bar (default) or legacy block below controls. */
export function renderPlanningComposeActionsHTML(esc, language, busy, chatsVsc, inline = true) {
  const send = esc(
    trProject(language, busy ? 'Ждём…' : 'Отправить', busy ? 'Waiting…' : 'Send'),
  );
  const sendTitle = esc(trProject(language, 'Отправить', 'Send'));
  if (inline) {
    const cls = chatsVsc
      ? 'ppl-planning-actions ppl-planning-actions--chats ppl-planning-actions--inline'
      : 'ppl-planning-actions ppl-planning-actions--inline';
    return `<div class="${cls}">
      <button type="button" class="btn btn--ghost ppl-planning-dictate-btn${chatsVsc ? ' ppl-planning-voice-btn' : ''}" ${chatsVsc ? 'data-planning-voice-mic' : 'data-planning-dictate'} aria-label="${esc(trProject(language, 'Надиктовать сообщение', 'Dictate a message'))}" title="${esc(trProject(language, 'Надиктовать сообщение', 'Dictate a message'))}" aria-pressed="false"${busy ? ' disabled' : ''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8"/></svg></button>
      <button type="submit" class="btn btn--send ppl-planning-send-btn ppl-planning-send-btn--inline" aria-label="${sendTitle}" title="${sendTitle}"${busy ? ' disabled' : ''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 14-7-5 14-3-6-6-1Z"/><path d="m11 13 8-8"/></svg></button>
    </div>`;
  }
  if (chatsVsc) {
    return `<div class="ppl-planning-actions ppl-planning-actions--chats">
      <button type="submit" class="btn btn--send ppl-planning-send-btn"${busy ? ' disabled' : ''}>${send}</button>
    </div>`;
  }
  return `<div class="ppl-planning-actions">
    <button type="submit" class="btn"${busy ? ' disabled' : ''}>${esc(trProject(language, busy ? 'Ждём ответ…' : 'Отправить', busy ? 'Waiting…' : 'Send'))}</button>
  </div>`;
}

function renderPlanningComposeBarHTML(esc, language, projectKey, { busy, composePh, attachLabel, chatsVsc }) {
  const attachCap = esc(
    trProject(language, 'Прикрепить файл или изображение', 'Attach file or image'),
  );
  const fileId = chatsVsc ? `pplPlanningFile-${esc(projectKey)}` : 'pplPlanningFile';
  const on = attachLabel ? ' ppl-planning-attach-btn--on' : '';
  const hint = attachLabel
    ? `<p class="ppl-planning-attach-hint mut" data-planning-file-label>${esc(attachLabel)} · <button type="button" class="btn btn--ghost ppl-planning-attach-clear" data-planning-file-clear>${esc(trProject(language, 'Убрать', 'Remove'))}</button></p>`
  : '';
  const overflow = chatsVsc ? renderPlanningChatsComposeOverflowHTML(esc, language, busy, projectKey) : '';
  const barCls = chatsVsc
    ? 'chats-vsc-input-compartment ppl-planning-compose-bar'
    : 'ppl-planning-compose-bar';
  const rowCls = chatsVsc
    ? 'ppl-planning-compose-input-row chats-vsc-input-row'
    : 'ppl-planning-compose-input-row';
  const attachment = `<button type="button" class="btn btn--ghost btn--icon ppl-planning-attach-btn${on}" data-planning-file-trigger aria-label="${attachCap}" title="${attachCap}" aria-pressed="${attachLabel ? 'true' : 'false'}"${busy ? ' disabled' : ''}><span class="ppl-planning-attach-glyph" aria-hidden="true">+</span></button>`;
  const field = `<textarea id="pplPlanningInput" class="ppl-planning-compose-field" data-planning-input name="message" rows="1" placeholder="${esc(composePh)}"${busy ? ' disabled' : ''}></textarea>`;
  const actions = renderPlanningComposeActionsHTML(esc, language, busy, chatsVsc, true);
  const leadingTools = chatsVsc ? `<div class="chats-vsc-compose-tools" data-chats-compose-tools>
      ${attachment}
      ${overflow}
    </div>` : attachment;
  return `<div class="${barCls}">
    <div class="${rowCls}">
      <input type="file" id="${fileId}" data-planning-file accept=".md,.txt,text/plain,text/markdown,image/png,image/jpeg,image/webp,image/gif" hidden${busy ? ' disabled' : ''} />
      ${leadingTools}${field}${actions}
    </div>
    ${hint}
  </div>`;
}

function renderPlanningComposeFormInnerHTML(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const projectKey = String(ctx.projectKey || '');
  const busy = !!ctx.busy;
  const chatsVsc = !!ctx.chatsVscShell;
  const channelSelected = normalizePlanningRouteSelection(
    ctx.planningChannelSelected || PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  );
  const powerSelected = ctx.planningExecutorPowerSelected || PLANNING_DEFAULT_EXECUTOR_POWER;
  const channelsAdvanced = ctx.planningChannelsAdvanced === true;
  const showGeminiModels = channelsAdvanced && channelSelected === 'gemini';
  const showDeepseekModels = channelsAdvanced && channelSelected === 'deepseek';
  const activeThreadId = String(ctx.planningActiveThreadId || 'architect');
  const isMetaOrchestrator = activeThreadId === 'architect';
  const composePh = isMetaOrchestrator
    ? trProject(
        language,
        'Роль, полномочия, инструкции для оркестратора…',
        'Role, authority, standing instructions for the orchestrator…',
      )
    : trProject(language, 'Идея, гипотеза, вопрос…', 'Idea, hypothesis, question…');
  return `${renderPlanningComposeBarHTML(esc, language, projectKey, {
    busy,
    composePh,
    attachLabel: ctx.attachLabel,
    chatsVsc,
  })}
      <div class="ppl-planning-controls" data-planning-controls${chatsVsc ? ' data-planning-controls--dock' : ''}>
        ${renderPlanningRouteSelectHTML(esc, language, projectKey, {
          id: 'pplPlanningRoute',
          selected: channelSelected,
          busy,
          channelsAdvanced,
        })}
        ${channelsAdvanced
          ? renderPlanningOptionRow(esc, language, projectKey, {
              id: 'pplPlanningExecutor',
              labelFor: 'planningExecutorPower',
              label: trProject(language, 'Мощность исполнителя', 'Executor power'),
              options: planningExecutorPowerForUi({ advanced: true, language }),
              selected: powerSelected,
              dataAttr: 'data-planning-executor',
              busy,
              extraClass: 'ppl-planning-advanced-only',
            })
          : ''}
        ${showGeminiModels ? `<div class="ppl-planning-model-row" data-planning-gemini-row>
        <label for="pplPlanningModel">${esc(trProject(language, 'Модель Gemini API', 'Gemini API model'))}</label>
        <select id="pplPlanningModel" name="architectModel" data-planning-model data-planning-key="${esc(projectKey)}"${busy ? ' disabled' : ''}>
          <option value="">${esc(trProject(language, ctx.planningModelDefault ? `По умолчанию (${ctx.planningModelDefault})` : 'По умолчанию из настроек совы', ctx.planningModelDefault ? `Default (${ctx.planningModelDefault})` : 'Default from owl settings'))}</option>
          ${(Array.isArray(ctx.planningModels) ? ctx.planningModels : [])
            .map((m) => `<option value="${esc(String(m))}"${String(m) === String(ctx.planningModelSelected || '') ? ' selected' : ''}>${esc(String(m))}</option>`)
            .join('')}
        </select>
      </div>` : ''}
        ${showDeepseekModels ? renderPlanningOptionRow(esc, language, projectKey, {
          id: 'pplPlanningDeepseekModel',
          labelFor: 'planningDeepseekModel',
          label: trProject(language, 'Модель DeepSeek API', 'DeepSeek API model'),
          options: ['deepseek-chat', 'deepseek-reasoner'],
          selected: ctx.planningModelSelected || 'deepseek-chat',
          dataAttr: 'data-planning-model',
          busy,
        }) : ''}
      </div>
      <p class="settings-note ppl-planning-route-note" data-planning-route-hint${busy ? '' : ' hidden'}>${busy ? esc(trProject(language, 'Архитектор думает… CLI может отвечать до 2 минут — не закрывай вкладку.', 'Architect is thinking… CLI may take up to 2 minutes — keep this tab open.')) : ''}</p>`;
}

/** Chats hub: compose dock sits in the bottom stack with CLI strip and thread row. */
export function renderPlanningChatsComposeDock(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const projectKey = String(ctx.projectKey || '');
  const busy = !!ctx.busy;
  return `<form class="ppl-planning-compose chats-vsc-compose-dock" data-planning-form data-planning-key="${esc(projectKey)}"${busy ? ' data-planning-busy="1"' : ''}>
      <label class="sr-only" for="pplPlanningInput">${esc(trProject(language, 'Сообщение', 'Message'))}</label>
      ${renderPlanningComposeFormInnerHTML({ ...ctx, chatsVscShell: true })}
    </form>`;
}

export function renderPlanningPanel(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const projectKey = String(ctx.projectKey || '');
  const chatsVsc = !!ctx.chatsVscShell;
  const projectPlanningHeroId = resolveProjectPlanningHeroId({
    projectKey,
    modules: ctx.planningModulesDoc,
    status: ctx.planningStatusDoc,
    preferredHeroId: ctx.planningHeroSelected,
  });
  const heroSelected = ctx.planningHeroSelected || projectPlanningHeroId || PLANNING_DEFAULT_HERO_ID;
  const projectArchitectName = projectPlanningArchitectNickname(projectKey, projectPlanningHeroId, language);
  const companion = chatsVsc ? String(ctx.companionName || '').trim() || 'Vabes' : projectArchitectName;
  const channelSelected = ctx.planningChannelSelected || PLANNING_DEFAULT_ARCHITECT_CHANNEL;
  const powerSelected = ctx.planningExecutorPowerSelected || PLANNING_DEFAULT_EXECUTOR_POWER;
  const showGeminiModels = channelSelected === 'gemini';
  const showDeepseekModels = channelSelected === 'deepseek';
  const intro = trProject(
    language,
    `Сообщения уходят на табло через чат (${companion}): ответ сразу здесь; «передай архитектору» — в очередь лейна O этого проекта.`,
    `Messages go to the board via chat (${companion}): replies show here; “tell the architect” goes to lane O for this project.`,
  );
  const messages = Array.isArray(ctx.messages) ? ctx.messages : [];
  const busy = !!ctx.busy;
  const activeThreadId = chatsVsc
    ? String(ctx.planningActiveThreadId || 'architect')
    : PROJECT_ARCHITECT_THREAD_ID;
  const activeThreadRow = (Array.isArray(ctx.planningChatThreads) ? ctx.planningChatThreads : []).find(
    (t) => String(t?.id) === activeThreadId,
  );
  const activeChannels = threadChannelsFromMeta(activeThreadRow, channelSelected);
  const threadHeroId = String(
    activeThreadRow?.heroId || heroSelected || PLANNING_DEFAULT_HERO_ID,
  );
  const thread =
    messages.length === 0
      ? `<p class="ppl-planning-empty mut">${esc(trProject(language, 'Пока пусто — напиши первую мысль.', 'Nothing yet — write your first thought.'))}</p>`
      : messages
          .map((m, index) =>
            renderPlanningMessageBlockHTML(esc, language, m, index, {
              companion,
              projectKey,
              chatsVsc,
              threadHeroId,
              activeChannels,
            }),
          )
          .join('');
  const routeSel = normalizePlanningRouteSelection(channelSelected);
  const cliWait =
    busy && routeSel !== 'gemini' && routeSel !== 'deepseek'
      ? trProject(
          language,
          ' · CLI до ~2 мин',
          ' · CLI up to ~2 min',
        )
      : '';
  const busyLine = busy
    ? `<p class="ppl-planning-typing mut" data-planning-typing>${esc(trProject(language, `Архитектор думает…${cliWait}`, `Architect is thinking…${cliWait}`))}</p>`
    : '';
  const isMetaOrchestrator = activeThreadId === 'architect';
  const chatThreads = Array.isArray(ctx.planningChatThreads)
    ? ctx.planningChatThreads
    : buildPlanningChatThreads({
        language,
        projectKey,
        lanes: ctx.lanes,
        channelId: channelSelected,
        companionHeroId: heroSelected,
        projectHeroId: projectPlanningHeroId,
        modulesDoc: ctx.planningModulesDoc,
        statusDoc: ctx.planningStatusDoc,
        includeOrchestrator: chatsVsc,
        includeLiveLanes: false,
        saved: ctx.planningChatThreadsSaved,
        planningBusy: busy,
        activeThreadId,
      });
  const chatRail = chatsVsc ? '' : renderPlanningChatRailHTML(
    esc,
    language,
    chatThreads.filter((t) => t.id === PROJECT_ARCHITECT_THREAD_ID),
    PROJECT_ARCHITECT_THREAD_ID,
  );
  const chatMenu = renderPlanningChatContextMenuHTML(esc, language);
  const projectLabel = String(ctx.projectName || projectKey || '').trim();
  const projectBadge =
    projectKey && projectLabel
      ? `<span class="ppl-planning-project-badge" data-planning-project-key="${esc(projectKey)}" title="${esc(projectKey)}">${esc(projectLabel)}</span>`
      : '';
  const routeBanner = chatsVsc
    ? `<p class="chats-vsc-route-banner" data-chats-route-banner role="status">${esc(
        trProject(language, 'Подписка подключена', 'Subscription connected'),
      )}</p>`
    : '';
  const headTitle = isMetaOrchestrator && chatsVsc
    ? trProject(language, 'Мета-архитектор', 'Meta-architect')
    : trProject(language, 'Планирование', 'Planning');
  const headIntro =
    isMetaOrchestrator && chatsVsc
      ? trProject(
          language,
          'Codex + MCP. Читает и правит по всему портфелю без согласования на рутину; удаление, prod и секреты — только с твоего «да».',
          'Codex + MCP. Read/write across the portfolio without asking on routine work; delete, prod, and secrets need your explicit yes.',
        )
      : intro;
  return `<section class="ppl-panel-body ppl-planning${chatsVsc ? ' ppl-planning--chats-vsc' : ''}" data-project-part="planning" data-planning-project-key="${esc(projectKey)}" data-planning-thread="${esc(activeThreadId)}" data-planning-architect-channel="${esc(channelSelected)}"${busy ? ' data-planning-busy="1"' : ''}>
    <header class="ppl-planning-head">
      <div class="ppl-planning-head-row">
        <h3>${esc(headTitle)}</h3>
        ${chatRail}
        ${projectBadge}
      </div>
      <p class="mut">${esc(headIntro)}</p>
    </header>
    <div class="ppl-planning-layout${chatsVsc ? ' ppl-planning-layout--chats-vsc' : ''}">
      <div class="ppl-planning-chat" data-planning-chat aria-live="polite">
        <div class="ppl-planning-chat-toolbar" role="toolbar" aria-label="${esc(trProject(language, 'Диалог', 'Conversation'))}">
          <button type="button" class="btn btn--ghost ppl-planning-chat-tool" data-planning-chat-history${busy ? ' disabled' : ''}>${esc(trProject(language, 'История с архитектором', 'Architect history'))}</button>
          <button type="button" class="btn btn--ghost ppl-planning-chat-tool" data-planning-chat-new${busy ? ' disabled' : ''}>${esc(trProject(language, 'Новый чат', 'New chat'))}</button>
        </div>
        <div class="ppl-planning-thread" data-planning-thread>${thread}${busyLine}</div>
      </div>
    </div>
    ${chatMenu}
    ${routeBanner}
    ${
      activeChannels.length > 1 || activeThreadRow?.userCreated
        ? renderAgentNetworkStripHTML(esc, language, activeChannels, { busy, formName: 'threadNetworks' })
        : ''
    }
    ${
      chatsVsc
        ? ''
        : `<form class="ppl-planning-compose" data-planning-form data-planning-key="${esc(ctx.projectKey)}">
      <label class="sr-only" for="pplPlanningInput">${esc(trProject(language, 'Сообщение', 'Message'))}</label>
      ${
        Array.isArray(ctx.scopeProjects) && ctx.scopeProjects.length
          ? renderPlanningArchitectScopeHTML(esc, language, ctx.scopeProjects, ctx.architectScopeSelected || [projectKey], { busy })
          : ''
      }
      ${renderPlanningComposeFormInnerHTML({ ...ctx, chatsVscShell: false })}
    </form>`
    }
    ${chatsVsc ? renderPlanningAddAgentDialogHTML(esc, language, projectKey) : ''}
  </section>`;
}

/**
 * @param {{
 *   projectKey: string,
 *   projectName: string,
 *   activeSub?: string,
 *   plan: Record<string, unknown> | null,
 *   power: Record<string, unknown> | null,
 *   goal?: string | null,
 *   target?: string | null,
 *   blockers?: string[],
 *   loading?: boolean,
 *   moduleId?: string | null,
 *   lanes?: unknown[],
 *   taskFilter?: string,
 *   projectStatus?: { tasks?: Record<string, string>, decisions?: unknown[], queue?: unknown, waiting?: Record<string, string> },
 *   attention?: unknown[],
 *   guardEvents?: unknown[],
 *   guardMeta?: Record<string, unknown>,
 *   feed?: unknown[],
 *   projectRecord?: { ageMin?: number } | null,
 *   hm?: (t: unknown) => string,
 *   description?: string | null,
 *   folderPath?: string | null,
 *   repository?: string | null,
 *   planningMessages?: Array<{ role: 'user' | 'assistant', text: string }>,
 *   language?: 'ru' | 'en',
 *   esc: (s: string) => string,
 * }} input
 */
/**
 * Sticky bar: section nav toggle + back to project list (two buttons only).
 * @param {{ esc: (s: string) => string, language: 'ru' | 'en', sectionNavHidden?: boolean }} ctx
 */
export function renderProjectWorkspaceBar(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const backLabel = ctx.navV2 ? trProject(language, 'Проекты', 'Projects') : trProject(language, 'Назад — все проекты', 'Back — all projects');
  const chatLabel = trProject(language, 'Чат проекта', 'Project chat');
  const barLabel = trProject(language, 'Навигация проекта', 'Project navigation');
  const v2Switch = `<label class="ppl-nav-v2-switch"><input type="checkbox" data-project-nav-v2-toggle${ctx.navV2 ? ' checked' : ''}><span>${esc(trProject(language, 'Новый вид разделов', 'New section layout'))}</span></label>`;
  if (ctx.navV2) {
    return `<nav class="ppl-workspace-bar ppl-workspace-bar--v2" aria-label="${esc(barLabel)}">
    <button type="button" class="ppl-workspace-bar__btn ppl-workspace-bar__btn--back" data-project-back title="${esc(backLabel)}"><span class="ppl-workspace-bar__back-glyph" aria-hidden="true">←</span><span>${esc(backLabel)}</span></button>
    <button type="button" class="ppl-workspace-bar__btn" data-project-open-chats title="${esc(chatLabel)}">${esc(chatLabel)}</button>
    ${ctx.lanes?.length ? `<button type="button" class="ppl-workspace-bar__btn" data-project-nav-v2-power>${esc(trProject(language, 'Управление циклами', 'Agent controls'))}</button>` : ''}
    ${v2Switch}
  </nav>`;
  }
  const sectionsLabel = trProject(language, 'Разделы проекта', 'Project sections');
  const homeLabel = trProject(language, 'На главную табло', 'Dashboard home');
  return `<nav class="ppl-workspace-bar" aria-label="${esc(barLabel)}">
    <button type="button" class="ppl-workspace-bar__btn ppl-workspace-bar__btn--sections" data-ppl-section-menu aria-pressed="${ctx.sectionNavHidden ? 'false' : 'true'}" title="${esc(sectionsLabel)}"><span class="ppl-workspace-bar__sections-glyph" aria-hidden="true">☰</span><span>${esc(sectionsLabel)}</span></button>
    <button type="button" class="ppl-workspace-bar__btn ppl-workspace-bar__btn--back" data-project-back title="${esc(backLabel)}"><span class="ppl-workspace-bar__back-glyph" aria-hidden="true">←</span><span>${esc(backLabel)}</span></button>
    <button type="button" class="ppl-workspace-bar__btn ppl-workspace-bar__btn--home" data-project-exit-home title="${esc(homeLabel)}"><span class="ppl-workspace-bar__back-glyph" aria-hidden="true">⌂</span><span>${esc(homeLabel)}</span></button>
    ${v2Switch}
  </nav>`;
}

export function renderProjectWorkspace(input) {
  const esc = input.esc;
  const language = input.language === 'en' ? 'en' : 'ru';
  const navV2 = input.navV2 === true;
  const sub = input.activeSub === 'module-card' && !input.moduleId ? 'modules' : input.activeSub;
  const navCtx = navV2 ? resolveLegacyProjectSub(sub) : null;
  const activeSub = navCtx?.panelSub || normalizeProjectSub(input.activeSub);
  const planRec = input.plan && typeof input.plan === 'object' ? input.plan : null;
  const totals = planRec && planRec.state !== 'no-data' ? planRec.totals : {};
  const planTarget =
    input.target ||
    (planRec?.target && typeof planRec.target === 'object'
      ? planRec.target.label || planRec.target.date
      : null);
  const stallHints = listStallHints(planRec, language);
  const header = renderProjectHeader({
    esc,
    language,
    navV2,
    projectName: input.projectName,
    projectKey: input.projectKey,
    projectEditable: !!input.projectEditable,
    goal: input.goal,
    description: input.description,
    target: planTarget,
    written: totals?.written ?? null,
    verified: totals?.verified ?? null,
    blockers: input.blockers,
    stallHints,
  });
  let body;
  if (activeSub === 'overview') {
    body = renderProjectNextActionsBlock(input, esc, language);
  } else if (activeSub === 'scope') {
    body = planRec?.state === 'ok' ? renderScopeSummary(planRec, { esc, language }) : renderPlanMap(planRec, { esc, language });
  } else if (activeSub === 'planning') {
    body = renderPlanningPanel({
      esc,
      language,
      projectKey: input.projectKey,
      projectName: input.projectName,
      messages: input.planningMessages,
      companionName: input.planningCompanionName,
      busy: input.planningBusy,
      attachLabel: input.planningAttachLabel,
      focusPane: !!input.planningFocusPane,
      planningModels: input.planningModels,
      planningModelSelected: input.planningModelSelected,
      planningModelDefault: input.planningModelDefault,
      planningHeroSelected: input.planningHeroSelected,
      planningChannelSelected: input.planningChannelSelected,
      planningExecutorPowerSelected: input.planningExecutorPowerSelected,
      planningModulesDoc:
        input.plan && typeof input.plan === 'object' && input.plan.state === 'ok' ? input.plan : null,
      lanes: input.lanes,
      planningActiveThreadId: input.planningActiveThreadId,
      planningChatThreads: input.planningChatThreads,
      planningChatThreadsSaved: input.planningChatThreadsSaved,
    });
  } else if (activeSub === 'plan' || activeSub === 'plan-launch' || activeSub === 'modules') {
    body = renderPlanLaunchPanel({
      esc,
      language,
      plan: input.plan,
      power: input.power,
      loading: input.loading,
      taskFilter: input.taskFilter,
      projectStatus: input.projectStatus,
      lanes: input.lanes,
      navV2,
    });
  } else if (activeSub === 'module-card') {
    body = renderModuleCardPanel(input.plan, input.moduleId, { esc, language, navV2: input.navV2, projectKey: input.projectKey, projectStatus: input.projectStatus, lanes: input.lanes });
  } else if (activeSub === 'files' || activeSub === 'docs') {
    body = renderDocsPanel(input.plan, { esc, language });
  } else if (activeSub === 'plan-journal') {
    body = renderPlanJournalPanel(input.plan, { esc, language });
  } else if (activeSub === 'cycles') {
    body = renderProjectCyclesPanel({
      esc,
      language,
      projectKey: input.projectKey,
      lanes: input.lanes,
      plan: input.plan,
      renderCycleCard: input.renderCycleCard,
    });
  } else if (activeSub === 'execution') {
    body = renderExecutionPanel({
      esc,
      language,
      lanes: input.lanes,
      waiting: input.projectStatus?.waiting,
    });
  } else if (activeSub === 'board') {
    body = renderBoardPanel(input.plan, { esc, language });
  } else if (activeSub === 'alerts') {
    body = renderProjectAlertsPanel({
      esc,
      language,
      projectKey: input.projectKey,
      attention: input.attention,
      guardEvents: input.guardEvents,
      guardMeta: input.guardMeta,
      monitorAvailability: input.monitorFeed?.availability,
      navV2,
    });
  } else if (activeSub === 'reviews') {
    body = renderProjectReviewsPanel({
      esc,
      language,
      projectKey: input.projectKey,
      projectName: input.projectName,
      projectStatus: input.projectStatus,
      projectRecord: input.projectRecord,
      power: input.power,
      lanes: input.lanes,
      feed: input.feed,
      monitorAvailability: input.monitorFeed?.availability,
      hm: input.hm,
      navV2,
    });
  } else if (activeSub === 'standards') {
    body = renderProjectStandardsPanel(input.plan, { esc, language });
  } else if (activeSub === 'evidence') {
    body = renderSubsectionStub('evidence', { esc, language, plan: input.plan, moduleId: input.moduleId });
  } else if (activeSub === 'merge') {
    body = renderProjectMergePanel({
      esc,
      language,
      projectKey: input.projectKey,
      integrOutput: input.integrOutput,
    });
  } else if (activeSub === 'tokens' || activeSub === 'logs' || activeSub === 'archive') {
    body = renderSubsectionStub(activeSub, { esc, language, plan: input.plan, moduleId: input.moduleId });
  } else if (activeSub === 'chat' || activeSub === 'assign' || activeSub === 'journal' || activeSub === 'terminal') {
    body = renderSubsectionStub(activeSub, { esc, language, plan: input.plan, moduleId: input.moduleId });
  } else if (activeSub.startsWith('knowledge-')) {
    body = renderProjectKnowledgeStub(activeSub, { esc, language });
  } else {
    body = renderSubsectionStub(activeSub, { esc, language, plan: input.plan, moduleId: input.moduleId });
  }
  if (!navV2) body = wrapProjectControlPanel(activeSub, body, { esc, language });
  body = wrapProjectWorkspacePanel(activeSub, body, { esc, language, navV2 });
  const sideRail = navV2
    ? ''
    : renderProjectSideRail({
        esc,
        language,
        projectKey: input.projectKey,
        projectName: input.projectName,
        goal: input.goal,
        description: input.description,
        folderPath: input.folderPath,
        repository: input.repository,
        plan: input.plan,
        activeSub,
        navGroupsExpanded: input.navGroupsExpanded,
      });
  const workspaceBar = renderProjectWorkspaceBar({
    esc,
    language,
    sectionNavHidden: !!input.planningFocusPane,
    navV2,
    lanes: input.lanes,
  });
  if (navV2) {
    const sectionDef = PROJECT_NAV_V2_SECTIONS.find((s) => s.id === navCtx.section);
    const sectionTabs = renderProjectNavV2SectionTabs(navCtx, esc, language);
    const innerTabs = renderProjectNavV2InnerTabs(sectionDef, navCtx, esc, language);
    const mainHeader =
      navCtx.section === 'overview'
        ? header
        : renderProjectCompactHeader(
            {
              projectName: input.projectName,
              written: totals?.written ?? null,
              verified: totals?.verified ?? null,
              target: planTarget,
            },
            navCtx,
            esc,
            language,
          );
    const materialsSoon =
      navCtx.section === 'materials' && activeSub === 'files' ? renderProjectMaterialsSoonBlock(esc, language) : '';
    const layoutCls = navV2 ? 'ppl-workspace-layout ppl-workspace-layout--v2' : 'ppl-workspace-layout';
    return `<div class="ppl-shell ppl-shell--nav-v2" data-project-key="${esc(input.projectKey)}" data-project-nav-v2="1">
    ${workspaceBar}
    ${sectionTabs}
    ${innerTabs}
    <div class="${layoutCls}">
      <div class="ppl-workspace-main">
        ${mainHeader}
        <div class="ppl-panel" tabindex="-1">${body}${materialsSoon}</div>
      </div>
    </div>
  </div>`;
  }
  return `<div class="ppl-shell" data-project-key="${esc(input.projectKey)}">
    ${workspaceBar}
    <div class="ppl-workspace-layout">
      ${sideRail}
      <div class="ppl-workspace-main">
        ${header}
        <div class="ppl-panel" role="tabpanel">${body}</div>
      </div>
    </div>
  </div>`;
}

/** @deprecated use renderProjectWorkspace */
export function renderPlanLaunchPage(input) {
  return renderProjectWorkspace({ ...input, activeSub: DEFAULT_PROJECT_SUB });
}
