import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enrichCursorMcpEnv,
  isCursorMcpCommand,
  mcpCursorPreset,
  cursorMcpOnPath,
  CURSOR_MCP_SECRET,
} from './mcp-cursor-preset.mjs';
import { VABES_MCP_SUBSCRIPTION_CLI_MARKER } from './mcp-subscription-cli-preset.mjs';

test('isCursorMcpCommand', () => {
  assert.equal(isCursorMcpCommand('agent'), true);
  assert.equal(isCursorMcpCommand('cursor-agent'), true);
  assert.equal(isCursorMcpCommand('codex'), false);
});

test('mcpCursorPreset subscription-cli marker', () => {
  const row = mcpCursorPreset();
  assert.equal(row.id, 'cursor');
  assert.deepEqual(row.args, [VABES_MCP_SUBSCRIPTION_CLI_MARKER, 'cursor']);
  assert.deepEqual(row.secretNames, [CURSOR_MCP_SECRET]);
});

test('enrichCursorMcpEnv maps CURSOR_API_KEY', () => {
  const out = enrichCursorMcpEnv('agent', { [CURSOR_MCP_SECRET]: 'key' });
  assert.equal(out.CURSOR_API_KEY, 'key');
});

test('cursorMcpOnPath injectable', () => {
  assert.equal(cursorMcpOnPath({ which: () => 'C:\\agent.exe', exists: () => true }), true);
});
