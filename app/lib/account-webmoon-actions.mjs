import os from 'node:os';

function extractUidFromVerification(verification) {
  const uid = verification?.payload?.uid;
  return typeof uid === 'string' && uid ? uid : null;
}

/**
 * Server-side WebMoon link/refresh/unlink for the account API (mock or live base URL).
 */
export function createAccountWebmoonActions({
  webmoonTransport,
  store,
  deviceIdentity,
  persistEntitlement,
  hostname = os.hostname(),
}) {
  if (!webmoonTransport || !store || !deviceIdentity) return null;

  async function buildDevice() {
    const fp = await deviceIdentity.getFingerprintHash();
    const pub = await deviceIdentity.getDevicePublicKeyBase64url();
    if (!fp.ok || !pub.ok) return { ok: false, code: 'device-unavailable' };
    return {
      ok: true,
      device: {
        name: String(hostname || 'Vabes').slice(0, 80),
        platform: deviceIdentity.platform || process.platform,
        app_version: '7.0.0-aud24',
        fingerprint_hash: fp.hash,
        public_key: pub.value,
      },
    };
  }

  return {
    async startLink() {
      const built = await buildDevice();
      if (!built.ok) return built;
      const res = await webmoonTransport.startLink({ device: built.device });
      if (!res.ok) return { ok: false, code: res.code || 'network' };
      return {
        ok: true,
        linkId: res.linkId,
        userCode: res.userCode,
        verificationUri: res.verificationUri,
        verificationUriComplete: res.verificationUriComplete,
        interval: res.interval,
        expiresIn: res.expiresIn,
      };
    },
    async claimLink(linkId) {
      if (typeof linkId !== 'string' || !linkId) return { ok: false, code: 'invalid-link' };
      const res = await webmoonTransport.claimLink({ linkId });
      if (!res.ok) return { ok: false, code: res.code || 'network', manageUri: res.manageUri };
      if (res.status === 'pending') return { ok: true, status: 'pending' };
      if (res.status === 'approved') {
        const saved = await persistEntitlement(res.entitlement, res.deviceId, res.serverTime);
        if (!saved.ok) return { ok: false, code: saved.code || 'malformed' };
        return { ok: true, status: 'approved', uid: saved.uid };
      }
      return { ok: false, code: res.code || 'denied', manageUri: res.manageUri };
    },
    async refreshRights() {
      const deviceId = store.load().state?.deviceId;
      if (!deviceId) return { ok: false, code: 'no-device' };
      const res = await webmoonTransport.refresh({ deviceId });
      if (!res.ok) {
        store.saveState({ lastRefresh: { ok: false, reason: res.code || 'network' } });
        return { ok: false, code: res.code || 'network' };
      }
      const saved = await persistEntitlement(res.entitlement, deviceId, res.serverTime);
      if (!saved.ok) return { ok: false, code: saved.code || 'malformed' };
      store.saveState({ lastRefresh: { ok: true }, deviceId });
      return { ok: true };
    },
    async unlinkDevice() {
      const deviceId = store.load().state?.deviceId;
      if (!deviceId) return { ok: false, code: 'no-device' };
      const res = await webmoonTransport.unlinkDevice({ deviceId });
      if (!res.ok) return { ok: false, code: res.code || 'network' };
      store.saveState({ deviceId: null, lastRefresh: { ok: false, reason: 'revoked' } });
      if (typeof store.clearToken === 'function') store.clearToken();
      return { ok: true };
    },
    cabinetUrl() {
      try {
        const origin = webmoonTransport.origin;
        return origin ? `${origin}/cabinet` : null;
      } catch {
        return null;
      }
    },
  };
}

export function createEntitlementPersister({ store, verifyEntitlementToken, keys, getDeviceFingerprintHash, getDeviceKeyThumbprint, nowSec }) {
  return async function persistEntitlement(compact, deviceId, serverTime) {
    if (typeof compact !== 'string' || !compact) return { ok: false, code: 'malformed' };
    const verification = verifyEntitlementToken(compact, {
      publicKeys: keys,
      deviceFingerprintHash: getDeviceFingerprintHash(),
      deviceKeyThumbprint: getDeviceKeyThumbprint(),
      nowSec: nowSec(),
    });
    if (!verification.ok) return { ok: false, code: verification.reason || 'invalid' };
    store.saveToken(compact);
    const patch = { deviceId: deviceId ?? store.load().state?.deviceId };
    if (Number.isFinite(serverTime)) {
      patch.highestTimeSeenSec = Math.max(store.load().state?.highestTimeSeenSec ?? 0, Math.floor(serverTime));
    }
    store.saveState(patch);
    return { ok: true, uid: extractUidFromVerification(verification) };
  };
}