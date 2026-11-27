import test from 'node:test';
import assert from 'node:assert/strict';
import { createMonitorDiskWatch, diskFeedAlertFromEvent } from './monitor-disk-watch.mjs';

test('samples on a timer and exposes status projection', async () => {
  let t = 0;
  const watch = createMonitorDiskWatch({
    diskPath: 'D:\\project\\vabes.app',
    now: () => (t += 1),
    intervalMs: 60_000,
    readDiskFree: async () => ({ freeBytes: 100e9, totalBytes: 200e9, usedPct: 50 }),
  });
  await watch.sample();
  const row = watch.getStatus();
  assert.equal(row.level, 'ok');
  assert.equal(row.usedPct, 50);
  assert.ok(row.freeGb > 0);
});

test('threshold crossing emits one feed event', async () => {
  const watch = createMonitorDiskWatch({
    diskPath: 'D:\\project\\vabes.app',
    now: () => 1,
    readDiskFree: async () => ({ freeBytes: 1e9, totalBytes: 100e9, usedPct: 96 }),
  });
  await watch.sample();
  const events = watch.drainFeedEvents();
  assert.equal(events.length, 1);
  assert.equal(events[0].event, 'alarm');
  const alert = diskFeedAlertFromEvent(events[0]);
  assert.equal(alert.level, 'red');
  assert.match(alert.text, /диск:/);
  assert.equal(watch.drainFeedEvents().length, 0);
});

test('warn crossing feed alert is orange', async () => {
  const watch = createMonitorDiskWatch({
    diskPath: 'D:\\project\\vabes.app',
    now: () => 2,
    readDiskFree: async () => ({ freeBytes: 8e9, totalBytes: 100e9, usedPct: 92 }),
  });
  await watch.sample();
  const events = watch.drainFeedEvents();
  assert.equal(events[0].event, 'warn');
  const alert = diskFeedAlertFromEvent(events[0]);
  assert.equal(alert.level, 'orange');
  assert.match(alert.text, /мало места/);
});