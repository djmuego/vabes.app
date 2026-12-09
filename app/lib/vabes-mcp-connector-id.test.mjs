import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isMcpPlanningConnector,
  mcpConnectorReadyFor,
  resolveCliChannelForPlanningConnector,
  resolveMcpServerId,
} from './vabes-mcp-connector-id.mjs';

test('resolveMcpServerId maps planning connectors', () => {
  assert.equal(resolveMcpServerId('mcp-vibes-app'), 'vibes-app');
  assert.equal(resolveMcpServerId('github'), 'github');
  assert.equal(resolveMcpServerId('cursor'), 'cursor');
});

test('mcpConnectorReadyFor selects one server', () => {
  const snap = {
    enabled: true,
    servers: [
      { id: 'cursor', state: 'running', toolCount: 1 },
      { id: 'github', state: 'missing', toolCount: 0 },
    ],
  };
  assert.equal(mcpConnectorReadyFor(snap, 'cursor'), true);
  assert.equal(mcpConnectorReadyFor(snap, 'github'), false);
});

test('isMcpPlanningConnector', () => {
  assert.equal(isMcpPlanningConnector('github'), true);
  assert.equal(isMcpPlanningConnector('cursor'), false);
});

test('resolveCliChannelForPlanningConnector fallback', () => {
  assert.equal(resolveCliChannelForPlanningConnector('github'), 'claude');
  assert.equal(resolveCliChannelForPlanningConnector('cursor'), 'cursor');
});
