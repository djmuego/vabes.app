import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { providerLimitLabel } from './provider-limit.mjs';
import { resolveMonitorProviderLimit } from './lib/monitor-provider-limit.mjs';
import { FIXTURE_DIFF_INCIDENT } from './lib/provider-limit-fixtures.mjs';
import { scheduledSilenceThresholdMinutes } from './lib/monitor-lane-silence.mjs';
import { applyDownRestartAlert } from './lib/monitor-down-restart.mjs';

const source = fs.readFileSync(new URL('./monitor.mjs', import.meta.url), 'utf8');
const laneSliceEnd = source.indexOf('// ---------- защита от дурака');
const laneSource = [
  'function latestIterLog() { return null; }',
  source.slice(source.indexOf('function laneProviderLimit('), laneSliceEnd),
].join('\n');
const now = Date.parse('2026-11-01T10:00:00Z');

function status(
  output,
  {
    duplicate = 1,
    final = 'iteration 2 end exit=1 RESULT: none',
    loopLines = [{ t: now - 500, s: final }],
    iterMtime = now - 500,
  } = {},
) {
  const context = vm.createContext({
    path,
    resolveMonitorProviderLimit,
    providerLimitLabel,
    readJson: () => ({}),
    readText: file => (file.endsWith('loop.pid') ? '1234' : null),
    alive: () => true,
    latestIterLog: () => 'fake-iteration.log',
    tail: () => ({
      lines: Array.isArray(output) ? output : [output],
      mtime: iterMtime,
    }),
    guardCheck: () => ({ dup: duplicate, burst: 'fake repeated-empty guard' }),
    pendingRestart: new Map(),
    currentTask: () => null,
    decorate: (_, row) => row,
    WAIT: {},
    isHop: () => false,
    parseLog: () => {
      throw new Error('No real logs');
    },
    scheduledSilenceThresholdMinutes,
    GUARD: { idleBase: 30 },
    downRestartUi: { enabled: false, byLane: {} },
    applyDownRestartAlert,
  });
  vm.runInContext(laneSource + '\nglobalThis.getLaneStatus=laneStatus;', context);
  const results = [1, 2].map(k => ({
    k,
    t: now - (3 - k) * 1000,
    start: now - (4 - k) * 1000,
    type: 'NONE',
    text: '',
    raw: '',
    exit: 1,
  }));
  return context.getLaneStatus(
    { n: 1, dir: 'fake-cycle', vendor: 'claude', key: 'test', letter: 'C' },
    now,
    { lines: loopLines, iters: results, open: null, mtime: now - 500 },
  );
}

test('quoted fixture diff in old iter log while idle does not trigger provider-limit', () => {
  const lane = status(FIXTURE_DIFF_INCIDENT.split('\n'), {
    final: 'idle - sleeping DISPATCH-GATE',
    loopLines: [
      { t: now - 2000, s: 'iteration 52724 end exit=0 RESULT: IMPLEMENT W1-2' },
      { t: now - 500, s: 'idle - sleeping DISPATCH-GATE' },
    ],
  });
  assert.equal(lane.state, 'idle');
  assert.equal(lane.providerLimit, null);
  assert.ok(!lane.alerts.some(a => a.kind === 'provider-limit'));
});

test('unstructured limit echo in iter log no longer marks lane limited', () => {
  const lane = status("You've hit your 5-hour usage limit; resets at 2026-11-01T12:00:00Z");
  assert.notEqual(lane.state, 'provider-limit');
  assert.equal(lane.providerLimit, null);
  assert.ok(status('Usage limit exceeded', { duplicate: 2 }).alerts.some(a => a.action === 'dedupe'));
});

test('real launch failures and daily cap remain separate', () => {
  assert.ok(status('Executable not found').alerts.some(a => a.level === 'red'));
  assert.equal(
    status('Rate limit exceeded; resets at 2026-11-01T09:00:00Z').providerLimit,
    null,
  );
  const daily = status('cap reached: daily iteration limit reached', { final: 'cap reached' });
  assert.equal(daily.state, 'cap');
  assert.equal(daily.providerLimit, null);
});
