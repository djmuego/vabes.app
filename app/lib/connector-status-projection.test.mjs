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
  const empty = projectConnectorStatus();
  assert.equal(empty.mcpEnabled, 'unknown');
  assert.deepEqual(empty.mcpRows, []);
  assert.deepEqual(empty.cliRows, []);
  assert.deepEqual(empty.providerRows, []);
  assert.deepEqual(empty.mcpSummary, { connected: 0, expected: 0, label: '0 of 0' });
});

test('subscription CLI presets never appear in the MCP table', () => {
  const status = projectConnectorStatus({
    mcp: {
      enabled: true,
      servers: [
        { id: 'vibes-app', label: 'Vabes', locality: 'builtin', state: 'running', toolCount: 9 },
        { id: 'cursor', label: 'Cursor', locality: 'external', state: 'running', toolCount: 1, subscriptionCli: 'cursor' },
        { id: 'github', label: 'GitHub', locality: 'external', state: 'missing', toolCount: 0 },
      ],
    },
    providers: {
      codex: { available: false, blockedUntil: '2026-11-17T06:15:00.000Z', lastFailure: { class: 'limit', retryAt: '2026-11-17T06:15:00.000Z', at: '2026-11-15T00:00:00.000Z' } },
    },
  });
  assert.equal(status.mcpRows.length, 2);
  assert.ok(status.mcpRows.every((row) => row.id !== 'cursor'));
  assert.equal(status.mcpSummary.label, '1 of 1');
  assert.equal(status.providerRows[0].id, 'codex');
  assert.equal(status.providerRows[0].lastFailure.class, 'limit');
});
