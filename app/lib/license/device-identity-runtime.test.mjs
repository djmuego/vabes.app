import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDeviceIdentity, hashDeviceFingerprint } from './device-identity.mjs';
import { createInMemoryWindowsDeviceIdentityDeps } from './device-identity-windows.mjs';

test('win32 production deps refuse fixture fallback', async () => {
  const id = createDeviceIdentity({ platform: 'win32', keyDir: '/nope' });
  const fp = await id.getFingerprintHash();
  assert.equal(fp.ok, false);
  assert.equal(fp.reason, 'identity-unconfigured');
});

test('device identity differs across machines and survives restart', async () => {
  const keyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-device-rt-'));
  const machineA = createInMemoryWindowsDeviceIdentityDeps({
    keyDir,
    machineGuid: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    diskSerial: 'disk-a',
    installSalt: 'salt-a',
  });
  const machineB = createInMemoryWindowsDeviceIdentityDeps({
    keyDir,
    machineGuid: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    diskSerial: 'disk-b',
    installSalt: 'salt-b',
  });
  const idA1 = createDeviceIdentity({ platform: 'win32', keyDir, ...machineA });
  const fpA = await idA1.getFingerprintHash();
  const thA1 = await idA1.getDeviceKeyThumbprint();
  assert.ok(fpA.ok);
  assert.ok(thA1.ok);
  const idA2 = createDeviceIdentity({ platform: 'win32', keyDir, ...machineA });
  const thA2 = await idA2.getDeviceKeyThumbprint();
  assert.equal(thA1.thumbprint, thA2.thumbprint);
  const idB = createDeviceIdentity({ platform: 'win32', keyDir: keyDir + '-b', ...machineB });
  const fpB = await idB.getFingerprintHash();
  assert.notEqual(fpA.hash, fpB.hash);
  const expectedA = hashDeviceFingerprint({
    machineGuid: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    diskSerial: 'disk-a',
    installSalt: 'salt-a',
  });
  assert.equal(fpA.hash, expectedA);
  fs.rmSync(keyDir, { recursive: true, force: true });
  fs.rmSync(keyDir + '-b', { recursive: true, force: true });
});