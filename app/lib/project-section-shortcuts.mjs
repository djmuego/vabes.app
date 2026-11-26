// T-16 (Grok, 21.11): keyboard shortcuts, quick jumps and presets for the Projects section.
// Pure model, no DOM access: index.html (lane D) maps a keydown to resolveProjectShortcut() and
// clicks the existing [data-project-sub] / [data-project-action] targets. Nothing here starts,
// stops or edits a loop by itself — loop-changing presets only build the body for the existing
// confirmation dialog of POST /api/control.

/** Panels that exist in PROJECT_NAV_V2_SECTIONS (index.html, W202). */
export const PROJECT_PANELS = Object.freeze([
  'overview', 'modules', 'planning', 'scope', 'plan-journal',
  'cycles', 'execution', 'alerts', 'merge', 'reviews', 'board', 'standards', 'files',
]);
export const SECTION_ORDER = Object.freeze(['overview', 'modules', 'cycles', 'merge', 'files']);
const PANEL_SECTION = Object.freeze({
  overview: 'overview', modules: 'modules', planning: 'modules', scope: 'modules', 'plan-journal': 'modules', 'module-card': 'modules',
  cycles: 'cycles', execution: 'cycles', alerts: 'cycles',
  merge: 'merge', reviews: 'merge', board: 'merge', standards: 'merge', files: 'files',
});

/** "g" + key → panel (two-key sequences, like GitHub / Gmail). */
export const GO_KEYS = Object.freeze({
  o: 'overview', p: 'modules', s: 'scope', h: 'plan-journal', c: 'cycles', e: 'execution',
  a: 'alerts', m: 'merge', r: 'reviews', l: 'board', t: 'standards', f: 'files', k: 'planning',
});

export const PROJECT_SHORTCUTS = Object.freeze([
  ...Object.entries(GO_KEYS).map(([key, panel]) => Object.freeze({ keys: `g ${key}`, kind: 'panel', panel })),
  Object.freeze({ keys: 'Alt+1…5', kind: 'section', panel: null }),
  Object.freeze({ keys: '[', kind: 'section-prev', panel: null }),
  Object.freeze({ keys: ']', kind: 'section-next', panel: null }),
  Object.freeze({ keys: 'n', kind: 'new-cycle', panel: null }),
  Object.freeze({ keys: 'b', kind: 'batch-controls', panel: null }),
  Object.freeze({ keys: '?', kind: 'help', panel: null }),
]);

const LABELS = Object.freeze({
  overview: ['Обзор', 'Overview'], modules: ['Модули', 'Modules'], planning: ['Планирование', 'Planning'],
  scope: ['Объём и сроки', 'Scope and dates'], 'plan-journal': ['История плана', 'Plan history'],
  cycles: ['Циклы', 'Agents'], execution: ['Исполнители', 'Executors'], alerts: ['Тревоги и защита', 'Alerts and safeguards'],
  merge: ['В main', 'Into main'], reviews: ['Ревью', 'Reviews'], board: ['Уровни', 'Levels'], standards: ['Стандарты', 'Standards'],
  files: ['Материалы', 'Materials'], 'new-cycle': ['Добавить цикл', 'Add agent'], 'batch-controls': ['Управление циклами', 'Agent controls'],
  help: ['Подсказка по клавишам', 'Keyboard help'], 'section-prev': ['Предыдущий раздел', 'Previous section'], 'section-next': ['Следующий раздел', 'Next section'],
  section: ['Раздел по номеру', 'Section by number'],
});
export function shortcutLabel(kindOrPanel, language = 'ru') {
  const pair = LABELS[kindOrPanel];
  return pair ? pair[language === 'en' ? 1 : 0] : String(kindOrPanel);
}

/** True when the key press belongs to a text field and must not be treated as a shortcut. */
export function isTypingTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (target.isContentEditable === true) return true;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') return !['button', 'checkbox', 'radio', 'submit', 'reset'].includes(String(target.type || 'text').toLowerCase());
  return false;
}

/**
 * @param {{ key: string, altKey?: boolean, ctrlKey?: boolean, metaKey?: boolean, shiftKey?: boolean, isComposing?: boolean, target?: any }} event
 * @param {{ pending?: string | null, pendingAt?: number, now?: number, activePanel?: string, dialogOpen?: boolean }} state
 * @returns {{ action: null | { kind: string, panel?: string }, pending: string | null, pendingAt: number, preventDefault: boolean }}
 */
export function resolveProjectShortcut(event, state = {}) {
  const now = Number.isFinite(state.now) ? state.now : Date.now();
  const none = { action: null, pending: null, pendingAt: 0, preventDefault: false };
  if (!event || event.isComposing || state.dialogOpen || isTypingTarget(event.target)) return none;
  if (event.ctrlKey || event.metaKey) return none;
  const key = String(event.key || '');
  if (event.altKey) {
    const idx = /^[1-5]$/.test(key) ? Number(key) - 1 : -1;
    return idx >= 0 ? { action: { kind: 'panel', panel: SECTION_ORDER[idx] }, pending: null, pendingAt: 0, preventDefault: true } : none;
  }
  const lower = key.length === 1 ? key.toLowerCase() : key;
  const pendingLive = state.pending === 'g' && now - (Number(state.pendingAt) || 0) <= 1500;
  if (pendingLive) {
    const panel = GO_KEYS[lower];
    return panel ? { action: { kind: 'panel', panel }, pending: null, pendingAt: 0, preventDefault: true } : none;
  }
  if (lower === 'g') return { action: null, pending: 'g', pendingAt: now, preventDefault: true };
  if (key === '?') return { action: { kind: 'help' }, pending: null, pendingAt: 0, preventDefault: true };
  if (lower === 'n') return { action: { kind: 'new-cycle' }, pending: null, pendingAt: 0, preventDefault: true };
  if (lower === 'b') return { action: { kind: 'batch-controls' }, pending: null, pendingAt: 0, preventDefault: true };
  if (key === '[' || key === ']') {
    const cur = SECTION_ORDER.indexOf(PANEL_SECTION[state.activePanel] || 'overview');
    const next = (cur + (key === ']' ? 1 : -1) + SECTION_ORDER.length) % SECTION_ORDER.length;
    return { action: { kind: 'panel', panel: SECTION_ORDER[next] }, pending: null, pendingAt: 0, preventDefault: true };
  }
  return none;
}

