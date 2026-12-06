import test from 'node:test';
import assert from 'node:assert/strict';
import { compactReportGroups, compactReportMarkdown, isReportBlock } from './report-compact.mjs';
import { mainMergeEvents } from './report-main-merges.mjs';
import { createPdfReport } from '../pdf-report.mjs';

const NOW = Date.parse('2026-11-10T03:00:00Z');
const PROJECTS = [{ key: 'a', name: 'Проект А' }, { key: 'b', name: 'Проект Б' }];
const EVENTS = [
  { key: 'a', n: 2, lane: 'Архитектор', type: 'PLAN', t: NOW - 60_000, text: 'PRIVATE-DESCRIPTION' },
  { key: 'a', n: 2, lane: 'Архитектор', type: 'RELEASE', t: NOW - 120_000 },
  { key: 'a', n: 3, lane: 'Сборка', type: 'BLOCKED', t: NOW - 180_000 },
  { key: 'owner', type: 'OWNER', t: NOW - 240_000, text: 'PRIVATE-OWNER-NOTE' },
];

test('compact report uses current registry display name after rename', () => {
  const renamed = [{ key: 'pulsatoria', name: 'Катюша Help (edited)' }];
  const events = [{ key: 'pulsatoria', n: 1, lane: 'Lane', type: 'RELEASE', t: NOW - 60_000 }];
  const markdown = compactReportMarkdown({ start: '2026-11-09', end: '2026-11-10', projects: renamed, events });
  assert.match(markdown, /Катюша Help \(edited\)/);
  assert.doesNotMatch(markdown, /PULSATORIA/i);
});

test('compact seven-day summary shows project and cycle counts without owner notes or task text', () => {
  const report = { start: '2026-11-04', end: '2026-11-10', projects: PROJECTS, events: EVENTS };
  const groups = compactReportGroups(report);
  assert.deepEqual(groups[0].lanes.map(row => [row.n, row.iterations, row.useful, row.releases, row.blocks]), [[2, 2, 2, 1, 0], [3, 1, 0, 0, 1]]);
  assert.equal(groups[1].lanes.length, 0);
  const markdown = compactReportMarkdown(report);
  assert.match(markdown, /Отчёт за 7 дней — 04\.11\.2026 — 10\.11\.2026/);
  assert.match(markdown, /Проект А/);
  assert.match(markdown, /Нет записанных циклов за период/);
  assert.doesNotMatch(markdown, /PRIVATE|OWNER/);
});

const row = events => compactReportGroups({ projects: [{ key: 'a' }], events: events.map(e => ({ key: 'a', n: 1, lane: 'L', ...e })) })[0].lanes;

test('classifier: NO-GO review is a block (checked before GO), GO review is neither', () => {
  for (const raw of ['RESULT: REVIEW X NO-GO', 'RESULT: REVIEW X NOGO', 'VERDICT: NO-GO']) {
    assert.deepEqual(row([{ type: 'REVIEW', raw }]).map(r => [r.releases, r.blocks]), [[0, 1]], raw);
  }
  assert.deepEqual(row([{ type: 'REVIEW', raw: 'VERDICT: GO' }, { type: 'REVIEW', raw: 'GO' }]).map(r => [r.releases, r.blocks]), [[0, 0]]);
  assert.equal(isReportBlock({ type: 'REVIEW', raw: 'GO then NO-GO' }), true);
  assert.equal(isReportBlock({ type: 'BLOCKED', raw: 'BLOCKED x' }), true);
});

test('classifier: synthetic main release and extra useful types', () => {
  const [r] = row([{ type: 'RELEASE', n: 0, lane: 'main' }, ...['AUDIT', 'INTEGRATE', 'APPLY', 'READY', 'IDLE', 'NONE'].map(type => ({ type, n: 0, lane: 'main' }))]);
  assert.deepEqual([r.n, r.lane, r.releases, r.useful], [0, 'main', 1, 5]);
  assert.equal(row([{ type: 'RELEASE', n: null }]).length, 0);
});

test('main merges: parses fake git log, never fetches, survives failures, caches', () => {
  const calls = [];
  const git = (repo, args) => { calls.push(args); if (args[0] === 'rev-parse') return 'abc\n'; return 'aaaaaaaaffff\t1700000000\tMerge x\nbad line\n'; };
  const opts = { fromT: 0, toT: Infinity, inRange: () => true, eventDay: () => '2023-11-14', git, paths: { a: ['R'] }, exists: () => true };
  const ev = mainMergeEvents([{ key: 'a', name: 'A' }], opts);
  assert.deepEqual(ev.map(e => [e.n, e.lane, e.type, e.item, e.text]), [[0, 'main', 'RELEASE', 'aaaaaaaa', 'Merge x']]);
  mainMergeEvents([{ key: 'a', name: 'A' }], opts);
  assert.equal(calls.filter(a => a[0] === 'log').length, 1);
  assert.ok(calls.every(a => !['fetch', 'pull', 'push'].includes(a[0])));
  assert.deepEqual(mainMergeEvents([{ key: 'a', name: 'A' }], { ...opts, git: () => null }), []);
  assert.deepEqual(mainMergeEvents([{ key: 'a', name: 'A' }], { ...opts, exists: () => false }), []);
});

test('compact PDF keeps the same project/cycle totals and omits detailed events', async () => {
  const pdf = await createPdfReport({ projects: PROJECTS, events: EVENTS, days: 7, now: NOW, timeZone: 'Asia/Bangkok', language: 'ru', compact: true, includeOwner: false });
  assert.equal(pdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.equal(pdf.report.projectKeys.length, 2);
  assert.equal(pdf.report.events, 3);
  assert.equal(pdf.report.start, '2026-11-04');
  assert.equal(pdf.report.end, '2026-11-10');
  assert.ok(pdf.pageCount >= 1);
});
