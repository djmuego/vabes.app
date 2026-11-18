import assert from 'node:assert/strict';
import { createHash, createPublicKey, generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ENTITLEMENT_TOKEN_MAX_BYTES, parseEntitlementToken } from './entitlement-token.mjs';
import { verifyEntitlementToken } from './entitlement-verify.mjs';
import { buildVerificationKeySet } from './verification-keys.mjs';
import { reduceLicenseState } from './license-state.mjs';
import { projectLicenseView } from './license-projection.mjs';
import { canLicenseAction, LICENSE_GATE_ACTIONS } from './license-gates.mjs';
import { createDeviceIdentity, hashDeviceFingerprint, thumbprintPublicKey } from './device-identity.mjs';
import { createLicenseStore } from './license-store.mjs';
import { signEntitlementCompact } from './test-signing.mjs';

const FIX = {
  machineGuid: 'aaaa-bbbb-cccc',
  diskSerial: 'DISK-001',
  installSalt: 'salt-xyz',
};

function basePayload(now, overrides = {}) {
  return {
    iss: 'https://admin.webmoon.pro',
    prd: 'vabes',
    eid: 'ent_test',
    wid: 'ws_test',
    uid: 'usr_test',
    did: 'dev_test',
    dfp: hashDeviceFingerprint(FIX),
    dkt: 'sha256:placeholder',
    edition: 'pro',
    basis: 'license',
    caps: {
      projects_max: null,
      agents_max: null,
      devices_max: 2,
      archive_days: 30,
      features: ['analytics', 'telegram-local'],
    },
    iat: now - 3600,
    refresh_after: now + 86400,
    offline_until: now + 21 * 86400,
    trial_until: null,
    updates_until: now + 365 * 86400,
    jti: 'jti-test',
    extra_ignored: true,
    ...overrides,
  };
}

function keySetFrom(pair, kid = 'kid-a') {
  return buildVerificationKeySet({
    kid,
    publicKeyDer: pair.publicKey.export({ format: 'der', type: 'spki' }),
  }, { VABES_DEV_LICENSE: '1' });
}

test('entitlement token parse and limits', () => {
  assert.equal(parseEntitlementToken(42).reason, 'malformed');
  const big = 'a'.repeat(ENTITLEMENT_TOKEN_MAX_BYTES + 1);
  assert.equal(parseEntitlementToken(big).reason, 'oversize');
});

