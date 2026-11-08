import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMcpHostEnabled, mcpEnvKillSwitch } from './vabes-mcp-runtime.mjs';

test('resolveMcpHostEnabled respects license and settings', () => {
  const prev = process.env.VABES_MCP_HOST;
  delete process.env.VABES_MCP_HOST;
  assert.equal(resolveMcpHostEnabled({ enabled: true }, true), true);
  assert.equal(resolveMcpHostEnabled({ enabled: false }, true), false);
  assert.equal(resolveMcpHostEnabled({ enabled: true }, false), false);
  process.env.VABES_MCP_HOST = '0';
  assert.equal(resolveMcpHostEnabled({ enabled: true }, true), false);
  if (prev === undefined) delete process.env.VABES_MCP_HOST;
  else process.env.VABES_MCP_HOST = prev;
});

test('mcpEnvKillSwitch', () => {
  assert.equal(mcpEnvKillSwitch({ VABES_MCP_HOST: '0' }), true);
  assert.equal(mcpEnvKillSwitch({ VABES_MCP_HOST: '1' }), false);
});
