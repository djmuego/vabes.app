import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MCP_TOOL_CAP } from './mcp-config.mjs';
import {
  connectStdioMcpSession,
  createMcpHost,
  effectiveMcpLocality,
  formatMcpAddOwnerPrompt,
  formatMcpTestOwnerPrompt,
  withTimeout,
  VABES_MCP_BUILTIN_MARKER,
} from './mcp-host.mjs';

function tempConfig(servers) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-h-'));
  fs.writeFileSync(path.join(dir, 'mcp.local.json'), JSON.stringify(servers), 'utf8');
  return dir;
}

/** @param {{ name: string }[]} tools */
function fakeSession(tools, kill = () => {}) {
  return { pid: 42, listTools: async () => tools, kill };
}

test('@modelcontextprotocol/sdk 1.30.0 client entrypoints load', async () => {
  await import('@modelcontextprotocol/sdk/client/index.js');
  await import('@modelcontextprotocol/sdk/client/stdio.js');
  assert.equal(typeof connectStdioMcpSession, 'function');
});

test('vabes id with builtin marker uses node builtin server file', async () => {
  let captured;
  const host = createMcpHost({
    configDir: tempConfig([
      { id: 'vabes', label: 'Vabes MCP', command: 'node', args: [VABES_MCP_BUILTIN_MARKER], locality: 'builtin' },
    ]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    connect: async (opts) => {
      captured = opts;
      return fakeSession([{ name: 'vabes_connection_check' }]);
    },
    commandExists: () => true,
  });
  const listed = await host.refresh();
  assert.equal(listed.servers.find((s) => s.id === 'vabes')?.state, 'running');
  assert.equal(captured.command, process.execPath);
  assert.match(captured.args[0], /vabes-mcp-builtin-server\.mjs$/);
  assert.equal(captured.env.VABES_MCP_ALLOWED_PROJECTS, '*');
  host.stopAll();
});

test('effective locality: builtin marker on node/execPath or declared locality', () => {
  assert.equal(effectiveMcpLocality({ command: 'npx', args: ['x'] }), 'external');
  assert.equal(
    effectiveMcpLocality({ command: process.execPath, args: [VABES_MCP_BUILTIN_MARKER] }),
    'builtin',
  );
  assert.equal(
    effectiveMcpLocality({ command: 'node', args: [VABES_MCP_BUILTIN_MARKER], locality: 'builtin' }),
    'builtin',
  );
});

test('flag off → no connect calls', async () => {
  let calls = 0;
  const host = createMcpHost({
    configDir: tempConfig([
      { id: 'x', label: 'X', command: 'fake-cmd', args: [], locality: 'external' },
    ]),
    enabled: () => false,
    privacy: () => false,
    getSecret: () => undefined,
    connect: async () => {
      calls += 1;
      return fakeSession([{ name: 't1' }]);
    },
  });
  const listed = await host.refresh();
  assert.equal(calls, 0);
  assert.equal(listed.enabled, false);
  assert.match(JSON.stringify(listed), /"state":"off"/);
});

test('enabled + fake connect → running', async () => {
  const host = createMcpHost({
    configDir: tempConfig([
      { id: 'x', label: 'X', command: 'fake-cmd', args: [], locality: 'external' },
    ]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    connect: async () => fakeSession([{ name: 'list_dir' }]),
    commandExists: () => true,
  });
  const listed = await host.refresh();
  assert.equal(listed.servers[0]?.state, 'running');
  assert.equal(listed.servers[0]?.toolCount, 1);
});

test('refresh reconnects a stale running MCP session', async () => {
  let connections = 0;
  let kills = 0;
  let firstChecks = 0;
  const host = createMcpHost({
    configDir: tempConfig([
      { id: 'x', label: 'X', command: 'fake-cmd', args: [], locality: 'external' },
    ]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    commandExists: () => true,
    connect: async () => {
      connections += 1;
      if (connections === 1) return {
        listTools: async () => {
          firstChecks += 1;
          if (firstChecks > 1) throw new Error('transport closed');
          return [{ name: 'status' }];
        },
        kill: () => { kills += 1; },
      };
      return fakeSession([{ name: 'status' }, { name: 'knowledge' }]);
    },
  });
  assert.equal((await host.refresh()).servers[0]?.toolCount, 1);
  const recovered = await host.refresh();
  assert.equal(connections, 2);
  assert.equal(kills, 1);
  assert.equal(recovered.servers[0]?.state, 'running');
  assert.equal(recovered.servers[0]?.toolCount, 2);
  host.stopAll();
});

test('refresh reconnects when a listed built-in tool stops answering', async () => {
  let connections = 0;
  const host = createMcpHost({
    configDir: tempConfig([
      { id: 'vibes-app', label: 'MCP Vabes', command: 'node', args: [VABES_MCP_BUILTIN_MARKER], locality: 'builtin' },
    ]),
    enabled: () => true,
    privacy: () => true,
    getSecret: () => undefined,
    connect: async () => {
      connections += 1;
      const first = connections === 1;
      let checks = 0;
      return {
        listTools: async () => [{ name: 'vabes_connection_check' }],
        checkConnection: async () => {
          checks += 1;
          if (first && checks > 1) throw new Error('tool call timed out');
        },
        kill: () => undefined,
      };
    },
    commandExists: () => true,
  });
  assert.equal((await host.refresh()).servers[0]?.state, 'running');
  assert.equal((await host.refresh()).servers[0]?.state, 'running');
  assert.equal(connections, 2);
  host.stopAll();
});

test('builtin Vabes stdio server completes a real MCP handshake', { skip: 'deferred to AUD-03 (mcp-host.mjs module work)' }, async () => {
  const host = createMcpHost({
    configDir: tempConfig([
      { id: 'vibes-app', label: 'MCP Vabes', command: 'node', args: [VABES_MCP_BUILTIN_MARKER], locality: 'builtin' },
    ]),
    enabled: () => true,
    privacy: () => true,
    getSecret: () => undefined,
  });
  try {
    const listed = await host.refresh();
    assert.equal(listed.servers[0]?.state, 'running');
    assert.ok((listed.servers[0]?.toolCount ?? 0) >= 4);
  } finally {
    host.stopAll();
  }
});

test('privacy ON blocks external spawn', async () => {
  let extCalls = 0;
  const sample = [
    { id: 'fs', label: 'Fs', command: process.execPath, args: [VABES_MCP_BUILTIN_MARKER], locality: 'builtin' },
    { id: 'ext', label: 'Ext', command: 'ext-cmd', args: [], locality: 'external' },
  ];
  const host = createMcpHost({
    configDir: tempConfig(sample),
    enabled: () => true,
    privacy: () => true,
    getSecret: () => undefined,
    connect: async ({ command }) => {
      if (command !== process.execPath) {
        extCalls += 1;
        throw new Error('no external');
      }
      return fakeSession([{ name: 'list_dir' }]);
    },
    commandExists: () => true,
  });
  const listed = await host.refresh();
  assert.equal(extCalls, 0);
  assert.equal(listed.servers.find((s) => s.id === 'ext')?.state, 'off');
  assert.equal(listed.servers.find((s) => s.id === 'fs')?.state, 'error');
});

test('owner prompt helpers list secret names not values', () => {
  const add = formatMcpAddOwnerPrompt({
    id: 'gh',
    label: 'GitHub',
    command: 'github-mcp-server',
    args: ['stdio'],
    secretNames: ['GITHUB_MCP_TOKEN'],
  });
  assert.match(add, /GITHUB_MCP_TOKEN/);
  assert.doesNotMatch(add, /ghp_/);
  const test = formatMcpTestOwnerPrompt({
    id: 'gh',
    label: 'GitHub',
    command: 'github-mcp-server',
    args: [],
    secretNames: [],
  });
  assert.match(test, /MCP vibes\.app/);
});

test('withTimeout rejects slow ops', async () => {
  await assert.rejects(
    withTimeout(new Promise(() => {}), 5, 'slow'),
    /slow/,
  );
});

test('mcp.add allowed with owner card', async () => {
  const dir = tempConfig([]);
  const host = createMcpHost({
    configDir: dir,
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    askOwner: async () => 'allow',
    connect: async () => fakeSession([{ name: 't1' }]),
    commandExists: () => true,
  });
  const out = await host.add({
    id: 'demo',
    label: 'Demo',
    command: 'demo-cmd',
    locality: 'external',
  });
  assert.equal(out.servers?.length, 1);
  assert.equal(out.servers[0]?.id, 'demo');
});

test('mcp.add refused without owner gate', async () => {
  const host = createMcpHost({
    configDir: tempConfig([]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    connect: async () => fakeSession([]),
  });
  const out = await host.add({
    id: 'new',
    label: 'New',
    command: 'cmd',
    locality: 'external',
  });
  assert.equal(out.error, 'refused');
});

test('subscription-cli connector running without stdio spawn', async () => {
  const { mcpCursorPreset } = await import('./mcp-cursor-preset.mjs');
  const row = mcpCursorPreset();
  const host = createMcpHost({
    configDir: tempConfig([row]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    probeSubscriptionCli: () => ({ ok: true }),
    connect: async () => {
      throw new Error('stdio should not run for subscription-cli');
    },
    commandExists: () => true,
  });
  const listed = await host.refresh();
  assert.equal(listed.servers[0]?.state, 'running');
  assert.equal(listed.servers[0]?.toolCount, 1);
});

test('missing binary → state missing without spawn', async () => {
  const host = createMcpHost({
    configDir: tempConfig([{ id: 'x', label: 'X', command: 'ghost', args: [], locality: 'external' }]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    connect: async () => fakeSession([]),
    commandExists: () => false,
  });
  const listed = await host.refresh();
  assert.equal(listed.servers[0]?.state, 'missing');
});

test('tool cap exceeded resets row', async () => {
  const tools = Array.from({ length: MCP_TOOL_CAP + 1 }, (_, i) => ({ name: `t${i}` }));
  const host = createMcpHost({
    configDir: tempConfig([{ id: 'x', label: 'X', command: 'ok', args: [], locality: 'external' }]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    connect: async () => fakeSession(tools),
    commandExists: () => true,
  });
  const listed = await host.refresh();
  assert.equal(listed.servers[0]?.state, 'error');
});

test('mcp.remove after owner allow', async () => {
  const dir = tempConfig([{ id: 'old', label: 'Old', command: 'c', args: [], locality: 'external' }]);
  const host = createMcpHost({
    configDir: dir,
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    askOwner: async () => 'allow',
    connect: async () => fakeSession([]),
    commandExists: () => true,
  });
  const listed = await host.remove('old');
  assert.equal(listed.servers.length, 0);
});

test('revoke keeps server off', async () => {
  const host = createMcpHost({
    configDir: tempConfig([{ id: 'x', label: 'X', command: 'c', args: [], locality: 'external' }]),
    enabled: () => true,
    privacy: () => false,
    getSecret: () => undefined,
    connect: async () => fakeSession([{ name: 'a' }]),
    commandExists: () => true,
  });
  await host.refresh();
  const listed = await host.revoke('x');
  assert.equal(listed.servers[0]?.state, 'off');
  assert.equal(listed.servers[0]?.toolCount, 0);
});
