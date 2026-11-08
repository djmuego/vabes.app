import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enrichCodexMcpEnv,
  isCodexMcpCommand,
  mcpCodexPreset,
  codexMcpOnPath,
  CODEX_MCP_SECRET,
} from './mcp-codex-preset.mjs';
import { VABES_MCP_SUBSCRIPTION_CLI_MARKER } from './mcp-subscription-cli-preset.mjs';

test('isCodexMcpCommand', () => {
  assert.equal(isCodexMcpCommand('codex'), true);
  assert.equal(isCodexMcpCommand('agent'), false);
});

test('mcpCodexPreset subscription-cli marker', () => {
  const row = mcpCodexPreset();
  assert.equal(row.id, 'codex');
  assert.deepEqual(row.args, [VABES_MCP_SUBSCRIPTION_CLI_MARKER, 'codex']);
  assert.deepEqual(row.secretNames, [CODEX_MCP_SECRET]);
});

test('enrichCodexMcpEnv maps OPENAI_API_KEY', () => {
  const out = enrichCodexMcpEnv('codex', { [CODEX_MCP_SECRET]: 'sk-x' });
  assert.equal(out.OPENAI_API_KEY, 'sk-x');
});

test('codexMcpOnPath injectable', () => {
  assert.equal(codexMcpOnPath({ which: () => 'codex', exists: () => true }), true);
});
