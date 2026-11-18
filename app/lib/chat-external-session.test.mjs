import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildExternalOpen, createChatExternalOpenRegistry } from './chat-external-session.mjs';
import { createClaudeChatSessionBridge } from './claude-chat-session.mjs';

const CHAT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SESSION = '11111111-1111-4111-8111-111111111111';

test('buildExternalOpen builds advice PowerShell line without forbidden flags', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-ext-open-'));
  const exe = path.join(dir, 'claude.exe');
  const mcp = path.join(dir, 'architect-mcp.json');
  fs.writeFileSync(exe, '');
  fs.writeFileSync(mcp, '{}');
  const folder = path.join(dir, 'work');
  fs.mkdirSync(folder);
  const { command } = buildExternalOpen({
    exe,
    sessionId: '11111111-1111-4111-8111-111111111111',
    folder,
    mode: 'advice',
    mcpConfigPath: mcp,
    allowedProjects: ['demo', 'vabes'],
  });
  assert.match(command, /VABES_MCP_ALLOWED_PROJECTS='demo,vabes'/);
  assert.match(command, /--permission-mode.*plan/);
  assert.match(command, /--resume.*11111111-1111-4111-8111-111111111111/);
  assert.doesNotMatch(command, /--permission-prompts|--restricted|--yolo|--force/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('buildExternalOpen rejects bad session id and paths with spaces', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-ext-open-'));
  const exe = path.join(dir, 'cl aude.exe');
  const mcp = path.join(dir, 'mc p.json');
  fs.writeFileSync(exe, '');
  fs.writeFileSync(mcp, '{}');
  const folder = path.join(dir, 'work space');
  fs.mkdirSync(folder);
  assert.throws(() => buildExternalOpen({
    exe,
    sessionId: 'not-uuid',
    folder,
    mcpConfigPath: mcp,
  }));
  const { command } = buildExternalOpen({
    exe,
    sessionId: '22222222-2222-4222-8222-222222222222',
    folder,
    mode: 'work',
    mcpConfigPath: mcp,
  });
  assert.match(command, /cl aude\.exe/);
  assert.doesNotMatch(command, /--permission-mode/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('external open registry tracks terminal sessions per chat identity', () => {
  const registry = createChatExternalOpenRegistry();
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT };
  assert.equal(registry.isOpen(identity), false);
  registry.register(identity, 'sess-1');
  assert.equal(registry.isOpen(identity), true);
  assert.equal(registry.terminalFor(identity), 'sess-1');
  registry.releaseTerminal('sess-1');
  assert.equal(registry.isOpen(identity), false);
});

test('registry blocks and releases Claude turns both ways', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-ext-bridge-'));
  const registry = createChatExternalOpenRegistry();
  const bridge = createClaudeChatSessionBridge(dir, fs, { externalOpen: registry });
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT };
  try {
    await bridge.run(identity, {}, async () => ({ ok: true, sessionId: SESSION, reply: 'x' }));
    registry.register(identity, 'term-a');
    const blocked = await bridge.run(identity, {}, async () => { throw new Error('must-not-call'); });
    assert.equal(blocked.ok, false);
    assert.match(blocked.message, /Claude Code/);
    registry.releaseTerminal('term-a');
    const ok = await bridge.run(identity, {}, async (input) => {
      assert.equal(input.claudeSessionId, SESSION);
      return { ok: true, sessionId: SESSION, reply: 'y' };
    });
    assert.equal(ok.ok, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});