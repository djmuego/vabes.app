/** Shared project strip / section collapse preferences (UI-PROJECT-COLLAPSE). No DOM or control API. */

export const LIST_EXPANDED_STORAGE_KEY = 'projectStrip.expanded';
export const SECTION_COLLAPSED_STORAGE_KEY = 'projectStrip.sectionCollapsed';
export const SECTION_TOGGLE_ELEMENT_ID = 'projectStripSectionToggle';
export const LIST_EXPAND_ELEMENT_ID = 'projectStripExpand';

/**
 * Which control should receive focus after renderProjectPower (live node by id, never event.target).
 * @param {{ toggledSection?: boolean, toggledListExpand?: boolean }} action
 * @returns {string|null}
 */
export function focusTargetAfterStripToggle(action = {}) {
  if (action.toggledSection) return SECTION_TOGGLE_ELEMENT_ID;
  if (action.toggledListExpand) return LIST_EXPAND_ELEMENT_ID;
  return null;
}

/** @param {boolean|{ sectionCollapsed: boolean }} state — index.html passes a bare boolean. */
export function planSectionToggleClick(state) {
  const sectionCollapsed =
    state !== null && typeof state === 'object' ? state.sectionCollapsed : Boolean(state);
  const next = !sectionCollapsed;
  return {
    sectionCollapsed: next,
    storage: serializeSectionCollapsed(next),
    focusAfterRender: focusTargetAfterStripToggle({ toggledSection: true }),
  };
}

/** @param {boolean|{ listExpanded: boolean }} state — index.html passes a bare boolean. */
export function planListExpandClick(state) {
  const listExpanded =
    state !== null && typeof state === 'object' ? state.listExpanded : Boolean(state);
  const next = !listExpanded;
  return {
    listExpanded: next,
    storage: serializeListExpanded(next),
    focusAfterRender: focusTargetAfterStripToggle({ toggledListExpand: true }),
  };
}

/** End of renderProjectPower focus branch (live id by getElementById, never event.target). */
export function resolveFocusAfterRender({
  focusAfterRender = null,
  sectionUiFocusId = null,
  restoredPowerFocus = false,
} = {}) {
  if (focusAfterRender) return focusAfterRender;
  if (sectionUiFocusId && !restoredPowerFocus) return sectionUiFocusId;
  return null;
}

/** Same capture branch as renderProjectPower in index.html. */
export function captureSectionUiFocusId(activeElement, powerContains) {
  const el = activeElement;
  if (!el?.id || powerContains(el)) return null;
  if (el.id === SECTION_TOGGLE_ELEMENT_ID || el.id === LIST_EXPAND_ELEMENT_ID) return el.id;
  return null;
}

/** End-of-renderProjectPower focus tail (live id via getElementById, never event.target). */
export function applyFocusAfterStripRender({
  pendingFocusAfterRender = null,
  sectionUiFocusId = null,
  restoredPowerFocus = false,
  focusElementById,
  clearPendingFocus = () => {},
} = {}) {
  const focusAfter = resolveFocusAfterRender({
    focusAfterRender: pendingFocusAfterRender,
    sectionUiFocusId,
    restoredPowerFocus,
  });
  if (pendingFocusAfterRender) clearPendingFocus();
  if (focusAfter && typeof focusElementById === 'function') focusElementById(focusAfter);
  return focusAfter;
}

/** Default expanded when the user has never set a preference (spec: existing users stay expanded). */
export function readListExpanded(stored) {
  if (stored === null || stored === undefined || stored === '') return true;
  return stored === '1';
}

export function serializeListExpanded(expanded) {
  return expanded ? '1' : '0';
}

/** Whole strip compact mode; default false (show project chips). */
export function readSectionCollapsed(stored) {
  if (stored === null || stored === undefined || stored === '') return false;
  return stored === '1';
}

export function serializeSectionCollapsed(collapsed) {
  return collapsed ? '1' : '0';
}

const tr = (language, ru, en) => (String(language).toLowerCase().startsWith('en') ? en : ru);

/** Visible status line for a project power chip (not color-only). */
export function lampStatusText(lamp, on, total, language = 'ru') {
  const tone = ['green', 'red', 'amber', 'gray'].includes(lamp) ? lamp : 'gray';
  const labels = {
    green: tr(language, 'Все циклы работают', 'All agents running'),
    red: tr(language, 'Есть сбой или зависание', 'Crash or stall'),
    amber: tr(language, 'Часть циклов не работает', 'Some agents stopped'),
    gray: tr(language, 'Выключено', 'Stopped'),
  };
  const count =
    Number.isFinite(on) && Number.isFinite(total) && total > 0
      ? ` · ${on}/${total}`
      : '';
  return { text: labels[tone] + count, tone };
}

/**
 * One-line activity summary for the compact strip (attention without relying on lamp color alone).
 * @param {Array<{ lamp?: string, on?: number, total?: number }>} projects
 */
export function stripActivitySummary(projects, language = 'ru') {
  const list = Array.isArray(projects) ? projects.filter((p) => p && p.key !== 'all') : [];
  const red = list.filter((p) => p.lamp === 'red').length;
  const amber = list.filter((p) => p.lamp === 'amber').length;
  const running = list.reduce((sum, p) => sum + (Number.isFinite(p.on) ? p.on : 0), 0);
  if (!list.length) {
    return tr(language, 'Проектов пока нет', 'No projects yet');
  }
  if (red) {
    return tr(
      language,
      `${red} ${red === 1 ? 'проект требует' : 'проекта требуют'} внимания · ${running} в работе`,
      `${red} project${red === 1 ? '' : 's'} need attention · ${running} running`,
    );
  }
  if (amber) {
    return tr(
      language,
      `Частично включено · ${running} в работе`,
      `Partly enabled · ${running} running`,
    );
  }
  return tr(
    language,
    `${list.length} ${list.length === 1 ? 'проект' : 'проекта'} · ${running} в работе`,
    `${list.length} project${list.length === 1 ? '' : 's'} · ${running} running`,
  );
}

/** When to show the secondary “expand list height/wrap” control (unchanged semantics). */
export function shouldOfferListExpand({ listExpanded, projectCount, listOverflow }) {
  if (listExpanded) return true;
  if (projectCount > 6) return true;
  return Boolean(listOverflow);
}
