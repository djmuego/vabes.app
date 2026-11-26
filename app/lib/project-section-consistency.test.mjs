import test from 'node:test';
import assert from 'node:assert/strict';
import {
  folderIdentity, dedupeLanesByFolder, projectPowerLamp, laneIterationTruth,
  waitingTextFreshness, allProjectCyclesStopped, planScopeCounters, reconcileProjectLanes,
} from './project-section-consistency.mjs';

// Synthetic fixture shaped like /api/status on 21.11 (Vabes): legacy lanes 16-18 + registry
// cycles 1000-1002 pointing at the same folders, plus one managed cycle on HOLD.
const R = 'D:\\proj\\vabes';
const vabes = () => [
  { n: 16, letter: 'K', dir: `${R}\\tools\\cursor-loop`, state: 'idle', power: 'on', procAlive: true, inIteration: false, logAgeMin: 98 },
  { n: 17, letter: 'C', dir: `${R}\\tools\\codex-loop`, state: 'stopped', power: 'down', procAlive: false, inIteration: true, iterMin: 1141, logAgeMin: 1141 },
  { n: 18, letter: 'S', dir: `${R}\\tools\\claude-sonnet-loop`, state: 'stopped', power: 'down', procAlive: false, inIteration: false, logAgeMin: 1143 },
  { n: 1000, letter: 'C', dir: `${R}/tools/codex-loop`, state: 'stopped', power: 'down', procAlive: false, inIteration: true, iterMin: 1141 },
  { n: 1001, letter: 'R', dir: `${R}\\TOOLS\\claude-sonnet-loop\\`, state: 'stopped', power: 'down', procAlive: false, inIteration: false },
  { n: 1002, letter: 'K', dir: `${R}\\tools\\cursor-loop`, state: 'idle', power: 'on', procAlive: true, inIteration: false },
  { n: 1003, letter: 'Sofa', dir: 'C:\\Users\\x\\Vabes\\cycles\\sofa', state: 'hold', power: 'hold', procAlive: false, inIteration: false },
];

test('folderIdentity ignores case, slash style and trailing slash', () => {
  assert.equal(folderIdentity('D:/A/b/'), folderIdentity('d:\\a\\B'));
  assert.equal(folderIdentity(''), '');
  assert.equal(folderIdentity(null), '');
});

test('duplicate registry cycles collapse onto the legacy lane', () => {
  const { unique, shadowed } = dedupeLanesByFolder(vabes());
  assert.deepEqual(unique.map((l) => l.n), [16, 17, 18, 1003]);
  assert.deepEqual(shadowed.map((s) => [s.n, s.sameAs]), [[1000, 17], [1001, 18], [1002, 16]]);
});

test('lanes without a folder are kept, never merged', () => {
  const { unique } = dedupeLanesByFolder([{ n: 1 }, { n: 2 }, null]);
  assert.deepEqual(unique.map((l) => l.n), [1, 2]);
});

test('power lamp: raw list says 2 of 7, unique loops say 1 of 4', () => {
  assert.deepEqual(projectPowerLamp(vabes()), { lamp: 'red', on: 2, total: 7 });
  assert.deepEqual(projectPowerLamp(dedupeLanesByFolder(vabes()).unique), { lamp: 'red', on: 1, total: 4 });
  assert.deepEqual(projectPowerLamp([]), { lamp: 'gray', on: 0, total: 0 });
  assert.equal(projectPowerLamp([{ power: 'on' }]).lamp, 'green');
  assert.equal(projectPowerLamp([{ power: 'off' }, { power: 'hold' }]).lamp, 'gray');
});

test('a dead process is never "in iteration"; it is an interrupted iteration', () => {
  assert.deepEqual(laneIterationTruth({ inIteration: true, procAlive: false, iterMin: 1141 }),
    { inIteration: false, interrupted: true, iterMin: null, interruptedForMin: 1141 });
  assert.deepEqual(laneIterationTruth({ inIteration: true, procAlive: true, iterMin: 7 }),
    { inIteration: true, interrupted: false, iterMin: 7, interruptedForMin: null });
  assert.equal(laneIterationTruth({}).interrupted, false);
});

test('architect waiting text is flagged when it contradicts the lane', () => {
  assert.equal(waitingTextFreshness('в работе: доделывает разделённое окно чатов', { state: 'idle', power: 'on', procAlive: true }).reason, 'says-busy-but-lane-not-working');
  assert.equal(waitingTextFreshness('проверил живое обновление статуса, ждёт следующей работы', { state: 'stopped', power: 'down', procAlive: false }).reason, 'says-waiting-but-process-down');
  assert.equal(waitingTextFreshness('в работе: X', { state: 'working', procAlive: true }).stale, false);
  assert.equal(waitingTextFreshness('нет задач', { state: 'idle', procAlive: true }, { statusAgeMin: 300, laneLogAgeMin: 5 }).reason, 'status-older-than-lane-log');
  assert.equal(waitingTextFreshness('нет задач', { state: 'idle', procAlive: true }, { statusAgeMin: 30, laneLogAgeMin: 5 }).stale, false);
  assert.deepEqual(waitingTextFreshness('', {}), { text: '', stale: false, reason: null });
});

test('crashed loops count as stopped for the Overview suggestion', () => {
  assert.equal(allProjectCyclesStopped([{ power: 'down', state: 'stopped' }, { power: 'off', state: 'stopped' }]), true);
  assert.equal(allProjectCyclesStopped([{ power: 'down', state: 'stopped' }, { power: 'on', state: 'idle' }]), false);
  assert.equal(allProjectCyclesStopped([]), false);
});

test('plan scope counters are named as catalog links', () => {
  const c = planScopeCounters({ modules: [{ slices: ['a', 'b'], docs: ['x'] }, { hidden: true, slices: ['z'], docs: ['y', 'w'] }, { docs: ['q', 'r'] }] });
  assert.equal(c.modules, 2); assert.equal(c.sliceLinks, 2); assert.equal(c.docLinks, 3);
  assert.match(c.labels.ru.sliceLinks, /каталоге/);
  assert.equal(planScopeCounters(null).modules, 0);
});

test('reconcileProjectLanes gives Обзор/Работа one consistent picture', () => {
  const r = reconcileProjectLanes(vabes(), { waiting: { K: 'в работе: доделывает окно чатов', C: 'ждёт следующей работы', Sofa: 'на паузе, ждёт твоего решения' } });
  assert.deepEqual(r.power, { lamp: 'red', on: 1, total: 4 });
  assert.deepEqual(r.interrupted, [17]);
  const byN = Object.fromEntries(r.lanes.map((l) => [l.n, l]));
  assert.deepEqual(byN[16].aliases, [1002]);
  assert.equal(byN[16].waitingStale, true);
  assert.equal(byN[17].waitingStale, true);
  assert.equal(byN[17].inIteration, false);
  assert.equal(byN[1003].waitingStale, false);
  assert.equal(r.allStopped, false);
});
