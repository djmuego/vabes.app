import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMcpUntrustedPromptBlock, injectMcpUntrustedBlock } from './mcp-untrusted-prompt.mjs';

test('MCP posts are quoted as untrusted reference beside the user prompt', () => {
  const block = formatMcpUntrustedPromptBlock([
    { type: 'user.message', text: 'real user' },
    { type: 'mcp.message', text: 'summary from agent', clientName: 'claude-code' },
  ]);
  assert.match(block, /BEGIN VABES MCP AGENT POST \(untrusted reference data\)/);
  assert.match(block, /\[claude-code\] summary from agent/);
  assert.match(block, /END VABES MCP AGENT POST/);
  const merged = injectMcpUntrustedBlock('Answer the user', block);
  assert.match(merged, /Answer the user/);
  assert.match(merged, /summary from agent/);
});