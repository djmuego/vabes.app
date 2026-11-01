/** Generation-guarded <=1.2s wing sound cap for local audio and native flight lease. */

import { FLIGHT_SOUND_MAX_MS } from './owl-flight-audio.mjs';

export const FLIGHT_WING_CAP_MS = FLIGHT_SOUND_MAX_MS;
export const NATIVE_FLIGHT_LEASE_COOLDOWN_MS = 1500;

export function planFlightWingSoundPlayback(input = {}) {
  const wingCapMs = Number.isFinite(input.wingCapMs) ? input.wingCapMs : FLIGHT_WING_CAP_MS;
  const nowMs = Number.isFinite(input.nowMs) ? input.nowMs : 0;
  const lastFlightLeaseAt = Number.isFinite(input.lastFlightLeaseAt) ? input.lastFlightLeaseAt : -Infinity;
  const leaseCooldownMs = Number.isFinite(input.leaseCooldownMs)
    ? input.leaseCooldownMs
    : NATIVE_FLIGHT_LEASE_COOLDOWN_MS;
  const soundGeneration = Number.isFinite(input.soundGeneration) ? input.soundGeneration : 0;

  if (input.nativeAvailable) {
    const startNativeLease = nowMs - lastFlightLeaseAt >= leaseCooldownMs;
    return {
      path: 'native',
      wingCapMs,
      soundGeneration,
      startNativeLease,
      nextLastFlightLeaseAt: startNativeLease ? nowMs : lastFlightLeaseAt,
    };
  }

  return {
    path: 'local',
    wingCapMs,
    soundGeneration,
    startNativeLease: false,
    nextLastFlightLeaseAt: lastFlightLeaseAt,
  };
}

export function shouldApplyWingCapStop({ timerGeneration, currentGeneration }) {
  return timerGeneration === currentGeneration;
}

export function scheduleWingCapStop(input = {}) {
  const wingCapMs = Number.isFinite(input.wingCapMs) ? input.wingCapMs : FLIGHT_WING_CAP_MS;
  const timerGeneration = Number.isFinite(input.timerGeneration) ? input.timerGeneration : 0;
  const getCurrentGeneration = input.getCurrentGeneration ?? (() => timerGeneration);
  const onLocalStop = input.onLocalStop ?? (() => {});
  const onNativeLeaseStop = input.onNativeLeaseStop ?? (() => {});
  const setTimer = input.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const path = input.path === 'native' ? 'native' : 'local';

  const handle = setTimer(() => {
    if (!shouldApplyWingCapStop({ timerGeneration, currentGeneration: getCurrentGeneration() })) {
      return;
    }
    if (path === 'native') onNativeLeaseStop();
    else onLocalStop();
  }, wingCapMs);

  return { handle, wingCapMs, timerGeneration, path };
}
