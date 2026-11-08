import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('createVabesMcpStack: disabled without flag or license', async (t) => {
  const prev = process.env.VABES_MCP_HOST;
  t.after(() => {
    if (prev === undefined) delete process.env.VABES_MCP_HOST;
    else process.env.VABES_MCP_HOST = prev;
  });
  const { createVabesMcpStack } = await import('./vabes-mcp-stack.mjs');
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-stack-'));
  fs.mkdirSync(path.join(owlDir, 'config'), { recursive: true });
  fs.writeFileSync(path.join(owlDir, 'config', 'mcp.local.json'), '[]');
  const prevHost = process.env.VABES_MCP_HOST;
  delete process.env.VABES_MCP_HOST;
  const noLic = createVabesMcpStack({ owlDir, licenseActive: () => false, mcpSettings: () => ({ enabled: true }) });
  assert.equal(noLic.list().enabled, false);
  const off = createVabesMcpStack({
    owlDir,
    licenseActive: () => true,
    mcpSettings: () => ({ enabled: false }),
  });
  assert.equal(off.list().enabled, false);
  const on = createVabesMcpStack({
    owlDir,
    licenseActive: () => true,
    mcpSettings: () => ({ enabled: true }),
    connect: async () => ({ listTools: async () => [{ name: 't' }], kill: () => {} }),
    log: () => {},
  });
  const listed = await on.refresh();
  assert.equal(listed.enabled, true);
});

test('createVabesMcpStack reads secret file', async () => {
  const { createVabesMcpStack } = await import('./vabes-mcp-stack.mjs');
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-sec-'));
  const secretsDir = path.join(owlDir, 'secrets');
  fs.mkdirSync(secretsDir, { recursive: true });
  fs.mkdirSync(path.join(owlDir, 'config'), { recursive: true });
  fs.writeFileSync(path.join(secretsDir, 'mcp-GITHUB_MCP_TOKEN.key'), 'ghp_abcdefghijklmnopqrstuvwxyz1234\n');
  const prev = process.env.VABES_MCP_HOST;
  delete process.env.VABES_MCP_HOST;
  const host = createVabesMcpStack({
    owlDir,
    licenseActive: () => true,
    mcpSettings: () => ({ enabled: true }),
    commandExists: () => true,
    connect: async ({ env }) => {
      assert.equal(env.GITHUB_MCP_TOKEN, 'ghp_abcdefghijklmnopqrstuvwxyz1234');
      return { listTools: async () => [{ name: 'list' }], kill: () => {} };
    },
  });
  fs.writeFileSync(
    path.join(owlDir, 'config', 'mcp.local.json'),
    JSON.stringify([
      {
        id: 'gh',
        label: 'GitHub',
        command: 'fake-mcp',
        args: [],
        locality: 'external',
        secretNames: ['GITHUB_MCP_TOKEN'],
      },
    ]),
  );
  await host.refresh();
  if (prev === undefined) delete process.env.VABES_MCP_HOST;
  else process.env.VABES_MCP_HOST = prev;
});
