import os from 'node:os';
import { createAccountWebmoonActions, createEntitlementPersister } from './account-webmoon-actions.mjs';
import { createWebmoonLicenseBridge } from './webmoon-license-bridge.mjs';
import { createLicenseStore } from './license/license-store.mjs';
import { verifyEntitlementToken } from './license/entitlement-verify.mjs';
import { createWebmoonTransport } from './license/webmoon-transport.mjs';
import {
  createWebmoonBridgeTransport,
  createWebmoonEntitlementVerifier,
  normalizeWebmoonBaseUrl,
} from './license/webmoon-bridge-adapter.mjs';
import { buildVerificationKeySet, loadDevPublicKeyFromTmp } from './license/verification-keys.mjs';

export function buildMonitorAccountLicense({
  webmoonBaseUrl,
  deviceIdentity,
  licenseObserve,
  owlDir,
  repoRoot,
  env = process.env,
  getDeviceFingerprintHash,
  getDeviceKeyThumbprint,
} = {}) {
  const baseUrl = normalizeWebmoonBaseUrl(webmoonBaseUrl);
  const store = createLicenseStore(owlDir);
  const webmoonTransport = baseUrl && deviceIdentity
    ? createWebmoonTransport({ baseUrl, deviceIdentity })
    : null;
  const keys = buildVerificationKeySet(loadDevPublicKeyFromTmp(repoRoot), env);
  const persistEntitlement = createEntitlementPersister({
    store,
    verifyEntitlementToken,
    keys,
    getDeviceFingerprintHash,
    getDeviceKeyThumbprint,
    nowSec: () => Math.floor(Date.now() / 1000),
  });
  const webmoonLicenseBridge = webmoonTransport
    ? createWebmoonLicenseBridge({
        transport: createWebmoonBridgeTransport({
          webmoonTransport,
          getDeviceId: () => store.load().state?.deviceId ?? null,
        }),
        verifyEntitlement: createWebmoonEntitlementVerifier({
          repoRoot,
          env,
          store,
          getDeviceFingerprintHash,
          getDeviceKeyThumbprint,
        }),
      })
    : createWebmoonLicenseBridge();

  const deviceLabel = String(os.hostname() || 'device').slice(0, 80);
  const projectEntitlement = () => licenseObserve.projection({ deviceLabel });

  return {
    ...webmoonLicenseBridge,
    localEntitlement: projectEntitlement,
    webmoonActions: webmoonTransport
      ? createAccountWebmoonActions({
        webmoonTransport,
        store,
        deviceIdentity,
        persistEntitlement,
        hostname: os.hostname(),
      })
      : null,
    async status(accountId) {
      const base = await webmoonLicenseBridge.status(accountId);
      return { ...base, entitlement: projectEntitlement() };
    },
  };
}