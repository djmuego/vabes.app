import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  evaluateStandards,
  buildProjectExecutionGraph,
  buildModuleExecutionGraphs,
  enrichPlanWithStandardsAndGraphs,
} from './plan-standards.mjs';

const root = path.resolve('D:/project/vabes.app');

test('evaluateStandards on Vabes repo', () => {
  const doc = { modules: [{ id: 'a', group: 'g', slices: ['X'] }] };
  const ev = evaluateStandards(root, doc);
  assert.ok(ev.total >= 6);
  assert.ok(ev.percent != null);
  assert.ok(ev.met >= 1);
});

test('execution graphs from history points', () => {
  const points = [
    {
      at: '2026-11-07',
      verified: 40,
      written: 20,
      moduleCount: 5,
      modules: [{ id: 'plan-api', verified: 50, written: 30 }],
    },
    {
      at: '2026-11-08',
      verified: 52,
      written: 35,
      moduleCount: 5,
      modules: [{ id: 'plan-api', verified: 60, written: 40 }],
    },
  ];
  const project = buildProjectExecutionGraph(points);
  assert.equal(project.state, 'ok');
  assert.equal(project.points.length, 2);
  const mods = buildModuleExecutionGraphs(points, ['plan-api', 'missing']);
  assert.equal(mods['plan-api'].state, 'ok');
  assert.equal(mods.missing.state, 'no-data');
});

test('enrichPlan merges readiness', () => {
  const body = { state: 'ok', source: 'estimate', totals: { verified: 30, written: 20 } };
  const doc = { modules: [{ id: 'm', group: 'g', slices: ['A'] }] };
  const dispatch = path.join(root, '.dispatch');
  const out = enrichPlanWithStandardsAndGraphs(body, doc, dispatch);
  assert.ok(out.readiness);
  assert.ok(out.standards);
  assert.ok(out.graphs?.project);
  assert.equal(out.readiness.verified, 30);
});
