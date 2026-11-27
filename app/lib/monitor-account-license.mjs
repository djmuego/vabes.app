import { createWebmoonLicenseBridge } from './webmoon-license-bridge.mjs';
import { createLicenseStore } from './license/license-store.mjs';
import { createWebmoonTransport } from './license/webmoon-transport.mjs';
import {
  createWebmoonBridgeTransport,
  createWebmoonEntitlementVerifier,
  normalizeWebmoonBaseUrl,
} from './license/webmoon-bridge-adapter.mjs';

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
  const webmoonLicenseBridge = baseUrl && deviceIdentity
    ? createWebmoonLicenseBridge({
        transport: createWebmoonBridgeTransport({
          webmoonTransport: createWebmoonTransport({ baseUrl, deviceIdentity }),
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

  return {
    ...webmoonLicenseBridge,
    localEntitlement: () => licenseObserve.projection(),
    async status(accountId) {
      const base = await webmoonLicenseBridge.status(accountId);
      return { ...base, entitlement: licenseObserve.projection() };
    },
  };
}