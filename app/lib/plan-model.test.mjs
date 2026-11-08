import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  aggregateWeightedPercent,
  buildPlanView,
  compareProjectPriority,
  loadPlanFromDispatchDir,
  normalizeProjectPriority,
  readinessPhaseFromVerified,
  parseJsonDocument,
  planResponseForProject,
  validateModulesDocument,
} from './plan-model.mjs';
import { handlePlanApiGet as handlePlanApiGetRoute } from './monitor-plan-api.mjs';

const LUNA_MODULES = 'D:\\project\\AI-Assistant-Luna\\.dispatch\\modules.json';
const FIXTURES = path.join(import.meta.dirname, 'fixtures', 'plan');

test('parseJsonDocument: broken JSON returns reason without throw', () => {
  const bad = parseJsonDocument('{ "v": ');
  assert.equal(bad.ok, false);
  assert.match(String(bad.reason), /invalid|Unexpected/i);
});

test('validateModulesDocument rejects non-object', () => {
  assert.equal(validateModulesDocument(null).ok, false);
  assert.equal(validateModulesDocument([]).ok, false);
});

test('validateModulesDocument rejects null group or module entries', () => {
  assert.equal(
    validateModulesDocument({ groups: [null], modules: [] }).reason,
    'groups[0]-invalid',
  );
  assert.equal(
    validateModulesDocument({ groups: [], modules: [null] }).reason,
    'modules[0]-invalid',
  );
  assert.equal(
    validateModulesDocument({ groups: ['x'], modules: [] }).reason,
    'groups[0]-invalid',
  );
});

test('validateModulesDocument rejects invalid weights map', () => {
  assert.equal(
    validateModulesDocument({ groups: [], modules: [], weights: 'bad' }).reason,
    'weights-invalid',
  );
  assert.equal(
    validateModulesDocument({ groups: [], modules: [], weights: { S: 0 } }).reason,
    'weights-invalid',
  );
});

test('malformed module shape in modules.json → no-data without throw', () => {
  const out = loadPlanFromDispatchDir(FIXTURES, {
    exists: (p) => p.endsWith('modules.json'),
    readFile: (p) =>
      p.endsWith('modules.json')
        ? JSON.stringify({ project: 't', groups: [{ id: 'g', title: 'G' }], modules: [null] })
        : null,
  });
  assert.equal(out.state, 'no-data');
  assert.match(out.reason, /modules\[0\]-invalid/);
});

test('validateModulesDocument rejects non-numeric estimate pct/written', () => {
  assert.equal(
    validateModulesDocument({
      groups: [],
      modules: [{ id: 'a', estimate: 'not-an-object' }],
    }).reason,
    'modules[0]-estimate-not-object',
  );
  const bad = validateModulesDocument({
    groups: [{ id: 'g', title: 'G' }],
    modules: [{ id: 'a', group: 'g', estimate: { pct: 'nope', written: 'bad' } }],
  });
  assert.equal(bad.ok, false);
  assert.match(bad.reason, /estimate-pct-invalid/);
});

test('malformed estimate in modules.json → top-level no-data via loadPlanFromDispatchDir', () => {
  const out = loadPlanFromDispatchDir(FIXTURES, {
    exists: (p) => p.endsWith('modules.json'),
    readFile: (p) =>
      p.endsWith('modules.json')
        ? JSON.stringify({
            project: 't',
            groups: [{ id: 'g', title: 'G' }],
            modules: [{ id: 'a', group: 'g', weight: 'M', estimate: { pct: 'nope', written: 'bad' }, slices: [] }],
          })
        : null,
  });
  assert.equal(out.state, 'no-data');
  assert.match(out.reason, /estimate-pct-invalid/);
});

test('coercible non-number estimate values → no-data at loader boundary', () => {
  const cases = [
    { pct: null, written: 10 },
    { pct: '', written: 10 },
    { pct: '   ', written: 10 },
    { pct: true, written: 10 },
    { pct: 25, written: null },
    { pct: 25, written: '' },
  ];
  for (const estimate of cases) {
    const out = loadPlanFromDispatchDir(FIXTURES, {
      exists: (p) => p.endsWith('modules.json'),
      readFile: (p) =>
        p.endsWith('modules.json')
          ? JSON.stringify({
              project: 't',
              groups: [{ id: 'g', title: 'G' }],
              modules: [{ id: 'a', group: 'g', weight: 'M', estimate, slices: [] }],
            })
          : null,
    });
    assert.equal(out.state, 'no-data', JSON.stringify(estimate));
    assert.match(out.reason, /estimate-(pct|written)-invalid/);
  }
});

test('absent optional estimate fields still validate', () => {
  const out = validateModulesDocument({
    groups: [{ id: 'g', title: 'G' }],
    modules: [{ id: 'a', group: 'g', weight: 'M', estimate: { pct: 25 } }],
  });
  assert.equal(out.ok, true);
});

test('empty modules list: ok state with zero totals', () => {
  const emptyDir = path.join(FIXTURES, 'empty-dispatch');
  const out = loadPlanFromDispatchDir(emptyDir, {
    exists: (p) => p.endsWith('modules.json'),
    readFile: (p) => {
      if (p.endsWith('modules.json')) {
        return JSON.stringify({ v: 0, project: 'x', groups: [], modules: [] });
      }
      return null;
    },
  });
  assert.equal(out.state, 'ok');
  assert.equal(out.totals.moduleCount, 0);
  assert.equal(out.note, 'empty-modules');
});