/**
 * One-click jumps between related subsections (rendered as small buttons with data-project-sub).
 * @param {string} panel
 * @param {{ openAlerts?: number, interrupted?: number[], pendingMerge?: number, moduleId?: string | null, language?: 'ru' | 'en' }} ctx
 */
export function relatedProjectJumps(panel, ctx = {}) {
  const lang = ctx.language === 'en' ? 'en' : 'ru';
  const out = [];
  const add = (target, ru, en) => { if (target !== panel && !out.some((x) => x.panel === target)) out.push({ panel: target, label: lang === 'en' ? en : ru }); };
  const alerts = Number(ctx.openAlerts) || 0;
  const interrupted = Array.isArray(ctx.interrupted) ? ctx.interrupted.length : 0;
  const merge = Number(ctx.pendingMerge) || 0;
  if (alerts > 0) add('alerts', `Тревоги (${alerts})`, `Alerts (${alerts})`);
  if (interrupted > 0) add('cycles', `Прерванные итерации (${interrupted})`, `Interrupted iterations (${interrupted})`);
  if (panel === 'overview') { add('cycles', 'Циклы', 'Agents'); add('modules', 'Модули', 'Modules'); }
  if (panel === 'cycles') { add('execution', 'Лимиты и питание', 'Caps and power'); add('modules', 'Модули плана', 'Plan modules'); }
  if (panel === 'execution') { add('cycles', 'Карточки циклов', 'Agent cards'); add('alerts', 'Тревоги', 'Alerts'); }
  if (panel === 'alerts') { add('cycles', 'Циклы', 'Agents'); add('execution', 'Исполнители', 'Executors'); }
  if (panel === 'module-card') { add('cycles', 'Циклы модуля', 'Module agents'); add('board', 'Уровни', 'Levels'); }
  if (panel === 'board' || panel === 'reviews') add('modules', 'Модули', 'Modules');
  if (merge > 0) add('merge', `В main (${merge})`, `Into main (${merge})`);
  return out.slice(0, 4);
}

/** Templates for the «Добавить цикл» wizard (fill fields only; the owner still presses Save). */
export const CYCLE_PRESETS = Object.freeze([
  Object.freeze({ id: 'coder', role: 'coder', name: ['Исполнитель модуля', 'Module implementer'], mission: ['Взять следующий срез выбранного модуля, сделать его в своей ветке срезом ≤ 400 строк с тестами, записать READY FOR REVIEW в BOARD.', 'Take the next slice of the selected module, implement it in its own branch (≤ 400 lines, with tests), record READY FOR REVIEW on BOARD.'] }),
  Object.freeze({ id: 'reviewer', role: 'reviewer', name: ['Ревьюер другого вендора', 'Cross-vendor reviewer'], mission: ['Проверять ветки READY FOR REVIEW другого вендора, запускать тесты, писать VERDICT GO/NO-GO с SHA в BOARD.', 'Review READY FOR REVIEW branches from another vendor, run tests, write VERDICT GO/NO-GO with SHA on BOARD.'] }),
  Object.freeze({ id: 'architect', role: 'architect', name: ['Архитектор проекта', 'Project architect'], mission: ['Держать план и status.json в актуальном виде, отвечать на NEEDS PLAN, не писать код.', 'Keep the plan and status.json current, answer NEEDS PLAN, write no code.'] }),
]);
export function cyclePresetFields(id, { language = 'ru', moduleTitle = '' } = {}) {
  const p = CYCLE_PRESETS.find((x) => x.id === id);
  if (!p) return null;
  const i = language === 'en' ? 1 : 0;
  const suffix = moduleTitle ? (i ? ` Module: ${moduleTitle}.` : ` Модуль: ${moduleTitle}.`) : '';
  return { role: p.role, name: p.name[i], mission: p.mission[i] + suffix };
}

/**
 * «+N итераций» quick buttons for one lane: body for the EXISTING confirm dialog of
 * POST /api/control {action:'cap'} (monitor.mjs setCap). Never sent from here.
 * @param {{ n: number, cap?: number, capUsed?: number }} lane
 * @param {{ capMax?: number, steps?: number[] }} [opts]
 */
export function iterationPresets(lane, { capMax = 200, steps = [5, 10, 20] } = {}) {
  const n = Number(lane?.n);
  if (!Number.isFinite(n)) return [];
  const base = Math.max(Number(lane.cap) || 0, Number(lane.capUsed) || 0);
  return steps
    .map((step) => ({ step, value: Math.min(capMax, base + step) }))
    .filter((p, i, all) => p.value > base && all.findIndex((x) => x.value === p.value) === i)
    .map((p) => ({ label: `+${p.value - base}`, body: { action: 'cap', lane: n, value: p.value }, needsConfirm: true }));
}
