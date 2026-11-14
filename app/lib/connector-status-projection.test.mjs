import test from 'node:test';
import assert from 'node:assert/strict';
import { projectConnectorStatus } from './connector-status-projection.mjs';

test('seven discovered tools remain a source/runtime mismatch, with board read unknown', () => {
  const status = projectConnectorStatus({ mcp: { enabled: true, servers: [{ id: 'vibes-app', label: 'Vabes MCP', locality: 'builtin', state: 'running', toolCount: 7 }] } });
  assert.equal(status.mcpRows[0].discovery, 'yes');
  assert.deepEqual(status.mcpRows[0].mismatch, { sourceExpected: 9, runtimeDiscovered: 7 });
  assert.equal(status.mcpRows[0].boardRead, 'unknown');
  assert.equal(status.mcpRows[0].lastBoardReadAt, null);
});

test('only a dated successful board-status invocation records a last read', () => {
  const mcp = { enabled: true, servers: [{ id: 'vibes-app', state: 'running', toolCount: 9 }] };
  const date = '2026-11-10T06:00:00Z';
  assert.equal(projectConnectorStatus({ mcp, readEvidence: { 'vibes-app': { tool: 'vabes_connection_check', ok: true, at: date } } }).mcpRows[0].boardRead, 'unknown');
  const row = projectConnectorStatus({ mcp, readEvidence: { 'vibes-app': { tool: 'vabes_board_status', ok: true, at: date } } }).mcpRows[0];
  assert.equal(row.boardRead, 'success');
  assert.equal(row.lastBoardReadAt, '2026-11-10T06:00:00.000Z');
  assert.equal(row.mismatch, null);
});

test('CLI install, auth and quota stay separate from MCP discovery and failure', () => {
  const status = projectConnectorStatus({
    mcp: { enabled: true, servers: [{ id: 'other', state: 'error', toolCount: 0 }] },
    cliRoutes: [{ id: 'claude', installed: true, authenticated: false }, { id: 'codex', installed: true, authenticated: true, quotaAvailable: false }],
  });
  assert.equal(status.mcpRows[0].discovery, 'no');
  assert.equal(status.mcpRows[0].boardRead, 'unknown');
  assert.deepEqual(status.cliRows[0], { id: 'claude', installed: 'yes', authenticated: 'no', quotaAvailable: 'unknown' });
  assert.deepEqual(status.cliRows[1], { id: 'codex', installed: 'yes', authenticated: 'yes', quotaAvailable: 'no' });
});

test('disabled MCP and missing telemetry never produce a green connection', () => {
  const status = projectConnectorStatus({ mcp: { enabled: false, servers: [{ id: 'vibes-app', state: 'running', toolCount: 9 }] } });
  assert.equal(status.mcpEnabled, 'no');
  assert.equal(status.mcpRows[0].state, 'off');
  assert.equal(status.mcpRows[0].discovery, 'unknown');
  assert.equal(status.mcpRows[0].discoveredTools, null);
  assert.deepEqual(projectConnectorStatus(), { mcpEnabled: 'unknown', mcpRows: [], cliRows: [] });
});
