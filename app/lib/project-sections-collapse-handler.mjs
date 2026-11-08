/**
 * DOM test harness for production strip handlers (app/lib/project-sections-collapse.mjs).
 */
import {
  planSectionToggleClick,
  planListExpandClick,
  captureSectionUiFocusId,
  applyFocusAfterStripRender,
  SECTION_TOGGLE_ELEMENT_ID,
  LIST_EXPAND_ELEMENT_ID,
} from './project-sections-collapse.mjs';

export {
  planSectionToggleClick,
  planListExpandClick,
  captureSectionUiFocusId,
  applyFocusAfterStripRender,
  SECTION_TOGGLE_ELEMENT_ID,
  LIST_EXPAND_ELEMENT_ID,
} from './project-sections-collapse.mjs';

/** Minimal connected DOM with replaceable controls (same ids as the live strip). */
export function createProjectStripDom() {
  const byId = new Map();
  let activeElement = null;

  const makeButton = (id) => {
    let connected = true;
    const el = {
      id,
      tabIndex: 0,
      isConnected: true,
      focus() {
        if (!connected) throw new Error('focus on detached node');
        activeElement = el;
      },
      disconnect() {
        connected = false;
        el.isConnected = false;
        if (activeElement === el) activeElement = null;
      },
    };
    byId.set(id, el);
    return el;
  };

  const power = { contains(node) {
    return node?.dataset?.projectOpen != null;
  } };

  makeButton(SECTION_TOGGLE_ELEMENT_ID);
  makeButton(LIST_EXPAND_ELEMENT_ID);

  return {
    get activeElement() {
      return activeElement;
    },
    getElementById(id) {
      const node = byId.get(id);
      return node?.isConnected ? node : null;
    },
    /** Simulates renderProjectPower replacing strip controls (worst case for focus). */
    replaceControl(id) {
      const prev = byId.get(id);
      if (prev) prev.disconnect();
      byId.set(id, makeButton(id));
    },
    simulateRenderAfterSectionUiClick({ focusAfterRender }) {
      if (focusAfterRender) this.replaceControl(focusAfterRender);
    },
    captureSectionUiFocusId() {
      return captureSectionUiFocusId(activeElement, el => power.contains(el));
    },
    focusById(id) {
      this.getElementById(id)?.focus();
    },
    focusControl(id) {
      byId.get(id)?.focus();
    },
  };
}

/** Section toggle click path (index.html #projectStripSectionToggle). */
export function runSectionToggleHandler(dom, state) {
  const plan = planSectionToggleClick({ sectionCollapsed: state.sectionCollapsed });
  state.sectionCollapsed = plan.sectionCollapsed;
  const sectionUiFocusId = dom.captureSectionUiFocusId();
  dom.simulateRenderAfterSectionUiClick({ focusAfterRender: plan.focusAfterRender });
  applyFocusAfterStripRender({
    pendingFocusAfterRender: plan.focusAfterRender,
    sectionUiFocusId,
    restoredPowerFocus: false,
    focusElementById: id => dom.focusById(id),
  });
  return state;
}

/** List expand click path (index.html #projectStripExpand). */
export function runListExpandHandler(dom, state) {
  const plan = planListExpandClick({ listExpanded: state.listExpanded });
  state.listExpanded = plan.listExpanded;
  const sectionUiFocusId = dom.captureSectionUiFocusId();
  dom.simulateRenderAfterSectionUiClick({ focusAfterRender: plan.focusAfterRender });
  applyFocusAfterStripRender({
    pendingFocusAfterRender: plan.focusAfterRender,
    sectionUiFocusId,
    restoredPowerFocus: false,
    focusElementById: id => dom.focusById(id),
  });
  return state;
}
