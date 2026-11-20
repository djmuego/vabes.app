import test from 'node:test';
import assert from 'node:assert/strict';
import {
  planningArchitectChannelsForUi,
  planningArchitectRouteForUi,
  planningExecutorPowerForUi,
  normalizePlanningRouteSelection,
  planningRouteToArchitectProvider,
  PLANNING_MVP_ARCHITECT_CHANNEL_IDS,
  PLANNING_ARCHITECT_ROUTE_AUTO_ID,
  PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  resolveProjectPlanningHeroId,
  projectPlanningArchitectNickname,
} from './planning-compose-options.mjs';

test('PLANNING_DEFAULT_ARCHITECT_CHANNEL is claude (AUD-01)', () => {
  assert.equal(PLANNING_DEFAULT_ARCHITECT_CHANNEL, 'claude');
});

test('architect route lists model channels, not MCP tool servers', () => {
  const mvp = planningArchitectChannelsForUi({ advanced: false });
  assert.equal(mvp.length, PLANNING_MVP_ARCHITECT_CHANNEL_IDS.length);
  assert.ok(mvp.every((c) => PLANNING_MVP_ARCHITECT_CHANNEL_IDS.includes(c.id)));
  const adv = planningArchitectChannelsForUi({ advanced: true });
  assert.ok(adv.length > mvp.length);
  assert.ok(adv.some((c) => c.id === 'gemini'));
  assert.ok(adv.every((c) => c.id !== 'github' && c.id !== 'mcp-vibes-app'));
});

test('MVP executor shows Auto label only', () => {
  const mvp = planningExecutorPowerForUi({ advanced: false, language: 'ru' });
  assert.equal(mvp.length, 1);
  assert.match(mvp[0].labelRu, /Авто \(MVP\)/);
});

test('registry planningHero overrides key default', () => {
  assert.equal(
    resolveProjectPlanningHeroId({ projectKey: 'vabes', project: { planningHero: '03-ada' } }),
    '03-ada',
  );
  assert.equal(resolveProjectPlanningHeroId({ projectKey: 'vabes' }), '09-adam');
});

test('vabes project-local architect is Adam (09-adam), not portfolio Vabes', () => {
  assert.equal(resolveProjectPlanningHeroId({ projectKey: 'vabes' }), '09-adam');
  assert.equal(projectPlanningArchitectNickname('vabes', '09-adam', 'ru'), 'Адам');
  assert.equal(projectPlanningArchitectNickname('vabes', '09-adam', 'en'), 'Adam');
});

test('architect route select lists auto and CLI options', () => {
  const mvp = planningArchitectRouteForUi({ advanced: false, language: 'ru' });
  assert.ok(mvp.some((o) => o.id === PLANNING_ARCHITECT_ROUTE_AUTO_ID));
  assert.ok(mvp.some((o) => o.id === 'cursor'));
  assert.equal(normalizePlanningRouteSelection(''), PLANNING_ARCHITECT_ROUTE_AUTO_ID);
  assert.equal(planningRouteToArchitectProvider('auto'), undefined);
  assert.equal(planningRouteToArchitectProvider('cursor'), 'cursor');
});
