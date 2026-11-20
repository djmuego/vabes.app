import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadMcpConfig } from './mcp-config.mjs';
import { projectConnectorStatus } from './connector-status-projection.mjs';

test('fixture status keeps MCP and providers separate with truthful MCP count', () => {
  const status = projectConnectorStatus({
    mcp: {
      enabled: true,
      servers: [
        { id: 'vabes', label: 'Vabes MCP', locality: 'builtin', state: 'running', toolCount: 9 },
        { id: 'cursor', label: 'Cursor', locality: 'external', state: 'running', toolCount: 1, subscriptionCli: 'cursor' },
        { id: 'github', label: 'GitHub', locality: 'external', state: 'missing', toolCount: 0 },
      ],
    },
    providers: {
      codex: {
        available: false,
        blockedUntil: '2026-11-17T06:15:00.000Z',
        lastFailure: { class: 'limit', retryAt: '2026-11-17T06:15:00.000Z', at: '2026-11-15T00:00:00.000Z' },
      },
    },
  });
  assert.equal(status.mcpRows.length, 2);
  assert.ok(status.mcpRows.every((row) => row.id !== 'cursor'));
  assert.equal(status.mcpSummary.label, '1 of 1');
  assert.equal(status.providerRows[0].id, 'codex');
});

test('legacy mcp.local.json with subscription-cli rows still loads', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-legacy-'));
  const file = path.join(dir, 'mcp.local.json');
  fs.writeFileSync(file, JSON.stringify([
    { id: 'vibes-app', label: 'Vabes', command: 'node', args: ['vabes-mcp-builtin-entry'], locality: 'builtin' },
    { id: 'cursor', label: 'Cursor', command: 'cursor', args: ['vabes-mcp-subscription-cli', 'cursor'], locality: 'external' },
    { id: 'codex', label: 'Codex', command: 'codex', args: ['vabes-mcp-subscription-cli', 'codex'], locality: 'external' },
  ], null, 2));
  const loaded = loadMcpConfig(dir);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.servers.length, 3);
  const vibes = loaded.servers.find((s) => s.id === 'vibes-app');
  assert.ok(vibes);
  fs.rmSync(dir, { recursive: true, force: true });
});