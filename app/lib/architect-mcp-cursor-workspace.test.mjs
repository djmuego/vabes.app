import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildCursorMcpArgv, prepareArchitectCursorMcp } from './architect-mcp-cursor-workspace.mjs';

test('prepareArchitectCursorMcp writes vabes-only workspace config and empty isolated home', () => {
  const prepared = prepareArchitectCursorMcp({
    mcpEnv: { VABES_MCP_ALLOWED_PROJECTS: 'vabes', VABES_MCP_TOOLSET: 'read-only' },
  });
  try {
    const wsConfig = path.join(prepared.workspaceRoot, '.cursor', 'mcp.json');
    const payload = JSON.parse(fs.readFileSync(wsConfig, 'utf8'));
    assert.deepEqual(Object.keys(payload.mcpServers), ['vabes']);
    assert.equal(payload.mcpServers.vabes.env.VABES_MCP_TOOLSET, 'read-only');
    assert.equal(fs.existsSync(path.join(prepared.isolatedHome, '.cursor', 'mcp.json')), false);
    assert.deepEqual(buildCursorMcpArgv(prepared).slice(0, 4), ['--workspace', prepared.workspaceRoot, '--add-dir', prepared.addDir]);
  } finally {
    prepared.cleanup();
  }
});