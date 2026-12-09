import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIdleSleepMinutes, scheduledSilenceThresholdMinutes, laneLogStaleMs } from './monitor-lane-silence.mjs';

test('parseIdleSleepMinutes reads loop idle sleep marker', () => {
  assert.equal(parseIdleSleepMinutes('2026-11-20 idle - sleeping 180 min'), 180);
  assert.equal(parseIdleSleepMinutes('pause'), null);
});

test('idle state respects long scheduled sleep before stuck threshold', () => {
  assert.equal(
    scheduledSilenceThresholdMinutes({ state: 'idle', lastLine: 'idle - sleeping 180 min', conf: { idlePauseMinutes: 180 } }),
    195,
  );
  assert.equal(scheduledSilenceThresholdMinutes({ state: 'pause', lastLine: 'between iterations' }), 75);
});

test('Katusha lane 14 pattern: 86 min silence during 180 min sleep is not stale', () => {
  const now = Date.UTC(2026, 10, 20, 10, 48, 0);
  const logAt = Date.UTC(2026, 10, 20, 9, 22, 0);
  const stale = laneLogStaleMs({
    state: 'idle',
    lastLine: 'idle - sleeping 180 min',
    conf: { idlePauseMinutes: 180 },
    logMtimeMs: logAt,
    nowMs: now,
  });
  assert.equal(stale, false);
});

test('laneLogStaleMs still flags unexplained silence after grace', () => {
  const now = Date.UTC(2026, 10, 20, 15, 0, 0);
  const logAt = Date.UTC(2026, 10, 20, 9, 0, 0);
  assert.equal(laneLogStaleMs({
    state: 'idle',
    lastLine: 'idle - sleeping 180 min',
    conf: { idlePauseMinutes: 180 },
    logMtimeMs: logAt,
    nowMs: now,
  }), true);
});