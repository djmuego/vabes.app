import test from 'node:test';
import assert from 'node:assert/strict';
import { enrichMcpConnectorEnv } from './mcp-connector-env.mjs';

test('enrichMcpConnectorEnv chains github + cursor + codex', () => {
  const out = enrichMcpConnectorEnv('github-mcp-server', { GITHUB_MCP_TOKEN: 'gh', CURSOR_API_KEY: 'c', OPENAI_API_KEY: 'o' });
  assert.equal(out.GITHUB_PERSONAL_ACCESS_TOKEN, 'gh');
  const agent = enrichMcpConnectorEnv('agent', { CURSOR_API_KEY: 'c' });
  assert.equal(agent.CURSOR_API_KEY, 'c');
  const codex = enrichMcpConnectorEnv('codex', { OPENAI_API_KEY: 'sk' });
  assert.equal(codex.OPENAI_API_KEY, 'sk');
});
