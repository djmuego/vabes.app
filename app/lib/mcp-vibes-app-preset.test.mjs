import test from 'node:test';
import assert from 'node:assert/strict';
import { CANONICAL_BUILTIN_MCP_ID, mcpVibesAppBuiltinPreset } from './mcp-vibes-app-preset.mjs';

test('new builtin preset records use canonical id vabes', () => {
  assert.equal(CANONICAL_BUILTIN_MCP_ID, 'vabes');
  assert.equal(mcpVibesAppBuiltinPreset().id, 'vabes');
  assert.equal(mcpVibesAppBuiltinPreset({ id: 'vibes-app' }).id, 'vibes-app');
});