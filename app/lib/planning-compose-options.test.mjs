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
} from './planning-compose-options.mjs';

test('MVP architect channels hide MCP/API by default', () => {
  const mvp = planningArchitectChannelsForUi({ advanced: false });
  assert.equal(mvp.length, PLANNING_MVP_ARCHITECT_CHANNEL_IDS.length);
  assert.ok(mvp.every((c) => PLANNING_MVP_ARCHITECT_CHANNEL_IDS.includes(c.id)));
  const adv = planningArchitectChannelsForUi({ advanced: true });
  assert.ok(adv.length > mvp.length);
  assert.ok(adv.some((c) => c.id === 'github'));
});

test('MVP executor shows Auto label only', () => {
  const mvp = planningExecutorPowerForUi({ advanced: false, language: 'ru' });
  assert.equal(mvp.length, 1);
  assert.match(mvp[0].labelRu, /Авто \(MVP\)/);
});

test('architect route select lists auto and CLI options', () => {
  const mvp = planningArchitectRouteForUi({ advanced: false, language: 'ru' });
  assert.ok(mvp.some((o) => o.id === PLANNING_ARCHITECT_ROUTE_AUTO_ID));
  assert.ok(mvp.some((o) => o.id === 'cursor'));
  assert.equal(normalizePlanningRouteSelection(''), PLANNING_ARCHITECT_ROUTE_AUTO_ID);
  assert.equal(planningRouteToArchitectProvider('auto'), undefined);
  assert.equal(planningRouteToArchitectProvider('cursor'), 'cursor');
});
