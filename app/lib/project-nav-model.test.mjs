import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_NAV_V2_STUB_PANEL_SUBS,
  projectNavModel,
  resolveLegacyProjectSub,
  nextActions,
  LEGACY_SUB_TO_NAV_V2,
} from './project-nav-model.mjs';

test('projectNavModel returns five sections without stub ids in tabs', () => {
  const model = projectNavModel({});
  assert.equal(model.length, 5);
  for (const section of model) {
    for (const tab of section.tabs) {
      assert.ok(!PROJECT_NAV_V2_STUB_PANEL_SUBS.has(tab.panelSub), tab.panelSub);
    }
  }
});

test('legacy id map covers listed subs and unknown goes to overview', () => {
  for (const id of Object.keys(LEGACY_SUB_TO_NAV_V2)) {
    const target = resolveLegacyProjectSub(id);
    assert.equal(target.section, LEGACY_SUB_TO_NAV_V2[id].section);
    assert.equal(target.panelSub, LEGACY_SUB_TO_NAV_V2[id].panelSub);
  }
  const unknown = resolveLegacyProjectSub('not-a-real-sub');
  assert.equal(unknown.section, 'overview');
  assert.equal(unknown.panelSub, 'plan');
});

test('nextActions priority and cap', () => {
  const many = nextActions({
    hasAnyData: true,
    openAlerts: 2,
    pendingAcceptance: 1,
    cyclesTotal: 4,
    cyclesOn: 0,
    hasPlanModules: true,
  });
  assert.equal(many.length, 3);
  assert.equal(many[0].kind, 'alerts');
  assert.equal(many[1].kind, 'merge');
  assert.equal(many[2].kind, 'cycles');
});

test('nextActions quiet line when nothing to do', () => {
  const quiet = nextActions({
    hasAnyData: true,
    openAlerts: 0,
    pendingAcceptance: 0,
    cyclesTotal: 2,
    cyclesOn: 2,
    hasPlanModules: true,
    lastEventAt: '22:40',
  });
  assert.equal(quiet.length, 1);
  assert.equal(quiet[0].kind, 'quiet');
  assert.match(quiet[0].label, /плану|track/i);
});

test('nextActions empty without data', () => {
  assert.deepEqual(nextActions({ hasAnyData: false }), []);
});