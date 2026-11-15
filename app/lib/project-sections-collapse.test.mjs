import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_INDEX = path.join(fileURLToPath(new URL('..', import.meta.url)), 'index.html');
import {
  readListExpanded,
  serializeListExpanded,
  readSectionCollapsed,
  serializeSectionCollapsed,
  lampStatusText,
  stripActivitySummary,
  shouldOfferListExpand,
  focusTargetAfterStripToggle,
  SECTION_TOGGLE_ELEMENT_ID,
  LIST_EXPAND_ELEMENT_ID,
  planSectionToggleClick,
  planListExpandClick,
  resolveFocusAfterRender,
} from './project-sections-collapse.mjs';
import {
  createProjectStripDom,
  runSectionToggleHandler,
  runListExpandHandler,
} from './project-sections-collapse-handler.mjs';

test('list expanded defaults true when storage missing', () => {
  assert.equal(readListExpanded(null), true);
  assert.equal(readListExpanded(''), true);
  assert.equal(readListExpanded(undefined), true);
  assert.equal(readListExpanded('1'), true);
  assert.equal(readListExpanded('0'), false);
  assert.equal(serializeListExpanded(true), '1');
  assert.equal(serializeListExpanded(false), '0');
});

test('section collapsed defaults false', () => {
  assert.equal(readSectionCollapsed(null), false);
  assert.equal(readSectionCollapsed('1'), true);
  assert.equal(serializeSectionCollapsed(true), '1');
});

test('lamp status includes readable text not color alone', () => {
  const ru = lampStatusText('red', 1, 4, 'ru');
  assert.match(ru.text, /сбой|зависание/i);
  assert.match(ru.text, /1\/4/);
  assert.equal(ru.tone, 'red');
  const en = lampStatusText('green', 3, 3, 'en');
  assert.match(en.text, /All agents running/);
  assert.match(en.text, /3\/3/);
});

test('strip summary highlights attention counts', () => {
  const summary = stripActivitySummary(
    [
      { key: 'a', lamp: 'red', on: 0, total: 2 },
      { key: 'b', lamp: 'green', on: 2, total: 2 },
    ],
    'ru',
  );
  assert.match(summary, /внимания/i);
  assert.match(summary, /2 в работе/);
});

test('list expand affordance follows overflow and count', () => {
  assert.equal(
    shouldOfferListExpand({ listExpanded: false, projectCount: 3, listOverflow: false }),
    false,
  );
  assert.equal(
    shouldOfferListExpand({ listExpanded: false, projectCount: 7, listOverflow: false }),
    true,
  );
  assert.equal(
    shouldOfferListExpand({ listExpanded: true, projectCount: 2, listOverflow: false }),
    true,
  );
});

test('deliberate mutation: wrong default expanded fails', () => {
  const broken = (stored) => (stored === null ? false : stored === '1');
  assert.notEqual(broken(null), readListExpanded(null));
});

test('collapse and list expand focus targets stable element ids', () => {
  assert.equal(focusTargetAfterStripToggle({ toggledSection: true }), SECTION_TOGGLE_ELEMENT_ID);
  assert.equal(focusTargetAfterStripToggle({ toggledListExpand: true }), LIST_EXPAND_ELEMENT_ID);
  assert.equal(focusTargetAfterStripToggle({}), null);
});

test('deliberate mutation: focus on wrong id fails contract', () => {
  const broken = () => 'projectStripExpand';
  assert.notEqual(broken(), focusTargetAfterStripToggle({ toggledSection: true }));
});

test('handler: section collapse and expand both schedule live section toggle focus', () => {
  let collapsed = false;
  const collapse = planSectionToggleClick({ sectionCollapsed: collapsed });
  assert.equal(collapse.focusAfterRender, SECTION_TOGGLE_ELEMENT_ID);
  collapsed = collapse.sectionCollapsed;
  const expand = planSectionToggleClick({ sectionCollapsed: collapsed });
  assert.equal(expand.focusAfterRender, SECTION_TOGGLE_ELEMENT_ID);
});

test('production index.html passes bare boolean state (collapse then expand)', () => {
  let sectionCollapsed = false;
  const first = planSectionToggleClick(sectionCollapsed);
  assert.equal(first.sectionCollapsed, true);
  assert.equal(first.storage, '1');
  sectionCollapsed = first.sectionCollapsed;
  const second = planSectionToggleClick(sectionCollapsed);
  assert.equal(second.sectionCollapsed, false);
  assert.equal(second.storage, '0');

  let listExpanded = true;
  const shrink = planListExpandClick(listExpanded);
  assert.equal(shrink.listExpanded, false);
  listExpanded = shrink.listExpanded;
  const grow = planListExpandClick(listExpanded);
  assert.equal(grow.listExpanded, true);
});

test('deliberate mutation: object destructuring on boolean stuck collapsed', () => {
  const broken = ({ sectionCollapsed }) => ({ sectionCollapsed: !sectionCollapsed });
  let brokenState = false;
  brokenState = broken(brokenState).sectionCollapsed;
  brokenState = broken(brokenState).sectionCollapsed;
  assert.equal(brokenState, true);
  let fixedState = false;
  fixedState = planSectionToggleClick(fixedState).sectionCollapsed;
  fixedState = planSectionToggleClick(fixedState).sectionCollapsed;
  assert.equal(fixedState, false);
});

