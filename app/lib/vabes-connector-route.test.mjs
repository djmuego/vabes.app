import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveVabesConnectorRoute, VABES_CONNECTOR_ROUTE } from './vabes-connector-route.mjs';

test('CLI remains the answer route when MCP tools are ready', () => {
  const r = resolveVabesConnectorRoute({
    licenseActive: true,
    reasoning: { mode: 'mcp-connector' },
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: {
      enabled: true,
      servers: [{ id: 'x', state: 'running', toolCount: 2 }],
    },
  });
  assert.equal(r.route, VABES_CONNECTOR_ROUTE.CLI);
  assert.equal(r.mcpReady, true);
});

test('CLI fallback when MCP not ready (mcp-connector mode)', () => {
  const r = resolveVabesConnectorRoute({
    licenseActive: true,
    reasoning: { mode: 'mcp-connector' },
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: { enabled: true, servers: [{ id: 'x', state: 'off', toolCount: 0 }] },
  });
  assert.equal(r.route, VABES_CONNECTOR_ROUTE.CLI);
});

test('auto mode: CLI first even when MCP primary and ready', () => {
  const r = resolveVabesConnectorRoute({
    licenseActive: true,
    reasoning: { mode: 'auto' },
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: {
      enabled: true,
      servers: [{ id: 'x', state: 'running', toolCount: 2 }],
    },
  });
  assert.equal(r.route, VABES_CONNECTOR_ROUTE.CLI);
  assert.equal(r.mcpBoost, true);
  assert.equal(r.primary, false);
});

test('mcp-connector mode: CLI answers when tools are ready', () => {
  const r = resolveVabesConnectorRoute({
    licenseActive: true,
    reasoning: { mode: 'mcp-connector' },
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: {
      enabled: true,
      servers: [{ id: 'x', state: 'running', toolCount: 2 }],
    },
  });
  assert.equal(r.route, VABES_CONNECTOR_ROUTE.CLI);
});