test('verify entitlement fixtures', () => {
  const pairA = generateKeyPairSync('ed25519');
  const pairB = generateKeyPairSync('ed25519');
  const now = Math.floor(Date.now() / 1000);
  const dkt = thumbprintPublicKey(pairA.publicKey);
  const payload = basePayload(now, { dkt });
  const compact = signEntitlementCompact(payload, pairA.privateKey, 'kid-a');
  const keys = { ...keySetFrom(pairA, 'kid-a'), 'kid-b': pairB.publicKey };

  const ok = verifyEntitlementToken(compact, {
    publicKeys: keys,
    deviceFingerprintHash: payload.dfp,
    deviceKeyThumbprint: dkt,
    nowSec: now,
  });
  assert.equal(ok.ok, true);

  assert.equal(
    verifyEntitlementToken(compact, { publicKeys: keys, deviceFingerprintHash: 'sha256:deadbeef', deviceKeyThumbprint: dkt, nowSec: now }).reason,
    'fingerprint-mismatch',
  );
  assert.equal(
    verifyEntitlementToken(compact, { publicKeys: keys, deviceFingerprintHash: payload.dfp, deviceKeyThumbprint: 'sha256:wrong', nowSec: now }).reason,
    'device-key-mismatch',
  );

  const wrongProduct = signEntitlementCompact({ ...payload, prd: 'luna' }, pairA.privateKey, 'kid-a');
  assert.equal(verifyEntitlementToken(wrongProduct, { publicKeys: keys, deviceFingerprintHash: payload.dfp, deviceKeyThumbprint: dkt, nowSec: now }).reason, 'wrong-product');

  const tampered = `${compact}x`;
  assert.equal(verifyEntitlementToken(tampered, { publicKeys: keys, nowSec: now }).ok, false);

  const parts = compact.split('.');
  parts[2] = signEntitlementCompact(payload, pairB.privateKey, 'kid-a').split('.')[2];
  assert.equal(verifyEntitlementToken(parts.join('.'), { publicKeys: keys, deviceFingerprintHash: payload.dfp, deviceKeyThumbprint: dkt, nowSec: now }).reason, 'invalid-signature');

  const badAlg = signEntitlementCompact(payload, pairA.privateKey, 'kid-a').replace(signEntitlementCompact(payload, pairA.privateKey, 'kid-a').split('.')[0],
    Buffer.from(JSON.stringify({ alg: 'HS256', kid: 'kid-a' }), 'utf8').toString('base64url'));
  assert.equal(parseEntitlementToken(badAlg).reason, 'invalid-alg');

  const unknownKid = signEntitlementCompact(payload, pairA.privateKey, 'missing');
  assert.equal(verifyEntitlementToken(unknownKid, { publicKeys: keys, nowSec: now }).reason, 'unknown-kid');

  const rotatePayload = { ...payload, dkt: thumbprintPublicKey(pairB.publicKey) };
  const keyRotate = signEntitlementCompact(rotatePayload, pairB.privateKey, 'kid-b');
  const rotateKeys = keySetFrom(pairB, 'kid-b');
  assert.equal(verifyEntitlementToken(keyRotate, { publicKeys: rotateKeys, deviceFingerprintHash: payload.dfp, deviceKeyThumbprint: rotatePayload.dkt, nowSec: now }).ok, true);

  assert.doesNotThrow(() => verifyEntitlementToken(null, { publicKeys: keys }));
});

test('license state machine', () => {
  const now = 1_700_000_000;
  const payload = basePayload(now);
  const licensed = reduceLicenseState({
    hasToken: true,
    verification: { ok: true, payload },
    nowSec: now,
    buildDateSec: now - 10,
    highestTimeSeenSec: now - 5,
  });
  assert.equal(licensed.state, 'full');
  assert.equal(licensed.mode, 'full');

  const trialEnd = reduceLicenseState({
    hasToken: true,
    verification: { ok: true, payload: { ...payload, basis: 'trial', trial_until: now - 1 } },
    nowSec: now,
  });
  assert.equal(trialEnd.state, 'expired');

  const clock = reduceLicenseState({ hasToken: true, verification: { ok: true, payload }, nowSec: now, highestTimeSeenSec: now + 90000 });
  assert.equal(clock.state, 'error');
  assert.equal(clock.reason, 'clock');

  const updates = reduceLicenseState({
    hasToken: true,
    verification: { ok: true, payload: { ...payload, updates_until: now - 10 } },
    nowSec: now,
    buildDateSec: now,
  });
  assert.equal(updates.mode, 'restricted');
  assert.equal(updates.reason, 'updates-ended');

  const offline = reduceLicenseState({
    hasToken: true,
    verification: { ok: true, payload },
    nowSec: now,
    lastRefresh: { ok: false, reason: 'network' },
  });
  assert.equal(offline.state, 'offline-grace');

  const offlineEnd = reduceLicenseState({
    hasToken: true,
    verification: { ok: true, payload: { ...payload, offline_until: now - 1 } },
    nowSec: now,
    lastRefresh: { ok: false, reason: 'network' },
  });
  assert.equal(offlineEnd.state, 'expired');
});

