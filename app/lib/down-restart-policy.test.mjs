import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DOWN_RESTART_SETTINGS, planDownRestarts } from './down-restart-policy.mjs';

const base = { enabled: true, afterMinutes: 3, maxPerHour: 3, maxPerDay: 8, perTick: 3, lowRamGB: 3, maxAgeHours: 12 };
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const t0 = Date.parse('2026-11-27T12:00:00+08:00');
const downLane = (n, extra = {}) => ({
  n,
  power: 'down',
  hasStop: false,
  hasRestart: false,
  state: 'stopped',
  lastLogLine: 'RESULT: IDLE - -',
  lastLogAgeMs: 60_000,
  ...extra,
});

function plan(lanes, state = {}, settings = base, now = t0 + 4 * 60_000, ramFreeGB = 8) {
  return planDownRestarts({ lanes, now, state, settings, ramFreeGB });
}

test('default settings match the task file', () => {
  assert.deepEqual(DEFAULT_DOWN_RESTART_SETTINGS, {
    enabled: false,
    afterMinutes: 3,
    maxPerHour: 3,
    maxPerDay: 8,
    perTick: 3,
    lowRamGB: 3,
    maxAgeHours: 12,
  });
});

test('qualifies only when every gate passes', () => {
  const ok = downLane(16);
  assert.deepEqual(plan([ok], { downSince: { 16: t0 } }).start, [16]);
  const ready = { downSince: { 16: t0 } };
  const when = t0 + 4 * 60_000;
  for (const lane of [
    downLane(16, { power: 'on' }),
    downLane(16, { hasStop: true }),
    downLane(16, { hasRestart: true }),
    downLane(16, { state: 'provider-limit' }),
    downLane(16, { lastLogLine: 'loop finished' }),
    downLane(16, { lastLogLine: 'exiting now' }),
    downLane(16, { lastLogAgeMs: 13 * 60 * 60 * 1000 }),
  ]) {
    assert.deepEqual(plan([lane], ready, base, when).start, []);
  }
});

test('delay requires afterMinutes of down time', () => {
  const lane = downLane(18);
  const early = plan([lane], {}, base, t0 + 2 * 60_000);
  assert.deepEqual(early.start, []);
  assert.equal(early.state.downSince['18'], t0 + 2 * 60_000);
  const late = plan([lane], early.state, base, t0 + 5 * 60_000);
  assert.deepEqual(late.start, [18]);
});

test('downSince clears when power is on and is kept when disabled', () => {
  const lane = downLane(16);
  const seen = plan([lane], {}, base, t0 + 60_000);
  const off = plan([{ ...lane, power: 'on' }], seen.state, base, t0 + 120_000);
  assert.equal(off.state.downSince['16'], undefined);
  const disabled = plan([lane], {}, { ...base, enabled: false }, t0 + 4 * 60_000);
  assert.deepEqual(disabled.start, []);
  assert.equal(disabled.state.downSince['16'], t0 + 4 * 60_000);
});

test('hourly and daily caps emit one limit event per lane per hour', () => {
  const lane = downLane(16);
  const now = t0 + 10 * 60_000;
  const state = {
    downSince: { 16: t0 },
    starts: { 16: [now - 30 * 60_000, now - 20 * 60_000, now - 10 * 60_000] },
  };
  const hit = plan([lane], state, base, now + 5 * 60_000);
  assert.deepEqual(hit.start, []);
  assert.equal(hit.events.length, 1);
  assert.equal(hit.events[0].type, 'limit');
  assert.equal(hit.events[0].lane, 16);
  const again = plan([lane], hit.state, base, now + 6 * 60_000);
  assert.deepEqual(again.start, []);
  assert.equal(again.events.length, 0);
  const nextHourAt = now + HOUR + 5 * 60_000;
  const stillCapped = {
    ...hit.state,
    starts: {
      16: [nextHourAt - 50 * 60_000, nextHourAt - 40 * 60_000, nextHourAt - 30 * 60_000],
    },
    limitHour: {},
  };
  const nextHour = plan([lane], stillCapped, base, nextHourAt);
  assert.deepEqual(nextHour.start, []);
  assert.equal(nextHour.events.length, 1);
});

test('daily cap blocks even when the hourly window is fresh', () => {
  const lane = downLane(18);
  const spread = Array.from({ length: 8 }, (_, i) => t0 - i * 3 * HOUR);
  const state = { downSince: { 18: t0 - DAY }, starts: { 18: spread } };
  const hit = plan([lane], state, base, t0 + 5 * 60_000);
  assert.deepEqual(hit.start, []);
  assert.equal(hit.events[0]?.type, 'limit');
});

test('pace picks longest down first and respects perTick and low memory', () => {
  const lanes = [downLane(18), downLane(16), downLane(17), downLane(19)];
  let state = {};
  const s0 = t0;
  state = plan(lanes, state, base, s0 + 60_000).state;
  state.downSince['16'] = s0;
  state.downSince['17'] = s0 + 30_000;
  state.downSince['18'] = s0 - 60_000;
  state.downSince['19'] = s0 - 120_000;
  const burst = plan(lanes, state, base, s0 + 5 * 60_000, 8);
  assert.deepEqual(burst.start, [19, 18, 16]);
  const lowRam = plan(lanes, state, base, s0 + 6 * 60_000, 2);
  assert.deepEqual(lowRam.start, [19]);
});

test('state round trip through repeated ticks', () => {
  const lanes = [downLane(16), downLane(18)];
  let state = {};
  for (let i = 0; i < 5; i++) {
    const r = plan(lanes, state, base, t0 + (4 + i) * 60_000);
    state = r.state;
    assert.ok(Array.isArray(r.start));
    assert.ok(Array.isArray(r.events));
  }
  assert.ok(state.downSince['16'] > 0);
});