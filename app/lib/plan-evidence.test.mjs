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

test('READY prose cannot promote a task to a release', () => {
  const line = '- 2026-11-04T02:00:19+07:00 READY FOR REVIEW cursor/PROJECT-PLAN-PAGE 77bf09a reviewer: Codex -- DONE RELEASE level mutation caught. No monitor wiring.';
  assert.equal(boardLineLevel(line), SLICE_LEVEL.ready);
  assert.equal(sliceLevelsFromBoard(line).get('PROJECT-PLAN-PAGE'), SLICE_LEVEL.ready);
  assert.equal(boardLineLevel('- 2026-11-04T02:00:19+07:00 DONE RELEASE PROJECT-PLAN-PAGE 77bf09a'), SLICE_LEVEL.doneRelease);
  assert.equal(boardLineLevel('- 2026-11-04T02:00:19+07:00 NOTE DONE RELEASE mentioned in a review'), null);
});

test('Luna rc release receipt credits only explicitly merged slices', () => {
  const board = [
    '- DONE RELEASE-rc205 PL-D/B/C/A batch 698b9dd533c0dece7b1443c49374e2fda7d26172 «Obsibian/90 Источники/Отчёты Claude/Release rc205 PL batch 07.11.md» (lane A; batch merge 4 SHAs; gate+shader 0; stand switch skipped; post-rc-probe NOT VERIFIED stand down) 2026-11-07T08:01+07',
    '- DONE RELEASE-rc201 ec3d5cd0 BLOCKED «Release blocked rc201.md» (lane A; KP-2 READY; merge not started)',
    '- DONE RELEASE-rc201 ec3d5cd0 a05211a6ce15796d58f605561bdf960952e5de3e «Release rc201 KP-2 KP-4 06.11.md» (lane A; batch merge KP-2 96bf7ce9 + KP-4 8b022df39; probe FAIL core down)',
    '- DONE RELEASE-rc201-wait ec3d5cd0 (merge not started)',
  ].join('\n');
  const levels = sliceLevelsFromBoard(board);
  for (const id of ['PL-A', 'PL-B', 'PL-C', 'PL-D', 'KP-2', 'KP-4']) {
    assert.equal(levels.get(id), SLICE_LEVEL.doneRelease, id);
  }
  assert.equal(levels.get('RELEASE-RC205'), undefined);
  assert.equal(levels.get('PL'), undefined);
  assert.equal(boardLineLevel('- DONE RELEASE-rc201 ec3d5cd0 BLOCKED (merge not started)'), null);
  assert.equal(boardLineLevel('- DONE RELEASE-rc201-wait ec3d5cd0'), null);
  assert.equal(levels.get('PL-A'), SLICE_LEVEL.doneRelease, 'NOT VERIFIED is not a probe PASS');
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
    '- 2026-11-04 · ОТВЕТ ВЛАДЕЛЬЦА · FOO-1 · не принято\n- 2026-11-02 · ОТВЕТ ВЛАДЕЛЬЦА · W91 · принято',
  );
  assert.equal(m.get('FOO-1'), undefined);
  assert.equal(m.get('W91'), SLICE_LEVEL.ownerAccepted);
});

test('partial architect or owner acceptance cannot mark a whole task 100%', () => {
  const architect = '- 2026-11-01 · ARCHITECT ANSWER · UI-PROJECT-COLLAPSE · Принято только pure-модуль предпочтения и сводки. До исправления интеграцию не принимать.';
  const partialOwner = '- 2026-11-01 · ОТВЕТ ВЛАДЕЛЬЦА · UI-PROJECT-COLLAPSE · Принято только исходное решение, проверку продолжить.';
  const ownerGo = '- 2026-11-01 · ОТВЕТ ВЛАДЕЛЬЦА · UI-PROJECT-COLLAPSE · GO: продолжить работу.';
  assert.ok(!lineQualifiesAsOwnerAccepted(architect));
  assert.ok(!lineQualifiesAsOwnerAccepted(partialOwner));
  assert.ok(!lineQualifiesAsOwnerAccepted(ownerGo));
  assert.equal(sliceLevelsFromOwnerAnswers([architect, partialOwner, ownerGo].join('\n')).get('UI-PROJECT-COLLAPSE'), undefined);
});

test('buildSliceLevelIndex works without explicit io', () => {
  const idx = buildSliceLevelIndex('/board', '/owner', {
    readFile: (p) => (p === '/board' ? BOARD_FIXTURE : '- x · ОТВЕТ ВЛАДЕЛЬЦА · W91 · принято'),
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
