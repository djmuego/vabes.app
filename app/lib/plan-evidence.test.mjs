import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildPlanView } from './plan-model.mjs';
import {
  SLICE_LEVEL,
  applyEvidenceToPlanView,
  boardLineLevel,
  formatDailySnapshotRecord,
  buildSliceLevelIndex,
  createBoardEvidenceCache,
  detectScopeGrowthEvents,
  diffModuleSlicePrefixes,
  extractBoardTaskId,
  mergeSliceLevelMaps,
  moduleLevelFromPrefixes,
  parsePlanReadySliceCodes,
  sliceLevelsFromBoard,
  lineQualifiesAsOwnerAccepted,
  sliceLevelsFromOwnerAnswers,
  sliceMatchesPrefix,
} from './plan-evidence.mjs';

const BOARD_FIXTURE = `- 2026-11-01T10:36:57+07:00 CLAIM K W91 files: app/lib/x.mjs
- 2026-11-01T10:38:39+07:00 READY FOR REVIEW cursor/W91 6d5fbaadc997af7b1659acd2fea1d1817fa4e15d
- 2026-11-01T11:32:53+07:00 CLAIM K W91-WIRE-FLIGHT files: app/owl-chat.js
- 2026-11-01T11:32:53+07:00 READY FOR REVIEW cursor/W91-WIRE-FLIGHT b471716a787f0c631c2941c3128b1587ce3ae8b1
- 2026-11-01T04:55:59+07:00 PLAN READY W1-2 W1-3 W1-5 — wave plan
- 2026-11-01T06:06:15+07:00 DONE RELEASE W1-5 codex/W1-5 84483f44
- 2026-11-03T02:00:00+07:00 post-rc probe PASS redhub:B17-S1
`;

test('boardLineLevel maps CLAIM/READY/DONE RELEASE/probe', () => {
  assert.equal(boardLineLevel('CLAIM K W91'), SLICE_LEVEL.claimed);
  assert.equal(boardLineLevel('READY FOR REVIEW cursor/W91 abc'), SLICE_LEVEL.ready);
  assert.equal(boardLineLevel('DONE RELEASE W1-5 codex/W1-5'), SLICE_LEVEL.doneRelease);
  assert.equal(boardLineLevel('post-rc probe PASS x'), SLICE_LEVEL.probePass);
});

test('extractBoardTaskId from READY and CLAIM lines', () => {
  assert.equal(extractBoardTaskId('READY FOR REVIEW cursor/W91-WIRE-FLIGHT sha'), 'W91-WIRE-FLIGHT');
  assert.equal(extractBoardTaskId('CLAIM K HEADER-REPORT-FILTERS-2 files:'), 'HEADER-REPORT-FILTERS-2');
  assert.equal(extractBoardTaskId('DONE RELEASE W1-5 codex/W1-5'), 'W1-5');
});

test('sliceLevelsFromBoard keeps highest level per slice', () => {
  const levels = sliceLevelsFromBoard(BOARD_FIXTURE);
  assert.equal(levels.get('W91'), SLICE_LEVEL.ready);
  assert.equal(levels.get('W91-WIRE-FLIGHT'), SLICE_LEVEL.ready);
  assert.equal(levels.get('W1-5'), SLICE_LEVEL.doneRelease);
});

test('sliceMatchesPrefix respects trailing dash prefixes', () => {
  assert.ok(sliceMatchesPrefix('VOICE-2', 'VOICE-'));
  assert.ok(sliceMatchesPrefix('W91', 'W91'));
  assert.ok(sliceMatchesPrefix('W91-WIRE', 'W91'));
  assert.ok(!sliceMatchesPrefix('W910', 'W91'));
});

test('moduleLevelFromPrefixes: written = share in main', () => {
  const levels = new Map([
    ['W91', SLICE_LEVEL.ready],
    ['W91-WIRE-FLIGHT', SLICE_LEVEL.doneRelease],
  ]);
  const out = moduleLevelFromPrefixes(['W91'], levels);
  assert.equal(out.verified, SLICE_LEVEL.doneRelease);
  assert.equal(out.written, 50);
});

test('parsePlanReadySliceCodes extracts codes', () => {
  const codes = parsePlanReadySliceCodes(
    '- 2026-11-01T04:55:59+07:00 PLAN READY W1-2 W1-3 W1-5 — wave plan',
  );
  assert.deepEqual(codes, ['W1-2', 'W1-3', 'W1-5']);
});

test('detectScopeGrowthEvents flags plan-ready and modules diff without reason', () => {
  const prev = { modules: [{ slices: ['A-'] }] };
  const next = { modules: [{ slices: ['A-', 'B-'] }] };
  const events = detectScopeGrowthEvents(
    '- t PLAN READY CRM-1',
    next,
    prev,
    [],
  );
  assert.ok(events.some((e) => e.kind === 'plan-ready' && e.noReason));
  assert.ok(events.some((e) => e.kind === 'modules-json-diff' && e.noReason));
});

