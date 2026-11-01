import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLIGHT_WING_CAP_MS,
  NATIVE_FLIGHT_LEASE_COOLDOWN_MS,
  planFlightWingSoundPlayback,
  scheduleWingCapStop,
  shouldApplyWingCapStop,
} from './owl-flight-sound-cap.mjs';

test('planFlightWingSoundPlayback: local path uses browser audio cap', () => {
  const plan = planFlightWingSoundPlayback({ nativeAvailable: false, nowMs: 1000, soundGeneration: 2 });
  assert.equal(plan.path, 'local');
  assert.equal(plan.wingCapMs, FLIGHT_WING_CAP_MS);
  assert.equal(plan.soundGeneration, 2);
  assert.equal(plan.startNativeLease, false);
});

test('planFlightWingSoundPlayback: native path respects lease cooldown', () => {
  const blocked = planFlightWingSoundPlayback({
    nativeAvailable: true,
    nowMs: 1000,
    lastFlightLeaseAt: 900,
    soundGeneration: 1,
  });
  assert.equal(blocked.path, 'native');
  assert.equal(blocked.startNativeLease, false);
  assert.equal(blocked.nextLastFlightLeaseAt, 900);

  const allowed = planFlightWingSoundPlayback({
    nativeAvailable: true,
    nowMs: NATIVE_FLIGHT_LEASE_COOLDOWN_MS + 500,
    lastFlightLeaseAt: 0,
    soundGeneration: 1,
  });
  assert.equal(allowed.startNativeLease, true);
  assert.equal(allowed.nextLastFlightLeaseAt, NATIVE_FLIGHT_LEASE_COOLDOWN_MS + 500);
});

test('scheduleWingCapStop: local stops at wing cap ms', () => {
  const events = [];
  scheduleWingCapStop({
    path: 'local',
    wingCapMs: 1200,
    timerGeneration: 0,
    setTimer: (fn, ms) => {
      assert.equal(ms, 1200);
      fn();
      return 1;
    },
    onLocalStop: () => events.push('local-stop'),
  });
  assert.deepEqual(events, ['local-stop']);
});

test('scheduleWingCapStop: native lease stop is generation guarded', () => {
  const events = [];
  let generation = 3;
  scheduleWingCapStop({
    path: 'native',
    wingCapMs: 1200,
    timerGeneration: 3,
    getCurrentGeneration: () => generation,
    setTimer: (fn) => {
      generation = 4;
      fn();
      return 1;
    },
    onNativeLeaseStop: () => events.push('native-stop'),
  });
  assert.deepEqual(events, []);

  generation = 3;
  scheduleWingCapStop({
    path: 'native',
    wingCapMs: 1200,
    timerGeneration: 3,
    getCurrentGeneration: () => generation,
    setTimer: (fn) => {
      fn();
      return 2;
    },
    onNativeLeaseStop: () => events.push('native-stop'),
  });
  assert.deepEqual(events, ['native-stop']);
});

test('shouldApplyWingCapStop rejects stale generation', () => {
  assert.equal(shouldApplyWingCapStop({ timerGeneration: 1, currentGeneration: 2 }), false);
  assert.equal(shouldApplyWingCapStop({ timerGeneration: 2, currentGeneration: 2 }), true);
});

test('mutation guard: wing cap must stay 1200ms', () => {
  assert.equal(FLIGHT_WING_CAP_MS, 1200);
});
