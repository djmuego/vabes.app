import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { randomBytes } from 'node:crypto';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { createAccountNodeHandler } from './account-node-handler.mjs';
import { createDeviceIdentity } from './license/device-identity.mjs';
import { createLicenseObserveRuntime } from './license/license-observe.mjs';
import { buildMonitorAccountLicense } from './monitor-account-license.mjs';
import { startWebmoonMockServer } from '../../tools/webmoon-mock.mjs';

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

test('account webmoon link routes end-to-end with configured stub', async () => {
  let handle;
  const server = createServer((req, res) => {
    void handle(req, res).then(found => { if (!found) { res.statusCode = 404; res.end(); } });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: false });
  let claimCalls = 0;
  const webmoonActions = {
    async startLink() {
      return { ok: true, linkId: 'lnk_stub', userCode: 'WXYZ-1234', verificationUri: 'https://example.test/link', interval: 2, expiresIn: 600 };
    },
    async claimLink(linkId) {
      claimCalls++;
      assert.equal(linkId, 'lnk_stub');
      return { ok: true, status: 'approved', uid: 'wm_stub_uid' };
    },
  };
  const license = {
    configured: true,
    localEntitlement: () => ({ state: 'trial', mode: 'full', edition: 'Pro', reason: null }),
  };
  const accountApi = createAccountApi({
    auth: account.auth, profiles: account.profiles, baseURL, localPassword: false, license, webmoonActions,
  });
  handle = createAccountNodeHandler({ auth: account.auth, accountApi, baseURL, localPassword: false });
  try {
    const start = await fetch(`${baseURL}/api/account/webmoon/link/start`, {
      method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json' }, body: '{}',
    });
    assert.equal(start.status, 200);
    const started = await start.json();
    assert.equal(started.userCode, 'WXYZ-1234');
    const claim = await fetch(`${baseURL}/api/account/webmoon/link/claim`, {
      method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json' },
      body: JSON.stringify({ linkId: started.linkId }),
    });
    assert.equal(claim.status, 200);
    assert.equal((await claim.json()).status, 'approved');
    assert.equal(claimCalls, 1);
    assert.equal(account.profiles.resolveActiveUserId(), 'wm_stub_uid');
  } finally {
    account.close();
    server.close();
  }
});

test('account API link start and claim against HTTPS mock', async (t) => {
  let host;
  try {
    host = await startWebmoonMockServer({ port: 0, scenario: 'auto-approve' });
  } catch (e) {
    t.skip(e?.message || 'openssl unavailable');
    return;
  }
  const owlDir = mkdtempSync(join(tmpdir(), 'aud24-link-'));
  t.after(async () => {
    await host.close();
    rmSync(owlDir, { recursive: true, force: true });
  });
  const prevTls = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  t.after(() => { process.env.NODE_TLS_REJECT_UNAUTHORIZED = prevTls; });
  const prevDevLicense = process.env.VABES_DEV_LICENSE;
  process.env.VABES_DEV_LICENSE = '1';
  t.after(() => {
    if (prevDevLicense === undefined) delete process.env.VABES_DEV_LICENSE;
    else process.env.VABES_DEV_LICENSE = prevDevLicense;
  });

  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const deviceIdentity = createDeviceIdentity({
    platform: 'win32',
    readMachineGuid: async () => 'guid-aud24-mock',
    readDiskSerial: async () => 'disk-aud24-mock',
    readOrCreateInstallSalt: async () => 'salt-aud24-mock',
    runDpapi: async () => {},
    keyDir: join(owlDir, 'keys'),
  });
  deviceIdentity.loadTestKeyPair(
    privateKey.export({ format: 'der', type: 'pkcs8' }),
    publicKey.export({ format: 'der', type: 'spki' }),
  );
  const fp = await deviceIdentity.getFingerprintHash();
  const dkt = await deviceIdentity.getDeviceKeyThumbprint();
  assert.equal(fp.ok, true);
  assert.equal(dkt.ok, true);

  const licenseObserve = createLicenseObserveRuntime({
    owlDir,
    repoRoot,
    deviceFingerprintHash: fp.hash,
    deviceKeyThumbprint: dkt.thumbprint,
    nowSec: () => 1_700_000_000,
  });
  const license = buildMonitorAccountLicense({
    webmoonBaseUrl: host.origin,
    deviceIdentity,
    licenseObserve,
    owlDir,
    repoRoot,
    getDeviceFingerprintHash: () => fp.hash,
    getDeviceKeyThumbprint: () => dkt.thumbprint,
  });
  assert.equal(license.configured, true);

  let handle;
  const server = createServer((req, res) => {
    void handle(req, res).then(found => { if (!found) { res.statusCode = 404; res.end(); } });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: false });
  const accountApi = createAccountApi({
    auth: account.auth,
    profiles: account.profiles,
    baseURL,
    localPassword: false,
    license,
    webmoonActions: license.webmoonActions,
  });
  handle = createAccountNodeHandler({ auth: account.auth, accountApi, baseURL, localPassword: false });
  try {
    const me0 = await (await fetch(`${baseURL}/api/account/me`)).json();
    assert.equal(me0.mode, 'local');
    assert.equal(me0.licenseConfigured, true);
    const started = await fetch(`${baseURL}/api/account/webmoon/link/start`, {
      method: 'POST',
      headers: { origin: baseURL, 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(started.status, 200);
    const startBody = await started.json();
    assert.equal(startBody.ok, true);
    assert.match(startBody.userCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    const claimed = await fetch(`${baseURL}/api/account/webmoon/link/claim`, {
      method: 'POST',
      headers: { origin: baseURL, 'content-type': 'application/json' },
      body: JSON.stringify({ linkId: startBody.linkId }),
    });
    assert.equal(claimed.status, 200);
    const claimBody = await claimed.json();
    assert.equal(claimBody.status, 'approved');
    assert.ok(claimBody.license);
    assert.notEqual(claimBody.license.state, 'unknown');
    const me1 = await (await fetch(`${baseURL}/api/account/me`)).json();
    assert.equal(me1.profile.displayName, me0.profile?.displayName ?? '');
    assert.doesNotMatch(JSON.stringify(me1), /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\./);
  } finally {
    account.close();
    server.close();
  }
});