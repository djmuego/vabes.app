import { mapLicenseStateToBridge } from './license-bridge-map.mjs';

const DAY_SEC = 24 * 60 * 60;

function asSec(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value);
  if (typeof value === 'string' && value) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return Math.floor(ms / 1000);
    const n = Number(value);
    if (Number.isFinite(n)) return Math.floor(n);
  }
  return null;
}

/**
 * Pure reducer for licence state (items 3 + bridge map).
 * @param {{
 *   hasToken?: boolean,
 *   verification?: { ok: boolean, reason?: string, payload?: object },
 *   nowSec?: number,
 *   buildDateSec?: number | null,
 *   highestTimeSeenSec?: number | null,
 *   lastRefresh?: { ok: boolean, reason?: string } | null,
 * }} input
 */
export function reduceLicenseState(input) {
  const now = Number.isFinite(input.nowSec) ? input.nowSec : Math.floor(Date.now() / 1000);
  const highest = input.highestTimeSeenSec ?? null;
  if (highest != null && now < highest - DAY_SEC) {
    return finish({
      state: 'error',
      mode: 'restricted',
      edition: null,
      caps: null,
      reason: 'clock',
      updatesUntil: null,
      offlineUntil: null,
      nextRefreshAt: null,
    });
  }

  if (!input.hasToken) {
    return finish({
      state: 'unactivated',
      mode: 'restricted',
      edition: null,
      caps: null,
      reason: null,
      updatesUntil: null,
      offlineUntil: null,
      nextRefreshAt: null,
    });
  }

  const verification = input.verification ?? { ok: false, reason: 'malformed' };
  if (!verification.ok) {
    return finish({
      state: 'error',
      mode: 'restricted',
      edition: null,
      caps: null,
      reason: verification.reason ?? 'invalid',
      updatesUntil: null,
      offlineUntil: null,
      nextRefreshAt: null,
    });
  }

  const payload = verification.payload ?? {};
  const edition = typeof payload.edition === 'string' ? payload.edition : null;
  const caps = payload.caps && typeof payload.caps === 'object' ? payload.caps : null;
  const trialUntil = asSec(payload.trial_until);
  const offlineUntil = asSec(payload.offline_until);
  const updatesUntil = asSec(payload.updates_until);
  const refreshAfter = asSec(payload.refresh_after);
  const basis = payload.basis;

  let restrictedByBuild = false;
  const buildDate = input.buildDateSec;
  if (buildDate != null && updatesUntil != null && buildDate > updatesUntil) {
    restrictedByBuild = true;
  }

  const refreshFailed = input.lastRefresh && input.lastRefresh.ok === false;

  let state = 'full';
  let reason = null;

  if (basis === 'trial' && trialUntil != null && now > trialUntil) {
    state = 'expired';
    reason = 'trial-ended';
  } else if (basis === 'trial') {
    state = 'trial';
  }

  if (refreshFailed && offlineUntil != null && now <= offlineUntil && state === 'full') {
    state = 'offline-grace';
    reason = input.lastRefresh.reason ?? 'refresh-failed';
  } else if (offlineUntil != null && now > offlineUntil && (state === 'full' || state === 'offline-grace')) {
    state = 'expired';
    reason = 'offline-ended';
  }

  if (restrictedByBuild && state === 'full') {
    reason = 'updates-ended';
  }

  const mode = (restrictedByBuild || state === 'expired' || state === 'error') ? 'restricted' : 'full';
  if (restrictedByBuild && state === 'full') {
    // still full entitlement record but restricted capabilities
  }

  return finish({
    state,
    mode,
    edition,
    caps,
    reason,
    updatesUntil,
    offlineUntil,
    nextRefreshAt: refreshAfter,
    bridge: mapLicenseStateToBridge(state),
  });
}

function finish(row) {
  return {
    ...row,
    bridge: row.bridge ?? mapLicenseStateToBridge(row.state),
  };
}