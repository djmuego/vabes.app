import test from 'node:test';
import assert from 'node:assert/strict';
import { authorizeLocalRequest, hostAllowed } from './local-request-auth.mjs';

const PORT = 7090;
const TOKEN = 'loop-token';

test('host refused for foreign host, missing host, wrong port', () => {
  assert.equal(hostAllowed({ headers: { host: 'evil.example:7090' } }, PORT), false);
  assert.equal(hostAllowed({ headers: {} }, PORT), false);
  assert.equal(hostAllowed({ headers: { host: '127.0.0.1:8080' } }, PORT), false);
});

test('allowed local host forms', () => {
  for (const host of ['127.0.0.1:7090', 'localhost:7090', '[::1]:7090']) {
    assert.equal(hostAllowed({ headers: { host } }, PORT), true);
  }
});

test('token GET without Origin but foreign Host is refused', () => {
  const bad = authorizeLocalRequest(
    { method: 'GET', headers: { host: 'evil.example:7090', 'x-loops-token': TOKEN } },
    { port: PORT, token: TOKEN, requireToken: true },
  );
  assert.equal(bad.ok, false);
  assert.equal(bad.code, 'host');
});

test('public GET allowed on local host without token', () => {
  assert.equal(authorizeLocalRequest(
    { method: 'GET', headers: { host: '127.0.0.1:7090' } },
    { port: PORT, requireToken: false },
  ).ok, true);
});

test('POST cross-site refused even with valid token', () => {
  const r = authorizeLocalRequest({
    method: 'POST',
    headers: {
      host: '127.0.0.1:7090',
      origin: 'http://127.0.0.1:7090',
      'x-loops-token': TOKEN,
      'sec-fetch-site': 'cross-site',
    },
  }, { port: PORT, token: TOKEN, requireToken: true });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'sec-fetch-site');
});

test('token route strict fetch site', () => {
  const r = authorizeLocalRequest({
    method: 'GET',
    headers: { host: '127.0.0.1:7090', 'sec-fetch-site': 'cross-site' },
  }, { port: PORT, requireToken: false, strictFetchSite: true });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'sec-fetch-site');
});