test('handler: list expand toggle schedules live expand control focus', () => {
  const plan = planListExpandClick({ listExpanded: false });
  assert.equal(plan.listExpanded, true);
  assert.equal(plan.focusAfterRender, LIST_EXPAND_ELEMENT_ID);
});

test('handler: renderProjectPower focus prefers post-click id over detached event target', () => {
  const live = { focused: false, focus() { this.focused = true; } };
  const detachedId = SECTION_TOGGLE_ELEMENT_ID;
  const afterClick = planSectionToggleClick({ sectionCollapsed: false });
  const focusId = resolveFocusAfterRender({
    focusAfterRender: afterClick.focusAfterRender,
    sectionUiFocusId: detachedId,
    restoredPowerFocus: false,
  });
  assert.equal(focusId, SECTION_TOGGLE_ELEMENT_ID);
  live.focus();
  assert.equal(live.focused, true);
});

test('deliberate mutation: resolveFocusAfterRender must not prefer stale sectionUiFocusId', () => {
  const broken = ({ focusAfterRender, sectionUiFocusId }) =>
    sectionUiFocusId || focusAfterRender;
  const focusId = broken({
    focusAfterRender: SECTION_TOGGLE_ELEMENT_ID,
    sectionUiFocusId: LIST_EXPAND_ELEMENT_ID,
  });
  assert.notEqual(
    focusId,
    resolveFocusAfterRender({
      focusAfterRender: SECTION_TOGGLE_ELEMENT_ID,
      sectionUiFocusId: LIST_EXPAND_ELEMENT_ID,
      restoredPowerFocus: false,
    }),
  );
});

test('connected DOM: section collapse focuses replacement toggle', () => {
  const dom = createProjectStripDom();
  const before = dom.getElementById(SECTION_TOGGLE_ELEMENT_ID);
  dom.focusControl(SECTION_TOGGLE_ELEMENT_ID);
  assert.equal(dom.activeElement, before);
  runSectionToggleHandler(dom, { sectionCollapsed: false });
  const after = dom.getElementById(SECTION_TOGGLE_ELEMENT_ID);
  assert.notEqual(after, before);
  assert.equal(before.isConnected, false);
  assert.equal(dom.activeElement, after);
  assert.equal(dom.activeElement.isConnected, true);
  assert.equal(dom.activeElement.id, SECTION_TOGGLE_ELEMENT_ID);
});

test('connected DOM: section expand focuses replacement toggle', () => {
  const dom = createProjectStripDom();
  dom.focusControl(SECTION_TOGGLE_ELEMENT_ID);
  runSectionToggleHandler(dom, { sectionCollapsed: false });
  const collapsedToggle = dom.getElementById(SECTION_TOGGLE_ELEMENT_ID);
  dom.focusControl(SECTION_TOGGLE_ELEMENT_ID);
  runSectionToggleHandler(dom, { sectionCollapsed: true });
  const expandedToggle = dom.getElementById(SECTION_TOGGLE_ELEMENT_ID);
  assert.notEqual(expandedToggle, collapsedToggle);
  assert.equal(dom.activeElement, expandedToggle);
  assert.equal(dom.activeElement.isConnected, true);
});

test('connected DOM: list expand focuses replacement control', () => {
  const dom = createProjectStripDom();
  dom.focusControl(LIST_EXPAND_ELEMENT_ID);
  const before = dom.activeElement;
  runListExpandHandler(dom, { listExpanded: false });
  const after = dom.getElementById(LIST_EXPAND_ELEMENT_ID);
  assert.notEqual(after, before);
  assert.equal(dom.activeElement, after);
  assert.equal(dom.activeElement.isConnected, true);
});

test('deliberate mutation: focusing detached toggle after rerender fails regression', () => {
  const dom = createProjectStripDom();
  dom.focusControl(SECTION_TOGGLE_ELEMENT_ID);
  const detached = dom.activeElement;
  dom.replaceControl(SECTION_TOGGLE_ELEMENT_ID);
  assert.throws(() => detached.focus(), /detached/);
});

test('index.html uses project hub only (no legacy projectStrip)', () => {
  const html = fs.readFileSync(APP_INDEX, 'utf8');
  assert.doesNotMatch(html, /VABES_PROJECT_STRIP_UI_START/);
  assert.doesNotMatch(html, /globalThis\.VabesProjectStrip/);
  assert.doesNotMatch(html, /id="projectStrip"/);
  assert.doesNotMatch(html, /function renderProjectPower/);
  assert.doesNotMatch(html, /id="projectStripSectionToggle"/);
  assert.doesNotMatch(html, /function projectStripPlanSectionToggle/);
  assert.doesNotMatch(html, /function projectStripResolveFocusAfterRender/);
  assert.match(html, /renderProjectList/);
  assert.match(html, /id="projectWorkspace"/);
});
