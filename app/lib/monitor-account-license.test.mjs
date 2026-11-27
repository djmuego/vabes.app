import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import test from 'node:test';
import { createDeviceIdentity } from './license/device-identity.mjs';
import { createLicenseObserveRuntime } from './license/license-observe.mjs';
import { normalizeWebmoonBaseUrl } from './license/webmoon-bridge-adapter.mjs';
import { buildMonitorAccountLicense } from './monitor-account-license.mjs';

test('normalizeWebmoonBaseUrl accepts HTTPS origin only', () => {
  assert.equal(normalizeWebmoonBaseUrl('http://mock.test'), null);
  assert.equal(normalizeWebmoonBaseUrl('https://mock.test/path'), 'https://mock.test');
  assert.equal(normalizeWebmoonBaseUrl('https://mock.test/'), 'https://mock.test');
});

test('buildMonitorAccountLicense stays unconfigured without base URL', () => {
  const licenseObserve = createLicenseObserveRuntime({ owlDir: '', repoRoot: process.cwd() });
  const license = buildMonitorAccountLicense({ licenseObserve, owlDir: '', repoRoot: process.cwd() });
  assert.equal(license.configured, false);
});

test('buildMonitorAccountLicense configures bridge when HTTPS base is set', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const id = createDeviceIdentity({ platform: 'win32' });
  id.loadTestKeyPair(
    privateKey.export({ format: 'der', type: 'pkcs8' }),
    publicKey.export({ format: 'der', type: 'spki' }),
  );
  const licenseObserve = createLicenseObserveRuntime({ owlDir: '', repoRoot: process.cwd() });
  const license = buildMonitorAccountLicense({
    webmoonBaseUrl: 'https://mock.test',
    deviceIdentity: id,
    licenseObserve,
    owlDir: '',
    repoRoot: process.cwd(),
    getDeviceFingerprintHash: () => 'sha256:aa',
    getDeviceKeyThumbprint: () => 'sha256:bb',
  });
  assert.equal(license.configured, true);
  assert.equal(typeof license.localEntitlement, 'function');
});