import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { createDeviceIdentity, hashDeviceFingerprint } from './device-identity.mjs';

/** In-memory DPAPI + synthetic machine readers for offline tests (no PowerShell). */
function createInMemoryWindowsDeviceIdentityDeps(cfg) {
  const vault = new Map();
  let salt = cfg.installSalt ?? crypto.randomBytes(16).toString('hex');

  async function runDpapi(cmd) {
    fs.mkdirSync(cfg.keyDir, { recursive: true });
    if (cmd.action === 'protect') {
      const b64 = String(cmd.payloadB64);
      vault.set(cmd.path, b64);
      fs.writeFileSync(cmd.path, b64, 'utf8');
      return undefined;
    }
    if (cmd.action === 'unprotect') {
      if (vault.has(cmd.path)) return vault.get(cmd.path);
      if (fs.existsSync(cmd.path)) return fs.readFileSync(cmd.path, 'utf8').trim();
      return '';
    }
    throw new Error('unknown dpapi action');
  }

  return {
    readMachineGuid: async () => cfg.machineGuid,
    readDiskSerial: async () => cfg.diskSerial,
    readOrCreateInstallSalt: async () => {
      const saltPath = path.join(cfg.keyDir, 'install-salt.dpapi');
      if (fs.existsSync(saltPath)) {
        const b64 = await runDpapi({ action: 'unprotect', path: saltPath });
        salt = Buffer.from(String(b64), 'base64').toString('utf8');
        return salt;
      }
      await runDpapi({
        action: 'protect',
        path: saltPath,
        payloadB64: Buffer.from(salt, 'utf8').toString('base64'),
      });
      return salt;
    },
    runDpapi,
  };
}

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
    keyDir: path.join(keyDir, 'b'),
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
  const idB = createDeviceIdentity({ platform: 'win32', keyDir: path.join(keyDir, 'b'), ...machineB });
  const fpB = await idB.getFingerprintHash();
  assert.notEqual(fpA.hash, fpB.hash);
  const expectedA = hashDeviceFingerprint({
    machineGuid: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    diskSerial: 'disk-a',
    installSalt: 'salt-a',
  });
  assert.equal(fpA.hash, expectedA);
  fs.rmSync(keyDir, { recursive: true, force: true });
});