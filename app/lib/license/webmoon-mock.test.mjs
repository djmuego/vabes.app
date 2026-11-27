import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import test from 'node:test';
import { createDeviceIdentity } from './device-identity.mjs';
import { createWebmoonTransport } from './webmoon-transport.mjs';
import { createWebmoonMock, loadIssuerMaterialSync, startWebmoonMockServer } from '../../../tools/webmoon-mock.mjs';

function mockReq(method, url, headers, bodyText = '') {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = headers ?? {};
  queueMicrotask(() => {
    if (bodyText) req.emit('data', Buffer.from(bodyText, 'utf8'));
    req.emit('end');
  });
  return req;
}

async function dispatch(mock, method, pathname, { headers = {}, body = '' } = {}) {
  let status = 500;
  let bodyOut = '';
  const res = {
    writeHead(code) { status = code; },
    end(chunk) { bodyOut = chunk ? chunk.toString('utf8') : ''; },
  };
  await mock.handle(mockReq(method, pathname, headers, body), res);
  let json = null;
  if (bodyOut) {
    try { json = JSON.parse(bodyOut); } catch { json = null; }
  }
  return { status, json, body: bodyOut };
}

function testIdentity() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const id = createDeviceIdentity({ platform: 'win32' });
  id.loadTestKeyPair(
    privateKey.export({ format: 'der', type: 'pkcs8' }),
    publicKey.export({ format: 'der', type: 'spki' }),
  );
  return { identity: id, publicKey };
}

function mockIssuer() {
  const issuer = loadIssuerMaterialSync();
  return createWebmoonMock({
    issuerPrivateKey: issuer.privateKey,
    issuerKid: issuer.kid,
    issuerPublicKeyPem: issuer.publicKeyPem,
    now: () => 1_700_000_000,
  });
}

