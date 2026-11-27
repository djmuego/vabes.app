import test from 'node:test';
import assert from 'node:assert/strict';
import { authorizeConvMcpBridge, convRequestUsesBridgeToken } from './conv-mcp-bridge-auth.mjs';

test('bridge auth rejects missing or wrong token and accepts a match on loopback', () => {
  const deps = { bridgeToken: 'bridge-fixture-32-chars-abcdefghij', token: 'page', port: 7090 };
  const base = { headers: { host: '127.0.0.1:7090' } };
  assert.equal(convRequestUsesBridgeToken(base), false);
  const bad = { ...base, headers: { ...base.headers, 'x-vabes-bridge-token': 'wrong' } };
  assert.equal(convRequestUsesBridgeToken(bad), true);
  assert.equal(authorizeConvMcpBridge(bad, deps).ok, false);
  const ok = { ...base, headers: { ...base.headers, 'x-vabes-bridge-token': deps.bridgeToken } };
  assert.equal(authorizeConvMcpBridge(ok, deps).ok, true);
});