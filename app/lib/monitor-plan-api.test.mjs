import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  handlePlanApiGet,
  mergePlanEvidenceIntoResponse,
  planResponseForProjectWithEvidence,
  resolveBoardFileForProject,
  resolveOwnerAnswersFileForProject,
  resolveProjectRecord,
} from './monitor-plan-api.mjs';
import { SLICE_LEVEL } from './plan-evidence.mjs';

const FIXTURE_DIR = path.join(process.cwd(), 'app', 'lib', 'fixtures', 'plan-api');
const MODULES_JSON = JSON.stringify({
  project: 'demo',
  title: 'Demo',
  groups: [{ id: 'g1', title: 'Core' }],
  modules: [
    { id: 'm1', title: 'Audio', group: 'g1', weight: 'M', slices: ['W91'], estimate: { pct: 10, written: 5 } },
  ],
});

const BOARD = `- 2026-11-01T10:38:39+07:00 READY FOR REVIEW cursor/W91 6d5fbaadc997af7b1659acd2fea1d1817fa4e15d
`;

test('resolveProjectRecord matches registry keys case-insensitively', () => {
  const projects = { Vabes: { name: 'Vabes', statusFile: 'D:\\x\\.dispatch\\status.json' } };
  assert.deepEqual(resolveProjectRecord('vabes', projects), { key: 'Vabes', pr: projects.Vabes });
  assert.deepEqual(resolveProjectRecord('Vabes', projects), { key: 'Vabes', pr: projects.Vabes });
  assert.equal(resolveProjectRecord('missing', projects).pr, null);
});

test('resolveBoardFileForProject prefers boardFile then mapDocs', () => {
  assert.equal(
    resolveBoardFileForProject({ boardFile: 'D:\\x\\BOARD.md' }),
    'D:\\x\\BOARD.md',
  );
  assert.equal(
    resolveBoardFileForProject({
      mapDocs: ['D:\\project\\webmoon\\BOARD.md', 'other.md'],
    }),
    'D:\\project\\webmoon\\BOARD.md',
  );
});

test('resolveOwnerAnswersFileForProject uses dispatch sibling', () => {
  const p = resolveOwnerAnswersFileForProject({
    statusFile: 'D:\\project\\demo\\.dispatch\\status.json',
  });
  assert.equal(p, 'D:\\project\\demo\\.dispatch\\OWNER-ANSWERS.md');
});

test('handlePlanApiGet merges BOARD evidence into verified totals', () => {
  const dispatchDir = FIXTURE_DIR;
  const boardPath = path.join(FIXTURE_DIR, 'BOARD.md');
  const ownerPath = path.join(FIXTURE_DIR, 'OWNER-ANSWERS.md');
  const io = {
    exists: (p) => [path.join(dispatchDir, 'modules.json'), boardPath, ownerPath].includes(p),
    readFile: (p) => {
      if (p.endsWith('modules.json')) return MODULES_JSON;
      if (p === boardPath) return BOARD;
      if (p === ownerPath) return '';
      return null;
    },
  };
  const projects = {
    demo: {
      name: 'Demo',
      statusFile: path.join(dispatchDir, 'status.json'),
      boardFile: boardPath,
      ownerAnswersFile: ownerPath,
    },
  };
  const { status, body } = handlePlanApiGet('demo', projects, io);
  assert.equal(status, 200);
  assert.equal(body.state, 'ok');
  assert.equal(body.source, 'evidence');
  assert.equal(body.totals.verified, SLICE_LEVEL.ready);
  assert.equal(body.modules[0].verified, SLICE_LEVEL.ready);
});

test('mergePlanEvidenceIntoResponse leaves estimate when board missing', () => {
  const dispatchDir = FIXTURE_DIR;
  const io = {
    exists: (p) => p.endsWith('modules.json'),
    readFile: (p) => (p.endsWith('modules.json') ? MODULES_JSON : null),
  };
  const base = { state: 'ok', source: 'estimate', totals: { verified: 10 } };
  const out = mergePlanEvidenceIntoResponse(base, dispatchDir, null, null, io);
  assert.equal(out.source, 'estimate');
});

test('mutation: board without matching slice prefixes stays estimate', () => {
  const dispatchDir = FIXTURE_DIR;
  const boardPath = path.join(FIXTURE_DIR, 'BOARD-empty.md');
  const io = {
    exists: (p) => [path.join(dispatchDir, 'modules.json'), boardPath].includes(p),
    readFile: (p) => {
      if (p.endsWith('modules.json')) return MODULES_JSON;
      if (p === boardPath) return '- 2026-11-01T10:00:00+07:00 CLAIM K OTHER-1 files: x\n';
      return null;
    },
  };
  const projects = {
    demo: {
      statusFile: path.join(dispatchDir, 'status.json'),
      boardFile: boardPath,
    },
  };
  const body = planResponseForProjectWithEvidence('demo', projects, io);
  assert.equal(body.modules[0].dataState, 'no-data');
  assert.equal(body.totals.verified, null);
});