test('mock scenarios: pending, approve, denied, expired, revoked, key_used', async () => {
  const { identity, publicKey } = testIdentity();
  const pubB64 = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url');
  const device = {
    name: 'PC',
    platform: 'win32',
    app_version: '1.0',
    fingerprint_hash: 'sha256:aa',
    public_key: pubB64,
  };

  const pending = mockIssuer();
  const started = await dispatch(pending, 'POST', '/api/v1/vabes/device-links', { body: JSON.stringify({ device }) });
  assert.equal(started.status, 201);
  const { link_id: linkId } = started.json;
  const claimPath = `/api/v1/vabes/device-links/${encodeURIComponent(linkId)}/claim`;
  let claim = await dispatch(pending, 'POST', claimPath, {
    headers: await signedHeaders(identity, 'POST', claimPath, linkId, '{}'),
    body: '{}',
  });
  assert.equal(claim.status, 202);
  pending.approveLink(linkId);
  claim = await dispatch(pending, 'POST', claimPath, {
    headers: await signedHeaders(identity, 'POST', claimPath, linkId, '{}'),
    body: '{}',
  });
  assert.equal(claim.status, 200);
  assert.ok(claim.json.entitlement);

  const denied = mockIssuer();
  denied.setScenario('deny');
  const dStart = await dispatch(denied, 'POST', '/api/v1/vabes/device-links', { body: JSON.stringify({ device }) });
  const dClaim = await dispatch(denied, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(dStart.json.link_id)}/claim`, {
    headers: await signedHeaders(identity, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(dStart.json.link_id)}/claim`, dStart.json.link_id, '{}'),
    body: '{}',
  });
  assert.equal(dClaim.status, 403);
  assert.equal(dClaim.json.error, 'denied');

  const expired = mockIssuer();
  expired.setScenario('expired');
  const eStart = await dispatch(expired, 'POST', '/api/v1/vabes/device-links', { body: JSON.stringify({ device }) });
  const eClaim = await dispatch(expired, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(eStart.json.link_id)}/claim`, {
    headers: await signedHeaders(identity, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(eStart.json.link_id)}/claim`, eStart.json.link_id, '{}'),
    body: '{}',
  });
  assert.equal(eClaim.status, 410);

  const revoked = mockIssuer();
  revoked.setScenario('auto-approve');
  const rStart = await dispatch(revoked, 'POST', '/api/v1/vabes/device-links', { body: JSON.stringify({ device }) });
  const rClaim = await dispatch(revoked, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(rStart.json.link_id)}/claim`, {
    headers: await signedHeaders(identity, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(rStart.json.link_id)}/claim`, rStart.json.link_id, '{}'),
    body: '{}',
  });
  const deviceId = rClaim.json.device_id;
  revoked.setScenario('revoked');
  const refresh = await dispatch(revoked, 'POST', `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}/entitlement`, {
    headers: await signedHeaders(identity, 'POST', `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}/entitlement`, deviceId, '{}'),
    body: '{}',
  });
  assert.equal(refresh.status, 403);
  assert.equal(refresh.json.error, 'revoked');

  const keyMock = mockIssuer();
  keyMock.setScenario('auto-approve');
  const kStart = await dispatch(keyMock, 'POST', '/api/v1/vabes/device-links', { body: JSON.stringify({ device }) });
  const kClaim = await dispatch(keyMock, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(kStart.json.link_id)}/claim`, {
    headers: await signedHeaders(identity, 'POST', `/api/v1/vabes/device-links/${encodeURIComponent(kStart.json.link_id)}/claim`, kStart.json.link_id, '{}'),
    body: '{}',
  });
  const kid = kClaim.json.device_id;
  const activate = async () => dispatch(keyMock, 'POST', `/api/v1/vabes/devices/${encodeURIComponent(kid)}/keys`, {
    headers: {
      ...(await signedHeaders(identity, 'POST', `/api/v1/vabes/devices/${encodeURIComponent(kid)}/keys`, kid, JSON.stringify({ key: 'VABES-TEST' }))),
      'idempotency-key': 'once',
    },
    body: JSON.stringify({ key: 'VABES-TEST' }),
  });
  assert.equal((await activate()).status, 200);
  assert.equal((await activate()).status, 409);
});

async function signedHeaders(identity, method, path, deviceHeader, body) {
  const bodyText = body ?? '';
  const timestampSec = 1_700_000_000;
  const nonce = randomBytes(16).toString('base64url');
  const { buildVabesSigningInput } = await import('./webmoon-transport.mjs');
  const input = buildVabesSigningInput(method, path, timestampSec, nonce, bodyText);
  const signed = await identity.sign(input);
  assert.equal(signed.ok, true);
  return {
    'x-vabes-device': deviceHeader,
    'x-vabes-timestamp': String(timestampSec),
    'x-vabes-nonce': nonce,
    'x-vabes-signature': signed.signature,
  };
}

test('transport against live mock HTTPS server', async (t) => {
  let host;
  try {
    host = await startWebmoonMockServer({ port: 0, scenario: 'auto-approve' });
  } catch (e) {
    t.skip(e?.message || 'openssl unavailable');
    return;
  }
  t.after(async () => { await host.close(); });
  const prev = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  t.after(() => { process.env.NODE_TLS_REJECT_UNAUTHORIZED = prev; });
  const { identity, publicKey } = testIdentity();
  const pubB64 = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url');
  const transport = createWebmoonTransport({
    baseUrl: host.origin,
    deviceIdentity: identity,
    now: () => 1_700_000_000_000,
  });
  const started = await transport.startLink({
    device: { name: 'PC', platform: 'win32', app_version: '7.0', fingerprint_hash: 'sha256:bb', public_key: pubB64 },
  });
  assert.equal(started.ok, true);
  const claimed = await transport.claimLink({ linkId: started.linkId });
  assert.equal(claimed.ok, true);
  assert.equal(claimed.status, 'approved');
  const refreshed = await transport.refresh({ deviceId: claimed.deviceId });
  assert.equal(refreshed.ok, true);
  assert.ok(refreshed.entitlement);
});