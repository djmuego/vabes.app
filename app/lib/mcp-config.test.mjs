import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MCP_ENV_ALLOWLIST,
  MCP_SERVER_CAP,
  buildMcpChildEnv,
  loadMcpConfig,
  saveMcpConfig,
} from './mcp-config.mjs';

test('loadMcpConfig: missing dir → empty', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-'));
  assert.deepEqual(loadMcpConfig(dir), { ok: true, servers: [] });
});

test('loadMcpConfig: cap refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-cap-'));
  const nine = Array.from({ length: MCP_SERVER_CAP + 1 }, (_, i) => ({
    id: `s${i}`,
    label: `S${i}`,
    command: 'c',
    args: [],
    locality: 'external',
  }));
  fs.writeFileSync(path.join(dir, 'mcp.local.json'), JSON.stringify(nine));
  assert.equal(loadMcpConfig(dir).ok, false);
});

test('buildMcpChildEnv allowlist', () => {
  const env = buildMcpChildEnv(['GITHUB_MCP_TOKEN'], () => 'tok', {
    PATH: '/bin',
    SECRET_LEAK: 'x',
    USERPROFILE: 'C:\\u',
  });
  assert.equal(env.PATH, '/bin');
  assert.equal(env.GITHUB_MCP_TOKEN, 'tok');
  assert.equal(env.SECRET_LEAK, undefined);
  for (const key of Object.keys(env)) {
    assert.ok(MCP_ENV_ALLOWLIST.includes(key) || key === 'GITHUB_MCP_TOKEN');
  }
});

test('saveMcpConfig roundtrip', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-save-'));
  const servers = [{ id: 'a', label: 'A', command: 'node', args: [], locality: 'external' }];
  const saved = saveMcpConfig(dir, servers);
  assert.equal(saved.ok, true);
  assert.deepEqual(loadMcpConfig(dir).servers[0]?.id, 'a');
  const replacement = [{ id: 'b', label: 'B', command: 'node', args: [], locality: 'external' }];
  assert.equal(saveMcpConfig(dir, replacement).ok, true);
  assert.deepEqual(loadMcpConfig(dir).servers[0]?.id, 'b');
  assert.deepEqual(fs.readdirSync(dir), ['mcp.local.json']);
  assert.equal(saveMcpConfig(dir, [{ ...replacement[0], command: '' }]).ok, false);
  assert.deepEqual(loadMcpConfig(dir).servers[0]?.id, 'b');
});

test('loadMcpConfig: duplicate id refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-dup-'));
  fs.writeFileSync(
    path.join(dir, 'mcp.local.json'),
    JSON.stringify([
      { id: 'x', label: 'X', command: 'a', args: [], locality: 'external' },
      { id: 'x', label: 'Y', command: 'b', args: [], locality: 'external' },
    ]),
  );
  assert.equal(loadMcpConfig(dir).ok, false);
});

test('loadMcpConfig: invalid JSON', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-bad-'));
  fs.writeFileSync(path.join(dir, 'mcp.local.json'), '{not json');
  assert.equal(loadMcpConfig(dir).ok, false);
});
