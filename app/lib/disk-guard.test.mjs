import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { diskStatusProjection, readDiskFree, reduceDiskAlerts } from './disk-guard.mjs';

test('each threshold crossing emits exactly one event', () => {
  let state = { level: 'ok' };
  const steps = [
    { usedPct: 92, want: 'warn', event: 'warn' },
    { usedPct: 96, want: 'alarm', event: 'alarm' },
    { usedPct: 88, want: 'ok', event: 'clear' },
  ];
  for (const s of steps) {
    const next = reduceDiskAlerts(state, { usedPct: s.usedPct, at: 1 });
    assert.equal(next.level, s.want);
    assert.equal(next.event, s.event);
    state = { level: next.level };
  }
});

test('oscillation inside the hysteresis band emits no events', () => {
  let state = reduceDiskAlerts({ level: 'ok' }, { usedPct: 91, at: 1 });
  assert.equal(state.event, 'warn');
  state = { level: state.level };
  const quiet = reduceDiskAlerts(state, { usedPct: 89.5, at: 2 });
  assert.equal(quiet.level, 'warn');
  assert.equal(quiet.event, null);
  const still = reduceDiskAlerts({ level: quiet.level }, { usedPct: 89.2, at: 3 });
  assert.equal(still.event, null);
});

test('recovery from alarm emits one clear', () => {
  let state = reduceDiskAlerts({ level: 'ok' }, { usedPct: 96, at: 1 });
  assert.equal(state.event, 'alarm');
  const clear = reduceDiskAlerts({ level: state.level }, { usedPct: 80, at: 2 });
  assert.equal(clear.level, 'ok');
  assert.equal(clear.event, 'clear');
});

test('diskStatusProjection shapes status payload', () => {
  const row = diskStatusProjection({
    drive: 'D:',
    freeBytes: 20.5 * 2 ** 30,
    usedPct: 96.9,
    level: 'warn',
    at: 123,
  });
  assert.deepEqual(row, { drive: 'D:', freeGb: 20.5, usedPct: 96.9, level: 'warn', at: 123 });
});

test('readDiskFree returns positive bytes on this machine', async () => {
  const repo = path.resolve(import.meta.dirname, '..', '..');
  const disk = await readDiskFree(repo);
  assert.ok(disk.freeBytes > 0);
  assert.ok(disk.totalBytes > disk.freeBytes);
  assert.ok(disk.usedPct >= 0 && disk.usedPct <= 100);
});