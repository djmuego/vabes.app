import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
test('builtin MCP child exits after parent process ends', async () => {
  const server = path.join(import.meta.dirname, 'vabes-mcp-builtin-server.mjs');
  const pidFile = path.join(os.tmpdir(), `vabes-mcp-child-${process.pid}.pid`);
  const launcher = path.join(os.tmpdir(), `vabes-mcp-launcher-${process.pid}.mjs`);
  await fs.writeFile(launcher, `import fs from 'node:fs';
import { spawn } from 'node:child_process';
const child = spawn(process.execPath, [process.env.SERVER], { stdio: ['ignore', 'ignore', 'pipe'], env: process.env });
let pid = '';
child.stderr.on('data', (chunk) => {
  const match = /pid=(\\d+)/.exec(String(chunk));
  if (match) pid = match[1];
});
await new Promise((resolve) => {
  const tick = () => {
    if (pid) {
      fs.writeFileSync(process.env.PIDFILE, pid);
      return resolve();
    }
    setTimeout(tick, 50);
  };
  tick();
});
setTimeout(() => process.exit(0), 100);
`, 'utf8');
  const parent = spawn(process.execPath, [launcher], {
    env: { ...process.env, SERVER: server, PIDFILE: pidFile },
    stdio: 'ignore',
  });
  await new Promise((resolve, reject) => {
    parent.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`launcher exit ${code}`))));
  });
  await fs.unlink(launcher).catch(() => {});
  const childPid = Number(await fs.readFile(pidFile, 'utf8'));
  await fs.unlink(pidFile).catch(() => {});
  for (let i = 0; i < 40; i++) {
    try { process.kill(childPid, 0); await new Promise((r) => setTimeout(r, 100)); }
    catch { return; }
  }
  assert.fail('builtin MCP child still running after parent ended');
});

test('local MCP starts over stdio and advertises bounded read and write tools', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-mcp-tools-'));
  await fs.writeFile(path.join(fixture, 'README.md'), 'Project ready. sk-' + 'A'.repeat(24));
  const server = path.join(import.meta.dirname, 'vabes-mcp-builtin-server.mjs');
  const client = new Client({ name: 'vabes-mcp-test', version: '1.0.0' }, { capabilities: {} });
  const transport = new StdioClientTransport({ command: process.execPath, args: [server], env: {
    ...process.env, VABES_MCP_KNOWLEDGE_ROOT: fixture, VABES_MCP_ALLOWED_PROJECTS: 'demo,other', VABES_MCP_WORKSPACE_PROJECT: 'demo',
  } });
  try {
    await client.connect(transport);
    const list = await client.listTools();
    const tools = new Map(list.tools.map((tool) => [tool.name, tool]));
    for (const name of ['vabes_connection_check', 'vabes_board_status', 'vabes_search_knowledge',
      'vabes_read_knowledge', 'vabes_project_tasks', 'vabes_cycle_status', 'vabes_project_note',
      'vabes_workspace_list', 'vabes_workspace_read_text']) {
      assert.equal(tools.has(name), true, `${name} is advertised`);
    }
    for (const name of ['vabes_conversations_list', 'vabes_chat_read', 'vabes_chat_post']) {
      assert.equal(tools.has(name), true, `${name} is advertised`);
    }
    assert.equal(list.tools.length, 12);
    assert.deepEqual(tools.get('vabes_cycle_status').inputSchema.required, ['cycle']);
    assert.equal(tools.get('vabes_project_note').annotations?.readOnlyHint, false);
    assert.equal(tools.get('vabes_workspace_list').annotations?.readOnlyHint, true);
    assert.equal(tools.get('vabes_workspace_read_text').annotations?.readOnlyHint, true);
    const check = await client.callTool({ name: 'vabes_connection_check', arguments: {} });
    assert.match(check.content[0].text, /"connected":true/);
    const listed = await client.callTool({ name: 'vabes_workspace_list', arguments: { project: 'demo' } });
    assert.deepEqual(JSON.parse(listed.content[0].text).entries, [{ name: 'README.md', directory: false }]);
    const read = await client.callTool({ name: 'vabes_workspace_read_text', arguments: { project: 'demo', path: 'README.md' } });
    assert.equal(JSON.parse(read.content[0].text).text, 'Project ready. [SECRET]');
    const foreign = await client.callTool({ name: 'vabes_workspace_list', arguments: { project: 'other' } });
    assert.equal(foreign.isError, true);
    assert.equal(foreign.content[0].text, 'project-not-allowed');
    const traversal = await client.callTool({ name: 'vabes_workspace_read_text', arguments: { project: 'demo', path: '../README.md' } });
    assert.equal(traversal.isError, true);
    const invalid = await client.callTool({ name: 'vabes_project_note', arguments: {
      project: '../escape', text: 'hello', requestId: 'mcp-note-test-0003',
    } });
    assert.equal(invalid.isError, true);
  } finally {
    await client.close();
    if (path.dirname(fixture) === os.tmpdir() && path.basename(fixture).startsWith('vabes-mcp-tools-')) {
      await fs.rm(fixture, { recursive: true, force: true });
    }
  }
});
