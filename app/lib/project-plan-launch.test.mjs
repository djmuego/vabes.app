import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_SUBSECTIONS,
  DEFAULT_PROJECT_SUB,
  planBarTone,
  formatPlanPercent,
  renderPlanMap,
  renderProjectCyclesPanel,
  renderProjectWorkspace,
  renderProjectList,
} from './project-plan-launch.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

test('renderProjectList shows pick buttons', () => {
  const html = renderProjectList({
    esc,
    language: 'ru',
    projects: [{
      key: 'vabes', name: 'Vabes', lamp: 'red', on: 1, total: 3,
      description: 'Табло циклов по модулям.',
      verified: 52, written: 4, planState: 'ok',
      openDecisions: 2, taskCount: 5,
    }],
  });
  assert.match(html, /data-project-pick="vabes"/);
  assert.match(html, /Выбери проект/);
  assert.match(html, /Стадия.*52%/);
  assert.match(html, /ppl-list-desc/);
});

test('ten project subsections including header', () => {
  assert.equal(PROJECT_SUBSECTIONS.length, 10);
  assert.equal(DEFAULT_PROJECT_SUB, 'plan-launch');
});

test('plan bar tones', () => {
  assert.equal(planBarTone(60), 'blue');
  assert.equal(planBarTone(30), 'gold');
  assert.equal(planBarTone(10), 'red');
  assert.equal(planBarTone(null), 'muted');
});

test('formatPlanPercent', () => {
  assert.equal(formatPlanPercent(42, { language: 'ru' }), '42%');
  assert.equal(formatPlanPercent(null, { language: 'en' }), 'no data');
});

test('renderPlanMap no-data', () => {
  const html = renderPlanMap({ state: 'no-data', reason: 'api-unavailable' }, { esc, language: 'ru' });
  assert.match(html, /нет данных плана/i);
  assert.match(html, /api-unavailable/);
});

test('renderProjectCyclesPanel lists lanes', () => {
  const html = renderProjectCyclesPanel({
    esc,
    language: 'ru',
    projectKey: 'pulsatoria',
    lanes: [{ n: 14, lane: 'IMPLEMENT', vendor: 'Cursor', stateLabel: 'ожидание', power: 'on', cap: 20, capUsed: 3 }],
  });
  assert.match(html, /data-tog="14"/);
  assert.match(html, /IMPLEMENT/);
});

test('renderProjectWorkspace includes map and launch tray', () => {
  const html = renderProjectWorkspace({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    power: { on: 1, total: 3 },
    activeSub: 'plan-launch',
  });
  assert.match(html, /План и запуск/);
  assert.match(html, /Карта модулей/);
  assert.match(html, /data-plan-launch="start"/);
  assert.match(html, /data-project-sub="cycles"/);
  assert.match(html, /data-plan-filter="owner"/);
});

test('renderProjectWorkspace tasks now with filter', () => {
  const html = renderProjectWorkspace({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    power: { on: 1, total: 3 },
    activeSub: 'plan-launch',
    taskFilter: 'all',
    projectStatus: { tasks: { 'P0-X': 'fix tablo' }, decisions: [] },
    lanes: [],
  });
  assert.match(html, /P0-X/);
  assert.match(html, /ppl-task-list/);
  assert.match(html, /data-project-back/);
});
