import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchTaskToModule,
  buildProjectTaskRows,
  filterProjectTaskRows,
  launchCapacitySummary,
} from './plan-project-tasks.mjs';

const plan = {
  state: 'ok',
  groups: [
    {
      id: 'plan',
      title: 'Plan',
      modules: [{ id: 'project-plan', title: 'Project page', slices: ['PLAN-', 'W143'] }],
    },
  ],
};

test('matchTaskToModule picks longest prefix', () => {
  const m = matchTaskToModule(plan, 'PLAN-INTEG');
  assert.equal(m?.id, 'project-plan');
});

test('filter owner keeps decisions', () => {
  const rows = buildProjectTaskRows({
    tasks: { 'PLAN-X': 'build' },
    lanes: [],
    decisions: [{ id: 'D1', what: 'approve', answered: false }],
    plan,
  });
  assert.equal(filterProjectTaskRows(rows, 'owner').length, 1);
  assert.equal(filterProjectTaskRows(rows, 'all').length, 2);
});

test('launchCapacitySummary sums caps', () => {
  const s = launchCapacitySummary([{ cap: 20, capUsed: 5, power: 'off' }, { cap: 10, capUsed: 10 }]);
  assert.equal(s.capLeft, 15);
  assert.equal(s.stopped, 1);
});
