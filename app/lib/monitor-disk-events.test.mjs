import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDiskStatusSlice,
  diskAttentionStanding,
  partitionDiskDrainedEvents,
} from './monitor-disk-events.mjs';

test('warn crossing goes to feed only, alarm to attention', () => {
  const now = 1_700_000_000_000;
  const { feed, attention } = partitionDiskDrainedEvents(
    [{ event: 'warn', level: 'warn', freePct: 8, at: now }],
    now,
  );
  assert.equal(feed.length, 1);
  assert.equal(attention.length, 0);
  assert.equal(feed[0].level, 'orange');
  const alarm = partitionDiskDrainedEvents(
    [{ event: 'alarm', level: 'alarm', freePct: 4, at: now }],
    now,
  );
  assert.equal(alarm.feed.length, 0);
  assert.equal(alarm.attention.length, 1);
  assert.equal(alarm.attention[0].level, 'red');
});

test('active alarm keeps a standing attention alert', () => {
  const now = 1_700_000_000_000;
  const slice = buildDiskStatusSlice({ level: 'alarm', freeGb: 12.5, at: now }, [], now);
  assert.equal(slice.feed.length, 0);
  assert.equal(slice.attention.length, 1);
  assert.match(slice.attention[0].text, /аварийный порог/);
});

test('warn alert colour in feed is orange not red', () => {
  const alert = partitionDiskDrainedEvents([{ event: 'warn', level: 'warn', freePct: 9, at: 1 }], 1).feed[0];
  assert.equal(alert.level, 'orange');
  assert.equal(diskAttentionStanding({ level: 'warn', freeGb: 40 }), null);
});