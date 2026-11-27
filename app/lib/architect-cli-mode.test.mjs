import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  VABES_MCP_READ_TOOL_NAMES,
  VABES_MCP_SERVER_RULE,
  VABES_MCP_TOOL_PREFIX,
  buildArchitectChannelArgs,
  normalizeArchitectMode,
  rejectsShellWithPromptArgv,
} from './architect-cli-mode.mjs';
import { ensureArchitectMcpConfig } from './architect-mcp-config.mjs';

test('unknown mode defaults to advice args', () => {
  assert.equal(normalizeArchitectMode('bogus'), 'advice');
  const advice = buildArchitectChannelArgs({ channel: 'cursor', mode: 'nope' });
  const work = buildArchitectChannelArgs({ channel: 'cursor', mode: 'work' });
  assert.ok(advice.includes('--mode'));
  assert.ok(advice.includes('ask'));
  assert.ok(work.includes('--auto-review'));
});

test('model flag is a separate argv pair', () => {
  const codex = buildArchitectChannelArgs({ channel: 'codex', mode: 'advice', architectModel: 'gpt-6-astra' });
  const idx = codex.indexOf('-m');
  assert.ok(idx >= 0);
  assert.equal(codex[idx + 1], 'gpt-6-astra');
  const joined = codex.join(' ');
  assert.doesNotMatch(joined, /gpt-6-astra.*gpt-6-astra/);
  const claude = buildArchitectChannelArgs({ channel: 'claude', mode: 'advice', architectModel: 'opus' });
  assert.ok(claude.includes('--model'));
  assert.ok(claude.includes('opus'));
  const cursor = buildArchitectChannelArgs({ channel: 'cursor', mode: 'advice', architectModel: 'auto' });
  assert.equal(cursor[cursor.indexOf('--model') + 1], 'auto');
});

test('built arguments per provider and mode', () => {
  const claudeAdvice = buildArchitectChannelArgs({ channel: 'claude', mode: 'advice', mcpConfigPath: 'C:\\cfg.json' });
  assert.ok(claudeAdvice.includes('--restricted'));
  assert.ok(claudeAdvice.includes('--allowedTools'));
  const claudeWork = buildArchitectChannelArgs({ channel: 'claude', mode: 'work', mcpConfigPath: 'C:\\cfg.json' });
  assert.ok(claudeWork.includes('--permission-mode'));
  const codexAdvice = buildArchitectChannelArgs({ channel: 'codex', mode: 'advice' });
  assert.deepEqual(codexAdvice, ['exec', '--ignore-user-config', '--skip-git-repo-check', '--sandbox', 'read-only']);
  const codexWork = buildArchitectChannelArgs({ channel: 'codex', mode: 'work' });
  assert.ok(codexWork.includes('--approve-for-me'));
  const cursorAdvice = buildArchitectChannelArgs({ channel: 'cursor', mode: 'advice' });
  assert.ok(cursorAdvice.includes('--mode'));
  assert.ok(cursorAdvice.includes('ask'));
});

test('Claude MCP allowlist uses mcp__vabes__ tool prefix (hotfix 2026-11-18)', () => {
  const mcpPath = 'C:\\cfg\\architect-mcp.json';
  const advice = buildArchitectChannelArgs({ channel: 'claude', mode: 'advice', mcpConfigPath: mcpPath });
  const work = buildArchitectChannelArgs({ channel: 'claude', mode: 'work', mcpConfigPath: mcpPath });
  const adviceIdx = advice.indexOf('--allowedTools');
  assert.ok(adviceIdx >= 0);
  const adviceRule = advice[adviceIdx + 1];
  const adviceTools = adviceRule.split(',');
  assert.equal(adviceTools.length, VABES_MCP_READ_TOOL_NAMES.length);
  for (const name of adviceTools) {
    assert.ok(name.startsWith(VABES_MCP_TOOL_PREFIX), `bare or wrong prefix: ${name}`);
    assert.ok(!VABES_MCP_READ_TOOL_NAMES.includes(name), `bare tool name slipped through: ${name}`);
  }
  const workIdx = work.indexOf('--allowedTools');
  assert.ok(workIdx >= 0);
  assert.equal(work[workIdx + 1], VABES_MCP_SERVER_RULE);
  assert.ok(VABES_MCP_SERVER_RULE.startsWith('mcp__vabes'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-key-'));
  try {
    ensureArchitectMcpConfig(tmp, { nodePath: process.execPath });
    const cfg = JSON.parse(fs.readFileSync(path.join(tmp, 'config', 'architect-mcp.json'), 'utf8'));
    const serverKey = Object.keys(cfg.mcpServers || {})[0];
    assert.equal(serverKey, 'vabes');
    assert.equal(VABES_MCP_SERVER_RULE, `mcp__${serverKey}`);
    assert.equal(VABES_MCP_TOOL_PREFIX, `mcp__${serverKey}__`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('shell true with prompt argv is rejected', () => {
  assert.equal(rejectsShellWithPromptArgv({ shell: true, argv: ['-p', 'hello'] }), true);
  assert.equal(rejectsShellWithPromptArgv({ shell: false, argv: ['-p', 'hello'] }), false);
  assert.equal(rejectsShellWithPromptArgv({ shell: true, argv: ['--version'] }), false);
});