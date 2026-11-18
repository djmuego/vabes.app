import test from 'node:test';
import assert from 'node:assert/strict';
import { hostAllowed, sessionTokenRouteAllowed } from './monitor-session-token-route.mjs';

const PORT = 7090;

test('token route refused for foreign Host, Origin and Sec-Fetch-Site', () => {
  assert.equal(hostAllowed({ headers: { host: 'evil.example:7090' } }, PORT), false);
  assert.equal(sessionTokenRouteAllowed({ headers: { host: 'evil.example:7090' } }, PORT).ok, false);
  assert.equal(sessionTokenRouteAllowed({
    headers: { host: '127.0.0.1:7090', origin: 'http://evil.example:7090' },
  }, PORT).code, 'origin');
  assert.equal(sessionTokenRouteAllowed({
    headers: { host: '127.0.0.1:7090', 'sec-fetch-site': 'cross-site' },
  }, PORT).code, 'sec-fetch-site');
});

test('token route allowed for local host without Origin', () => {
  assert.equal(sessionTokenRouteAllowed({ headers: { host: '127.0.0.1:7090' } }, PORT).ok, true);
  assert.equal(sessionTokenRouteAllowed({
    headers: { host: 'localhost:7090', origin: 'http://localhost:7090', 'sec-fetch-site': 'same-origin' },
  }, PORT).ok, true);
});