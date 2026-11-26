import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_PANELS, SECTION_ORDER, GO_KEYS, PROJECT_SHORTCUTS, shortcutLabel, isTypingTarget,
  resolveProjectShortcut, relatedProjectJumps, CYCLE_PRESETS, cyclePresetFields, iterationPresets,
} from './project-section-shortcuts.mjs';

const body = { tagName: 'BODY' };
const press = (key, extra = {}, state = {}) => resolveProjectShortcut({ key, target: body, ...extra }, { now: 1000, ...state });

test('every go-key and section points at a real panel', () => {
  for (const panel of [...Object.values(GO_KEYS), ...SECTION_ORDER]) assert.ok(PROJECT_PANELS.includes(panel), panel);
  assert.equal(new Set(Object.keys(GO_KEYS)).size, Object.keys(GO_KEYS).length);
  for (const s of PROJECT_SHORTCUTS) assert.notEqual(shortcutLabel(s.panel || s.kind), String(s.panel || s.kind));
  assert.equal(shortcutLabel('cycles', 'en'), 'Agents');
});

test('g then c opens Циклы; the sequence expires after 1.5 s', () => {
  const first = press('g');
  assert.equal(first.pending, 'g'); assert.equal(first.action, null); assert.equal(first.preventDefault, true);
  assert.deepEqual(press('c', {}, { pending: 'g', pendingAt: 1000, now: 1500 }).action, { kind: 'panel', panel: 'cycles' });
  assert.equal(press('c', {}, { pending: 'g', pendingAt: 1000, now: 3000 }).action, null);
  assert.equal(press('x', {}, { pending: 'g', pendingAt: 1000, now: 1100 }).action, null);
});

test('Alt+digit jumps to a section; Ctrl/Meta combos are left to the browser', () => {
  assert.deepEqual(press('3', { altKey: true }).action, { kind: 'panel', panel: 'cycles' });
  assert.equal(press('9', { altKey: true }).action, null);
  assert.equal(press('g', { ctrlKey: true }).preventDefault, false);
  assert.equal(press('n', { metaKey: true }).action, null);
});

test('[ and ] cycle through sections from the active panel', () => {
  assert.equal(press(']', {}, { activePanel: 'execution' }).action.panel, 'merge');
  assert.equal(press('[', {}, { activePanel: 'overview' }).action.panel, 'files');
  assert.equal(press(']', {}, { activePanel: 'module-card' }).action.panel, 'cycles');
});

test('n, b and ? map to actions that reuse existing UI', () => {
  assert.equal(press('n').action.kind, 'new-cycle');
  assert.equal(press('B').action.kind, 'batch-controls');
  assert.equal(press('?').action.kind, 'help');
});

test('typing, IME composition and open dialogs never trigger shortcuts', () => {
  assert.equal(resolveProjectShortcut({ key: 'n', target: { tagName: 'INPUT', type: 'text' } }).action, null);
  assert.equal(resolveProjectShortcut({ key: 'n', target: { tagName: 'TEXTAREA' } }).action, null);
  assert.equal(resolveProjectShortcut({ key: 'n', target: { tagName: 'DIV', isContentEditable: true } }).action, null);
  assert.equal(resolveProjectShortcut({ key: 'n', target: body, isComposing: true }).action, null);
  assert.equal(resolveProjectShortcut({ key: 'n', target: body }, { dialogOpen: true }).action, null);
  assert.equal(isTypingTarget({ tagName: 'INPUT', type: 'checkbox' }), false);
  assert.equal(isTypingTarget(null), false);
});

test('related jumps link Обзор / Работа / Приёмка without pointing at self', () => {
  const ov = relatedProjectJumps('overview', { openAlerts: 2, interrupted: [17] });
  assert.deepEqual(ov.map((j) => j.panel), ['alerts', 'cycles', 'modules']);
  assert.match(ov[1].label, /Прерванные итерации \(1\)/);
  assert.ok(!relatedProjectJumps('cycles', { interrupted: [17] }).some((j) => j.panel === 'cycles'));
  assert.deepEqual(relatedProjectJumps('module-card').map((j) => j.panel), ['cycles', 'board']);
  assert.equal(relatedProjectJumps('execution', { language: 'en' })[0].label, 'Agent cards');
  assert.ok(relatedProjectJumps('board', { openAlerts: 1, interrupted: [1], pendingMerge: 3 }).length <= 4);
});

test('cycle presets fill wizard fields and mention the module', () => {
  assert.deepEqual(CYCLE_PRESETS.map((p) => p.role), ['coder', 'reviewer', 'architect']);
  const f = cyclePresetFields('coder', { moduleTitle: 'Чаты' });
  assert.equal(f.role, 'coder'); assert.match(f.mission, /Модуль: Чаты\.$/);
  assert.equal(cyclePresetFields('nope'), null);
  assert.match(cyclePresetFields('reviewer', { language: 'en' }).name, /reviewer/i);
});

test('+N iteration presets build a confirm-only cap body, clamped to capMax', () => {
  assert.deepEqual(iterationPresets({ n: 16, cap: 100, capUsed: 10 }).map((p) => p.body), [
    { action: 'cap', lane: 16, value: 105 }, { action: 'cap', lane: 16, value: 110 }, { action: 'cap', lane: 16, value: 120 }]);
  const near = iterationPresets({ n: 18, cap: 195, capUsed: 195 });
  assert.deepEqual(near.map((p) => p.label), ['+5']);
  assert.ok(near.every((p) => p.needsConfirm));
  assert.deepEqual(iterationPresets({ n: 1, cap: 200 }), []);
  assert.deepEqual(iterationPresets({}), []);
  assert.equal(iterationPresets({ n: 9, cap: 0, capUsed: 3 })[0].body.value, 8);
});