test('diffModuleSlicePrefixes lists added prefixes', () => {
  const d = diffModuleSlicePrefixes({ modules: [{ slices: ['X-'] }] }, { modules: [{ slices: ['X-', 'Y-'] }] });
  assert.deepEqual(d.added, ['Y-']);
});

test('sliceLevelsFromOwnerAnswers marks accepted slices', () => {
  const text = '- 2026-11-02 · ОТВЕТ ВЛАДЕЛЬЦА · W91 · GO: принято';
  const m = sliceLevelsFromOwnerAnswers(text);
  assert.equal(m.get('W91'), SLICE_LEVEL.ownerAccepted);
});

test('sliceLevelsFromOwnerAnswers ignores negated acceptance', () => {
  assert.ok(!lineQualifiesAsOwnerAccepted('- 2026-11-04 · FOO-1 · не принято, переделать'));
  assert.ok(!lineQualifiesAsOwnerAccepted('- 2026-11-04 · BAR-2 · not accepted yet'));
  const m = sliceLevelsFromOwnerAnswers(
    '- 2026-11-04 · FOO-1 · не принято\n- 2026-11-02 · W91 · принято',
  );
  assert.equal(m.get('FOO-1'), undefined);
  assert.equal(m.get('W91'), SLICE_LEVEL.ownerAccepted);
});

test('buildSliceLevelIndex works without explicit io', () => {
  const idx = buildSliceLevelIndex('/board', '/owner', {
    readFile: (p) => (p === '/board' ? BOARD_FIXTURE : '- x · W91 · принято'),
    stat: () => ({ mtimeMs: 1 }),
  });
  assert.equal(idx.get('W91'), SLICE_LEVEL.ownerAccepted);
  assert.equal(idx.get('W1-5'), SLICE_LEVEL.doneRelease);
});

test('mergeSliceLevelMaps prefers higher level', () => {
  const a = new Map([['W91', SLICE_LEVEL.ready]]);
  const b = new Map([['W91', SLICE_LEVEL.ownerAccepted]]);
  assert.equal(mergeSliceLevelMaps(a, b).get('W91'), SLICE_LEVEL.ownerAccepted);
});

test('applyEvidenceToPlanView sets evidence totals', () => {
  const doc = {
    project: 'demo',
    groups: [{ id: 'g', title: 'G' }],
    modules: [
      { id: 'owl', group: 'g', weight: 'M', slices: ['W91'], estimate: { pct: 10, written: 10 } },
    ],
  };
  const base = buildPlanView(doc);
  const levels = new Map([['W91', SLICE_LEVEL.ready]]);
  const out = applyEvidenceToPlanView(base, doc, levels);
  assert.equal(out.source, 'evidence');
  assert.equal(out.modules[0].verified, SLICE_LEVEL.ready);
  assert.equal(out.totals.verified, SLICE_LEVEL.ready);
});

test('formatDailySnapshotRecord is one JSON line', () => {
  const line = formatDailySnapshotRecord({
    date: '2026-11-04',
    project: 'luna',
    totals: { verified: 40 },
    modules: [{ id: 'voice', verified: 75 }],
  });
  const parsed = JSON.parse(line);
  assert.equal(parsed.project, 'luna');
  assert.equal(parsed.by, 'board');
});

test('createBoardEvidenceCache reuses parse when mtime unchanged', () => {
  let reads = 0;
  const cache = createBoardEvidenceCache({
    readFile: () => {
      reads += 1;
      return BOARD_FIXTURE;
    },
    stat: () => ({ mtimeMs: 42 }),
  });
  cache.sliceLevelsForBoardFile('/fake/BOARD.md');
  cache.sliceLevelsForBoardFile('/fake/BOARD.md');
  assert.equal(reads, 1);
  cache.reset();
  cache.sliceLevelsForBoardFile('/fake/BOARD.md');
  assert.equal(reads, 2);
});

test('mutation: boardLineLevel must treat DONE RELEASE as 50', () => {
  const broken = boardLineLevel('DONE RELEASE W1-5');
  assert.notEqual(broken, SLICE_LEVEL.claimed);
  assert.equal(broken, SLICE_LEVEL.doneRelease);
});

const VABES_BOARD = 'D:\\project\\vabes.app\\BOARD.md';
test('large BOARD.md parses slice index under 200ms', { skip: !fs.existsSync(VABES_BOARD) }, () => {
  const text = fs.readFileSync(VABES_BOARD, 'utf8');
  const t0 = performance.now();
  const levels = sliceLevelsFromBoard(text);
  const ms = performance.now() - t0;
  assert.ok(levels.size > 50, 'expected many slice keys');
  assert.ok(ms < 200, `parse took ${ms.toFixed(1)}ms`);
});

test('buildSliceLevelIndex merges board + owner answers', { skip: !fs.existsSync(VABES_BOARD) }, () => {
  const ownerPath = path.join(import.meta.dirname, '..', '..', '.dispatch', 'OWNER-ANSWERS.md');
  if (!fs.existsSync(ownerPath)) return;
  const idx = buildSliceLevelIndex(VABES_BOARD, ownerPath);
  assert.ok(idx.size > 0);
});
