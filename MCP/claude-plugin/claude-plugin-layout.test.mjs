import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = import.meta.dirname;

test('claude-plugin manifest, mcp, hooks, command, entry', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8'));
  assert.equal(manifest.name, 'vabes');
  assert.equal(manifest.mcpServers, './.mcp.json');
  assert.equal(manifest.hooks, './hooks/hooks.json');
  const mcp = JSON.parse(fs.readFileSync(path.join(root, '.mcp.json'), 'utf8'));
  assert.equal(mcp.mcpServers.vabes.args[0], './servers/vabes-mcp-entry.mjs');
  const hooks = JSON.parse(fs.readFileSync(path.join(root, 'hooks', 'hooks.json'), 'utf8'));
  assert.ok(hooks.hooks.UserPromptSubmit?.length);
  assert.ok(hooks.hooks.Stop?.length);
  assert.match(hooks.hooks.UserPromptSubmit[0].hooks[0].command, /vabes-hook\.mjs/);
  const cmd = fs.readFileSync(path.join(root, 'commands', 'vabes.md'), 'utf8');
  assert.match(cmd, /vabes_conversations_list/);
  assert.match(cmd, /vabes_chat_post/);
  assert.ok(fs.existsSync(path.join(root, 'servers', 'vabes-mcp-entry.mjs')));
});