test('broken modules.json → no-data, never throws', () => {
  const out = loadPlanFromDispatchDir(FIXTURES, {
    exists: (p) => p.endsWith('broken-modules.json') || p.endsWith('modules.json'),
    readFile: (p) => {
      if (p.endsWith('modules.json')) return '{ not json';
      return null;
    },
  });
  assert.equal(out.state, 'no-data');
  assert.match(out.reason, /modules\.json/);
});

test('Luna modules.json loads and yields weighted estimate totals', { skip: !fs.existsSync(LUNA_MODULES) }, () => {
  const dispatchDir = path.dirname(LUNA_MODULES);
  const out = loadPlanFromDispatchDir(dispatchDir);
  assert.equal(out.state, 'ok');
  assert.equal(out.project, 'luna');
  assert.ok(out.totals.moduleCount >= 30);
  assert.ok(out.totals.verified != null && out.totals.verified > 0);
  assert.ok(out.totals.written != null);
  assert.ok(out.groups.length >= 5);
  const hidden = out.modules.filter((m) => m.hidden);
  assert.ok(hidden.length >= 1);
  assert.equal(out.totals.moduleCount, out.modules.length - out.totals.hiddenCount);
});

test('aggregateWeightedPercent skips hidden and null fields', () => {
  const rows = [
    { hidden: false, weightUnits: 2, verified: 50, written: 60 },
    { hidden: true, weightUnits: 3, verified: 100, written: 100 },
    { hidden: false, weightUnits: 1, verified: null, written: 40 },
  ];
  assert.equal(aggregateWeightedPercent(rows, 'verified'), 50);
  assert.equal(aggregateWeightedPercent(rows, 'written'), 53.3);
});

test('planResponseForProject: unknown key → 404 no-data', () => {
  const out = planResponseForProject('nope', { vabes: { statusFile: 'x/.dispatch/status.json' } });
  assert.equal(out.httpStatus, 404);
  assert.equal(out.state, 'no-data');
});

test('handlePlanApiGet route wrapper strips httpStatus', () => {
  const { status, body } = handlePlanApiGetRoute('vabes', {
    vabes: { statusFile: path.join(FIXTURES, 'empty-dispatch', 'status.json'), name: 'Vabes' },
  }, {
    exists: (p) => p.includes('modules.json'),
    readFile: (p) =>
      p.includes('modules.json')
        ? JSON.stringify({ v: 0, project: 'vabes', groups: [{ id: 'g', title: 'G' }], modules: [{ id: 'm', group: 'g', weight: 'S', estimate: { pct: 25, written: 30 } }] })
        : null,
  });
  assert.equal(status, 200);
  assert.equal(body.state, 'ok');
  assert.equal(body.totals.verified, 25);
  assert.equal(body.httpStatus, undefined);
});

test('buildPlanView marks estimate-only when no slices', () => {
  const view = buildPlanView({
    project: 't',
    groups: [{ id: 'g', title: 'G' }],
    modules: [{ id: 'a', group: 'g', weight: 'M', estimate: { pct: 40, written: 50 }, slices: [] }],
  });
  assert.equal(view.modules[0].estimateOnly, true);
  assert.equal(view.modules[0].dataState, 'estimate');
});

test('deliberate mutation: weight map changes project verified total', () => {
  const doc = {
    project: 't',
    groups: [{ id: 'g', title: 'G' }],
    modules: [
      { id: 'a', group: 'g', weight: 'S', estimate: { pct: 10, written: 10 } },
      { id: 'b', group: 'g', weight: 'L', estimate: { pct: 70, written: 70 } },
    ],
  };
  const base = buildPlanView(doc);
  const mut = buildPlanView({ ...doc, weights: { S: 3, M: 2, L: 1 } });
  assert.notEqual(base.totals.verified, mut.totals.verified);
});

test('normalizeProjectPriority tier and numeric rank', () => {
  const fire = normalizeProjectPriority({ tier: 'fire', rank: 90 });
  assert.equal(fire.tier, 'fire');
  assert.equal(fire.sortKey, 90);
  const legacyHigh = normalizeProjectPriority({ tier: 'high', rank: 80 });
  assert.equal(legacyHigh.tier, 'fire');
  const fromNum = normalizeProjectPriority(75);
  assert.equal(fromNum.tier, 'spark');
  assert.ok(compareProjectPriority(normalizeProjectPriority('water'), fire) > 0);
  assert.ok(compareProjectPriority(normalizeProjectPriority({ tier: 'idle' }), normalizeProjectPriority({ tier: 'fire' })) > 0);
});

test('readinessPhaseFromVerified maps hub stages', () => {
  assert.equal(readinessPhaseFromVerified(10).id, 'kickoff');
  assert.equal(readinessPhaseFromVerified(40).id, 'development');
  assert.equal(readinessPhaseFromVerified(60).id, 'build-out');
  assert.equal(readinessPhaseFromVerified(90).id, 'finishing');
  assert.equal(readinessPhaseFromVerified(null).id, 'none');
});
