import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enrichGithubMcpEnv,
  githubMcpWriteNamedTools,
  isGithubMcpCommand,
  mcpGithubPreset,
  mcpCommandOnPath,
} from './mcp-github-preset.mjs';

test('isGithubMcpCommand recognizes official binary', () => {
  assert.equal(isGithubMcpCommand('github-mcp-server'), true);
  assert.equal(isGithubMcpCommand('C:\\tools\\github-mcp-server.exe'), true);
  assert.equal(isGithubMcpCommand('node'), false);
});

test('mcpGithubPreset is read-only external', () => {
  const row = mcpGithubPreset();
  assert.equal(row.id, 'github');
  assert.equal(row.locality, 'external');
  assert.ok(row.args.includes('--read-only'));
  assert.deepEqual(row.secretNames, ['GITHUB_MCP_TOKEN']);
});

test('enrichGithubMcpEnv maps token for binary', () => {
  const out = enrichGithubMcpEnv('github-mcp-server', { GITHUB_MCP_TOKEN: 'ghp_test' });
  assert.equal(out.GITHUB_PERSONAL_ACCESS_TOKEN, 'ghp_test');
  const plain = enrichGithubMcpEnv('node', { GITHUB_MCP_TOKEN: 'x' });
  assert.equal(plain.GITHUB_PERSONAL_ACCESS_TOKEN, undefined);
});

test('githubMcpWriteNamedTools filters write-ish names', () => {
  const bad = githubMcpWriteNamedTools(['list_repos', 'create_issue', 'get_pull_request']);
  assert.deepEqual(bad, ['create_issue']);
});

test('enrichGithubMcpEnv keeps existing GITHUB_PERSONAL_ACCESS_TOKEN', () => {
  const out = enrichGithubMcpEnv('github-mcp-server', {
    GITHUB_MCP_TOKEN: 'a',
    GITHUB_PERSONAL_ACCESS_TOKEN: 'keep',
  });
  assert.equal(out.GITHUB_PERSONAL_ACCESS_TOKEN, 'keep');
});

test('mcpCommandOnPath uses injectable exists', () => {
  assert.equal(
    mcpCommandOnPath('C:\\fake\\github-mcp-server.exe', {
      exists: (p) => p.endsWith('github-mcp-server.exe'),
    }),
    true,
  );
  assert.equal(mcpCommandOnPath('missing-bin', { which: () => undefined, exists: () => false }), false);
});
