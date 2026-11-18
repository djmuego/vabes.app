import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { listMcpWorkspaceFiles, readMcpWorkspaceText } from './project-workspace-file-guard.mjs';

test('MCP workspace reading is project-bound, path-guarded and output-bounded', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-mcp-workspace-'));
  const root = path.join(fixture, 'repo');
  const env = { VABES_MCP_KNOWLEDGE_ROOT: root, VABES_MCP_ALLOWED_PROJECTS: 'demo,other', VABES_MCP_WORKSPACE_PROJECT: 'demo' };
  await fs.mkdir(path.join(root, 'src'), { recursive: true });
  await fs.mkdir(path.join(root, '.cursor'));
  await fs.writeFile(path.join(root, 'README.md'), 'visible workspace text');
  await fs.writeFile(path.join(root, 'secret.txt'), 'not visible');
  await fs.writeFile(path.join(root, '.env'), 'not visible');
  await fs.writeFile(path.join(root, '.cursor', 'config.json'), 'not visible');
  await fs.writeFile(path.join(root, 'src', 'code.js'), 'export const ready = true;');
  await fs.writeFile(path.join(root, 'large.txt'), 'x'.repeat(50_000));
  await fs.writeFile(path.join(root, 'binary.bin'), Buffer.from([0, 1, 2]));
  await fs.writeFile(path.join(fixture, 'outside.txt'), 'outside');
  await fs.symlink(fixture, path.join(root, 'escape'), process.platform === 'win32' ? 'junction' : 'dir');
  try {
    const listed = await listMcpWorkspaceFiles({ project: 'demo' }, { env });
    assert.deepEqual(listed.entries.map(row => row.name), ['src', 'binary.bin', 'large.txt', 'README.md']);
    assert.equal(listed.truncated, false);
    assert.equal((await readMcpWorkspaceText({ project: 'demo', path: 'src/code.js' }, { env })).text, 'export const ready = true;');
    const large = await readMcpWorkspaceText({ project: 'demo', path: 'large.txt' }, { env });
    assert.equal(large.text.length, 20_000);
    assert.equal(large.truncated, true);
    assert.equal(large.size, 50_000);
    for (const invalid of ['../outside.txt', 'escape/outside.txt', '.env', '.cursor/config.json', 'secret.txt', 'src/../README.md', 'src\\code.js']) {
      await assert.rejects(readMcpWorkspaceText({ project: 'demo', path: invalid }, { env }), undefined, invalid);
    }
    await assert.rejects(readMcpWorkspaceText({ project: 'demo', path: 'binary.bin' }, { env }), { code: 'text-only' });
    await assert.rejects(listMcpWorkspaceFiles({ project: 'other' }, { env }), { code: 'project-not-allowed' });
    await assert.rejects(listMcpWorkspaceFiles({ project: '../demo' }, { env }), { code: 'project-not-allowed' });
  } finally {
    if (path.dirname(fixture) === os.tmpdir() && path.basename(fixture).startsWith('vabes-mcp-workspace-')) {
      await fs.rm(fixture, { recursive: true, force: true });
    }
  }
});

test('workspace list stays in work scope when status scope is star', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-mcp-workspace-'));
  const root = path.join(fixture, 'repo');
  const env = {
    VABES_MCP_KNOWLEDGE_ROOT: root,
    VABES_MCP_STATUS_PROJECTS: '*',
    VABES_MCP_ALLOWED_PROJECTS: 'vabes',
    VABES_MCP_WORKSPACE_PROJECT: 'webmoon',
  };
  await fs.mkdir(root, { recursive: true });
  await fs.writeFile(path.join(root, 'README.md'), 'visible');
  try {
    await assert.rejects(listMcpWorkspaceFiles({ project: 'webmoon' }, { env }), { code: 'project-not-allowed' });
  } finally {
    if (path.dirname(fixture) === os.tmpdir() && path.basename(fixture).startsWith('vabes-mcp-workspace-')) {
      await fs.rm(fixture, { recursive: true, force: true });
    }
  }
});

test('MCP workspace listing is limited to 200 visible entries', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-mcp-workspace-'));
  const env = { VABES_MCP_KNOWLEDGE_ROOT: fixture, VABES_MCP_ALLOWED_PROJECTS: 'demo', VABES_MCP_WORKSPACE_PROJECT: 'demo' };
  try {
    await Promise.all(Array.from({ length: 205 }, (_, i) => fs.writeFile(path.join(fixture, `file-${i}.txt`), 'x')));
    const listed = await listMcpWorkspaceFiles({ project: 'demo' }, { env });
    assert.equal(listed.entries.length, 200);
    assert.equal(listed.truncated, true);
  } finally {
    if (path.dirname(fixture) === os.tmpdir() && path.basename(fixture).startsWith('vabes-mcp-workspace-')) {
      await fs.rm(fixture, { recursive: true, force: true });
    }
  }
});
