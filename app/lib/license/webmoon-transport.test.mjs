import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { createDeviceIdentity } from './device-identity.mjs';
import { buildVabesSigningInput, createWebmoonTransport, sha256BodyHex } from './webmoon-transport.mjs';

const HTTPS = 'https://mock.webmoon.test';

function testIdentity() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const id = createDeviceIdentity({ platform: 'win32' });
  id.loadTestKeyPair(
    privateKey.export({ format: 'der', type: 'pkcs8' }),
    publicKey.export({ format: 'der', type: 'spki' }),
  );
  return id;
}

test('signing input matches contract shape', () => {
  const body = JSON.stringify({ key: 'VABES-AAAAA' });
  const input = buildVabesSigningInput('POST', '/api/v1/vabes/devices/dev_1/keys', 1700000000, 'nonce9', body);
  assert.match(input, /^POST\n\/api\/v1\/vabes\/devices\/dev_1\/keys\n1700000000\nnonce9\n/);
  assert.equal(input.split('\n')[4], sha256BodyHex(body));
});

test('rejects non-HTTPS base URL', () => {
  assert.throws(() => createWebmoonTransport({ baseUrl: 'http://evil.test', deviceIdentity: testIdentity() }));
});

test('startLink and claimLink map responses', async () => {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith('/device-links') && init.method === 'POST') {
      return new Response(JSON.stringify({
        link_id: 'lnk_1',
        user_code: 'ABCD-EFGH',
        verification_uri: 'https://admin.webmoon.pro/link',
        expires_in: 900,
        interval: 5,
      }), { status: 201, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/claim')) {
      return new Response(JSON.stringify({ status: 'pending' }), { status: 202 });
    }
    throw new Error('unexpected url ' + url);
  };
  const transport = createWebmoonTransport({ baseUrl: HTTPS, deviceIdentity: testIdentity(), fetch });
  const started = await transport.startLink({
    device: { name: 'PC', platform: 'win32', app_version: '1.0', fingerprint_hash: 'sha256:aa', public_key: 'pk' },
  });
  assert.equal(started.ok, true);
  assert.equal(started.linkId, 'lnk_1');
  assert.equal(calls[0].init.headers['x-vabes-signature'], undefined);
  const claimed = await transport.claimLink({ linkId: 'lnk_1' });
  assert.equal(claimed.ok, true);
  assert.equal(claimed.status, 'pending');
  const headers = calls[1].init.headers;
  assert.equal(headers['x-vabes-device'], 'lnk_1');
  assert.ok(headers['x-vabes-signature']);
});

test('signed refresh verifies with device key', async () => {
  const identity = testIdentity();
  let capturedInput = '';
  const origSign = identity.sign.bind(identity);
  identity.sign = async (data) => {
    capturedInput = typeof data === 'string' ? data : data.toString('utf8');
    return origSign(data);
  };
  const fetch = async (url, init) => {
    assert.ok(init.headers['x-vabes-signature']);
    return new Response(JSON.stringify({ entitlement: 'eyJh', server_time: 42 }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  const transport = createWebmoonTransport({ baseUrl: HTTPS, deviceIdentity: identity, fetch, now: () => 1700000000000 });
  const out = await transport.refresh({ deviceId: 'dev_x' });
  assert.equal(out.ok, true);
  assert.equal(out.entitlement, 'eyJh');
  assert.match(capturedInput, /^POST\n\/api\/v1\/vabes\/devices\/dev_x\/entitlement\n1700000000\n/);
});

test('network errors retry then return network code', async () => {
  let attempts = 0;
  const fetch = async () => {
    attempts += 1;
    throw new Error('offline');
  };
  const transport = createWebmoonTransport({
    baseUrl: HTTPS,
    deviceIdentity: testIdentity(),
    fetch,
    timeoutMs: 50,
    now: () => 1700000000000,
  });
  const out = await transport.unlinkDevice({ deviceId: 'dev_y' });
  assert.equal(out.ok, false);
  assert.equal(out.code, 'network');
  assert.equal(attempts, 3);
});

test('activateKey maps key_used and sends idempotency header', async () => {
  const fetch = async (_url, init) => {
    assert.equal(init.headers['idempotency-key'], 'once');
    return new Response(JSON.stringify({ error: 'key_used' }), { status: 409 });
  };
  const transport = createWebmoonTransport({ baseUrl: HTTPS, deviceIdentity: testIdentity(), fetch });
  const out = await transport.activateKey({ deviceId: 'dev_z', key: 'VABES-KEY', idempotencyKey: 'once' });
  assert.equal(out.ok, false);
  assert.equal(out.code, 'key_used');
});