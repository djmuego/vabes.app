import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveVabesConnectorRoute, VABES_CONNECTOR_ROUTE } from './vabes-connector-route.mjs';

test('MCP primary when host ready', () => {
  const r = resolveVabesConnectorRoute({
    licenseActive: true,
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: {
      enabled: true,
      servers: [{ id: 'x', state: 'running', toolCount: 2 }],
    },
  });
  assert.equal(r.route, VABES_CONNECTOR_ROUTE.MCP);
  assert.equal(r.mcpReady, true);
});

test('CLI fallback when MCP not ready', () => {
  const r = resolveVabesConnectorRoute({
    licenseActive: true,
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: { enabled: true, servers: [{ id: 'x', state: 'off', toolCount: 0 }] },
  });
  assert.equal(r.route, VABES_CONNECTOR_ROUTE.CLI);
});