test('gates and projection', () => {
  const basicCaps = { projects_max: 1, agents_max: 5, archive_days: 7, features: [] };
  const deny = canLicenseAction('project.create', { mode: 'full', state: 'full', caps: basicCaps, counts: { projects: 1 } });
  assert.equal(deny.allowed, false);
  const restricted = canLicenseAction('cycle.start', { mode: 'restricted', state: 'full', caps: basicCaps });
  assert.equal(restricted.allowed, false);
  for (const action of LICENSE_GATE_ACTIONS) {
    assert.ok(typeof canLicenseAction(action, { mode: 'full', state: 'full', caps: basicCaps }).allowed === 'boolean');
  }
  const view = projectLicenseView({ state: 'trial', mode: 'full', edition: 'pro', updatesUntil: 100, offlineUntil: 200, reason: null });
  assert.equal(view.state, 'trial');
  assert.ok(!('token' in view));
  const dumped = JSON.stringify(view);
  assert.equal(dumped.includes('sha256'), false);
});

test('device identity injected only', async () => {
  const logs = [];
  const identity = createDeviceIdentity({
    platform: 'win32',
    readMachineGuid: async () => FIX.machineGuid,
    readDiskSerial: async () => FIX.diskSerial,
    readOrCreateInstallSalt: async () => FIX.installSalt,
    log: (...a) => logs.push(a.join(' ')),
    runDpapi: async () => {},
    keyDir: '/fake',
  });
  const fp1 = await identity.getFingerprintHash();
  const fp2 = await identity.getFingerprintHash();
  assert.equal(fp1.hash, fp2.hash);
  assert.equal(logs.some((l) => l.includes(FIX.machineGuid)), false);
  const thumb = await identity.getDeviceKeyThumbprint();
  assert.match(thumb.thumbprint, /^sha256:[a-f0-9]{64}$/);
  const signResult = await identity.sign('hello');
  assert.ok(signResult.signature);
  assert.equal(logs.join('').includes('BEGIN'), false);
  const unsupported = createDeviceIdentity({ platform: 'linux' });
  assert.equal((await unsupported.getFingerprintHash()).reason, 'unsupported');
});

test('license store atomic', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-lic-'));
  const store = createLicenseStore(dir);
  store.saveToken(signEntitlementCompact(basePayload(1_700_000_000), generateKeyPairSync('ed25519').privateKey));
  store.saveState({ highestTimeSeenSec: 1_700_000_100, lastRefresh: { ok: true } });
  const loaded = store.load();
  assert.ok(loaded.token);
  assert.equal(loaded.state.highestTimeSeenSec, 1_700_000_100);
  const compact = store.readTokenCompact();
  assert.equal(typeof compact, 'string');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('dev key set only with VABES_DEV_LICENSE', () => {
  const pair = generateKeyPairSync('ed25519');
  const off = buildVerificationKeySet({ kid: 'dev-local', publicKeyDer: pair.publicKey.export({ format: 'der', type: 'spki' }) }, { VABES_DEV_LICENSE: '0' });
  assert.equal(Object.keys(off).length, 0);
  const on = buildVerificationKeySet({ kid: 'dev-local', publicKeyDer: pair.publicKey.export({ format: 'der', type: 'spki' }) }, { VABES_DEV_LICENSE: '1' });
  assert.ok(on['dev-local']);
});

test('mutation on signature verification', () => {
  const pair = generateKeyPairSync('ed25519');
  const now = 1_700_000_000;
  const payload = basePayload(now, { dkt: thumbprintPublicKey(pair.publicKey) });
  const compact = signEntitlementCompact(payload, pair.privateKey, 'kid-a');
  const keys = keySetFrom(pair, 'kid-a');
  const parsed = parseEntitlementToken(compact);
  const mutatedPayload = { ...parsed.payload, edition: 'basic' };
  const mutated = signEntitlementCompact(mutatedPayload, pair.privateKey, 'kid-a');
  assert.notEqual(compact, mutated);
  assert.equal(verifyEntitlementToken(mutated, {
    publicKeys: keys,
    deviceFingerprintHash: payload.dfp,
    deviceKeyThumbprint: payload.dkt,
    nowSec: now,
  }).ok, true);
  const bad = compact.slice(0, -2) + 'xx';
  assert.equal(verifyEntitlementToken(bad, { publicKeys: keys, nowSec: now }).ok, false);
});