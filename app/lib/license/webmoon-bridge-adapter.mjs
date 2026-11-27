import { verifyEntitlementToken } from './entitlement-verify.mjs';
import { reduceLicenseState } from './license-state.mjs';
import { buildVerificationKeySet, loadDevPublicKeyFromTmp } from './verification-keys.mjs';

export function normalizeWebmoonBaseUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const origin = new URL(trimmed);
    if (origin.protocol !== 'https:') return null;
    if (origin.username || origin.password || origin.search || origin.hash) return null;
    return origin.origin.replace(/\/$/, '');
  } catch {
    return null;
  }
}

export function createWebmoonBridgeTransport({ webmoonTransport, getDeviceId }) {
  const readDeviceId = typeof getDeviceId === 'function' ? getDeviceId : () => null;
  return {
    async status({ accountId }) {
      const deviceId = readDeviceId();
      if (!deviceId) return { accountId, code: 'no-device' };
      const res = await webmoonTransport.refresh({ deviceId });
      if (!res.ok) return { accountId, code: res.code || 'webmoon-unavailable' };
      return { accountId, entitlement: res.entitlement, serverTime: res.serverTime };
    },
    async activate({ accountId, key }) {
      const deviceId = readDeviceId();
      if (!deviceId) return { accountId, code: 'no-device' };
      const res = await webmoonTransport.activateKey({
        deviceId,
        key,
        idempotencyKey: `activate-${accountId}-${key}`,
      });
      if (!res.ok) return { accountId, code: res.code || 'webmoon-unavailable' };
      return { accountId, entitlement: res.entitlement };
    },
    async revoke({ accountId }) {
      const deviceId = readDeviceId();
      if (!deviceId) return { revoked: false, accountId };
      const res = await webmoonTransport.unlinkDevice({ deviceId });
      return { accountId, revoked: res.ok === true && res.unlinked === true };
    },
  };
}

export function createWebmoonEntitlementVerifier(deps) {
  const env = deps.env ?? process.env;
  const nowSec = deps.nowSec ?? (() => Math.floor(Date.now() / 1000));
  return async function verifyEntitlement(value, { accountId } = {}) {
    const acct = typeof accountId === 'string' ? accountId : 'local';
    if (!value || typeof value.entitlement !== 'string') {
      return { accountId: acct, state: 'unknown', reason: value?.code || 'no-entitlement', entitlements: [] };
    }
    const keys = buildVerificationKeySet(loadDevPublicKeyFromTmp(deps.repoRoot), env);
    const verification = verifyEntitlementToken(value.entitlement, {
      publicKeys: keys,
      deviceFingerprintHash: typeof deps.getDeviceFingerprintHash === 'function' ? deps.getDeviceFingerprintHash() : null,
      deviceKeyThumbprint: typeof deps.getDeviceKeyThumbprint === 'function' ? deps.getDeviceKeyThumbprint() : null,
      nowSec: nowSec(),
    });
    const loaded = deps.store?.load?.() ?? { state: {} };
    const row = reduceLicenseState({
      hasToken: true,
      verification,
      nowSec: nowSec(),
      highestTimeSeenSec: loaded.state?.highestTimeSeenSec ?? null,
      lastRefresh: loaded.state?.lastRefresh ?? null,
    });
    const trialSec = verification.payload?.trial_until;
    const expiresAt = typeof trialSec === 'number' && Number.isFinite(trialSec)
      ? new Date(trialSec * 1000).toISOString()
      : null;
    return {
      accountId: acct,
      state: row.bridge,
      edition: row.edition ?? null,
      expiresAt,
      entitlements: [],
    };
  };
}