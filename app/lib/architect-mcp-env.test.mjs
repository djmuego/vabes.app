// The scope rule of the owner ruling 2026-11-19, and its enforcement by the real MCP server.
// The server tests give the scope to the server only through the MCP config's env block, the way
// the chat adapter writes it: a real MCP client, the real server, an isolated board stand-in.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { architectChatProjects, architectMcpEnv, chatThreadIsCanonical, projectFolderUnavailable } from './architect-mcp-env.mjs';
import { ensureArchitectMcpConfig } from './architect-mcp-config.mjs';
import { FAKE_CLAUDE, READ_TOOLS, SNAPSHOT, projectFolders, startStandin } from './fixtures/mcp-read-path/board-fixture.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const NOT_IN_SCOPE = 'Project is not available in this connector scope';
const WORKDIR = path.join(os.tmpdir(), 'vabes-project-folder');

test('chief architect: selected projects for work, the whole board for status, files bound to the Vabes repository', () => {
  const scope = architectMcpEnv({
    thread: 'architect', scopeKeys: ['vabes', 'pulsatoria', 'pulsatoria', '../x', 7], projectKey: 'pulsatoria',
    workdir: WORKDIR, repoRoot: REPO_ROOT, env: { LOOPS_MONITOR_PORT: '7093' },
  });
  assert.deepEqual(scope, {
    VABES_MCP_ALLOWED_PROJECTS: 'vabes,pulsatoria',
    VABES_MCP_STATUS_PROJECTS: '*',
    VABES_MCP_WORKSPACE_PROJECT: 'vabes',
    VABES_MCP_KNOWLEDGE_ROOT: REPO_ROOT,
    LOOPS_MONITOR_PORT: '7093',
  });
  // The file tools stay bound to the home key whichever project was selected first.
  assert.equal(architectMcpEnv({ thread: 'architect', scopeKeys: ['pulsatoria', 'vabes'], repoRoot: REPO_ROOT, env: {} }).VABES_MCP_WORKSPACE_PROJECT, 'vabes');
  // No valid project, or no repository root: no scope, so no MCP server.
  assert.equal(architectMcpEnv({ thread: 'architect', scopeKeys: [], repoRoot: REPO_ROOT, env: {} }), null);
  assert.equal(architectMcpEnv({ thread: 'architect', scopeKeys: ['../x'], repoRoot: REPO_ROOT, env: {} }), null);
  assert.equal(architectMcpEnv({ thread: 'architect', scopeKeys: ['vabes'], repoRoot: 'relative', env: {} }), null);
  assert.equal(architectMcpEnv({ thread: 'architect', scopeKeys: ['vabes'], env: {} }), null);
});

test('every other chat is bound to one project: status, work, files and knowledge are that key and its folder', () => {
  const bound = {
    VABES_MCP_ALLOWED_PROJECTS: 'pulsatoria',
    VABES_MCP_STATUS_PROJECTS: 'pulsatoria',
    VABES_MCP_WORKSPACE_PROJECT: 'pulsatoria',
    VABES_MCP_KNOWLEDGE_ROOT: WORKDIR,
  };
  // A selection cannot widen it, and an unknown or missing thread is never the chief.
  for (const thread of ['project-architect', 'lane-3', 'task-t1', 'agent-review-1', 'Architect', '', undefined, null]) {
    assert.deepEqual(architectMcpEnv({
      thread, scopeKeys: ['vabes', 'webmoon', 'pulsatoria'], projectKey: 'pulsatoria', workdir: WORKDIR, repoRoot: REPO_ROOT, env: {},
    }), bound, String(thread));
  }
  // An unusable port is left out; the server then uses its default.
  for (const port of ['0', '70000', 'abc', '', undefined]) {
    assert.deepEqual(architectMcpEnv({ thread: 'project-architect', projectKey: 'pulsatoria', workdir: WORKDIR, env: { LOOPS_MONITOR_PORT: port } }), bound);
  }
  for (const input of [
    { projectKey: undefined, workdir: WORKDIR }, { projectKey: '', workdir: WORKDIR }, { projectKey: '../vabes', workdir: WORKDIR },
    { projectKey: 'a,b', workdir: WORKDIR }, { projectKey: '*', workdir: WORKDIR }, { projectKey: 7, workdir: WORKDIR },
    { projectKey: 'pulsatoria', workdir: 'relative/folder' }, { projectKey: 'pulsatoria', workdir: undefined },
  ]) {
    assert.equal(architectMcpEnv({ thread: 'project-architect', ...input, repoRoot: REPO_ROOT, env: {} }), null, JSON.stringify(input));
  }
  assert.equal(architectMcpEnv(), null);
});

test('a chat thread is accepted only in its exact stored form', () => {
  for (const thread of [undefined, null, 'architect', 'project-architect', 'lane-3', 'lane-1000', 'task-t1', 'task-kh.2_a', 'agent-review-1']) {
    assert.equal(chatThreadIsCanonical(thread), true, String(thread));
  }
  for (const thread of ['', ' architect', 'architect ', 'Architect', 'ARCHITECT', ['architect'], [['architect']], { toString: () => 'architect' },
    0, true, 'lane-', 'lane-12345', 'task-', 'agent-x', '../architect', 'architect/..', 'project_architect']) {
    assert.equal(chatThreadIsCanonical(thread), false, JSON.stringify(thread) ?? String(thread));
  }
});

test('a project-bound call needs its requested folder to be a directory right now', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-bound-folder-'));
  const file = path.join(dir, 'a-file');
  fs.writeFileSync(file, 'x');
  try {
    const bound = { thread: 'project-architect', projectKey: 'pulsatoria' };
    assert.equal(projectFolderUnavailable({ ...bound, workdir: dir }), false);
    for (const workdir of [path.join(dir, 'gone'), file, 'relative/folder', 7, {}]) {
      assert.equal(projectFolderUnavailable({ ...bound, workdir }), true, String(workdir));
    }
    // A missing or unknown thread is bound like any other project chat.
    for (const thread of [undefined, null, '', 'lane-3', 'Architect']) {
      assert.equal(projectFolderUnavailable({ thread, projectKey: 'pulsatoria', workdir: path.join(dir, 'gone') }), true, String(thread));
    }
    // Not bound, so never refused here: the chief chat, and calls with no project key.
    assert.equal(projectFolderUnavailable({ thread: 'architect', projectKey: 'pulsatoria', workdir: path.join(dir, 'gone') }), false);
    for (const projectKey of [undefined, null, '', '../x']) {
      assert.equal(projectFolderUnavailable({ thread: 'project-architect', projectKey, workdir: path.join(dir, 'gone') }), false, String(projectKey));
    }
    // No folder requested at all: not refused, and no scope either, so no MCP server.
    for (const workdir of [undefined, null, '']) {
      assert.equal(projectFolderUnavailable({ ...bound, workdir }), false);
      assert.equal(architectMcpEnv({ ...bound, workdir, repoRoot: REPO_ROOT, env: {} }), null);
    }
    assert.equal(projectFolderUnavailable(), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('chat projects are exact registry keys; a stale selection never moves a chat to another project', () => {
  const registryKeys = ['vabes', 'pulsatoria', 'webmoon'];
  const ok = (keys) => ({ ok: true, keys });
  const refused = { ok: false, error: 'project-not-available' };
  // Chief: the selected projects that exist, in the selected order; none known: its home project.
  assert.deepEqual(architectChatProjects({ thread: 'architect', project: 'vabes', selectedKeys: ['pulsatoria', 'vabes', 'pulsatoria'], registryKeys }), ok(['pulsatoria', 'vabes']));
  assert.deepEqual(architectChatProjects({ thread: 'architect', project: 'vabes', selectedKeys: ['ghost', 'PULSATORIA', '../webmoon', 7], registryKeys }), ok(['vabes']));
  assert.deepEqual(architectChatProjects({ thread: 'architect', project: 'webmoon', selectedKeys: 'pulsatoria', registryKeys }), ok(['vabes']));
  assert.deepEqual(architectChatProjects({ thread: 'architect', selectedKeys: ['ghost'], registryKeys: ['pulsatoria', 'webmoon'] }), refused);
  // Any other chat: its own project only, whatever was selected.
  for (const selectedKeys of [['vabes', 'webmoon'], ['pulsatoria', 'vabes'], ['ghost'], [], undefined]) {
    assert.deepEqual(architectChatProjects({ thread: 'project-architect', project: 'pulsatoria', selectedKeys, registryKeys }), ok(['pulsatoria']));
  }
  // A display name, another letter case, a path or an unknown key is not a project.
  for (const project of ['Катюша Help', 'PULSATORIA', ' pulsatoria', '../pulsatoria', 'ghost', '', undefined, 7]) {
    assert.deepEqual(architectChatProjects({ thread: 'project-architect', project, selectedKeys: ['pulsatoria'], registryKeys }), refused, String(project));
  }
  assert.deepEqual(architectChatProjects(), refused);
});

test('the MCP config carries the scope in its own env block and is named by its content', () => {
  const owlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-architect-config-'));
  try {
    const katusha = architectMcpEnv({ thread: 'project-architect', projectKey: 'pulsatoria', workdir: WORKDIR, env: {} });
    const chief = architectMcpEnv({ thread: 'architect', scopeKeys: ['vabes'], repoRoot: REPO_ROOT, env: {} });
    const first = ensureArchitectMcpConfig(owlDir, { env: katusha });
    const second = ensureArchitectMcpConfig(owlDir, { env: chief });
    assert.notEqual(first, second);
    assert.equal(ensureArchitectMcpConfig(owlDir, { env: { ...katusha } }), first);
    assert.match(path.basename(first), /^architect-mcp-[0-9a-f]{16}\.json$/);
    const server = (file) => JSON.parse(fs.readFileSync(file, 'utf8')).mcpServers;
    assert.deepEqual(Object.keys(server(first)), ['vabes']);
    assert.deepEqual(server(first).vabes.env, katusha);
    assert.deepEqual(server(second).vabes.env, chief);
    // Two chats with different scopes never share a file: writing one leaves the other intact.
    assert.deepEqual(server(first).vabes.env, katusha);
    // Without a scope the old shared file and shape are kept for existing callers.
    const legacy = ensureArchitectMcpConfig(owlDir);
    assert.equal(path.basename(legacy), 'architect-mcp.json');
    assert.equal('env' in server(legacy).vabes, false);
    // Empty or non-string values are never written.
    const partial = server(ensureArchitectMcpConfig(owlDir, { env: { A: 'x', B: '', C: undefined, D: 5 } })).vabes.env;
    assert.deepEqual(partial, { A: 'x' });
  } finally { fs.rmSync(owlDir, { recursive: true, force: true }); }
});

// --- The real server under that scope.

let board;
let root;
let folders;

before(async () => {
  board = await startStandin();
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-scope-'));
  folders = projectFolders(root);
});
after(() => {
  board?.stop();
  if (root) fs.rmSync(root, { recursive: true, force: true });
});

/** Run tool calls against the real server whose only source of scope is the config's env block. */
function callServer(scope, calls) {
  const config = ensureArchitectMcpConfig(path.join(root, 'owl'), { env: scope });
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^VABES_MCP_|^LOOPS_MONITOR_PORT$/.test(key)));
  const run = spawnSync(process.execPath, [
    FAKE_CLAUDE, '--strict-mcp-config', '--mcp-config', config,
    '--allowedTools', READ_TOOLS.map((name) => 'mcp__vabes__' + name).join(','),
  ], {
    input: 'MCP-FIXTURE-CALLS ' + JSON.stringify(calls), encoding: 'utf8', windowsHide: true,
    env: { ...env, FAKE_CLAUDE_SERVER_ENV: 'declared-only' },
  });
  assert.equal(run.status, 0, String(run.stderr).slice(0, 600));
  const transcript = JSON.parse(run.stdout);
  return (index) => {
    const row = transcript.calls[index];
    return { ...row, json: row.text && row.text.startsWith('{') ? JSON.parse(row.text) : undefined };
  };
}
const folderOf = (key) => folders.find((row) => row.key === key).folder;
const boardEnv = () => ({ LOOPS_MONITOR_PORT: String(board.port) });

test('server: a project architect is refused every other project in summaries, tasks, cycles and files', () => {
  const scope = architectMcpEnv({ thread: 'project-architect', projectKey: 'pulsatoria', workdir: folderOf('pulsatoria'), env: boardEnv() });
  const result = callServer(scope, [
    { tool: 'vabes_board_status' },
    { tool: 'vabes_board_status', arguments: { project: 'pulsatoria' } },
    { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
    { tool: 'vabes_cycle_status', arguments: { cycle: 1003 } },
    { tool: 'vabes_board_status', arguments: { project: 'webmoon' } },
    { tool: 'vabes_project_tasks', arguments: { project: 'vabes' } },
    { tool: 'vabes_cycle_status', arguments: { cycle: 16 } },
    { tool: 'vabes_cycle_status', arguments: { project: 'pulsatoria', cycle: 8 } },
    { tool: 'vabes_workspace_list', arguments: { project: 'vabes' } },
    { tool: 'vabes_workspace_read_text', arguments: { project: 'webmoon', path: 'README.md' } },
  ]);
  // Its own project, in full.
  assert.deepEqual(result(0).json.projects, [{ key: 'pulsatoria', name: 'Катюша Help' }]);
  assert.deepEqual(result(0).json.cycles.map((cycle) => [cycle.project, cycle.number]), [['pulsatoria', 1003]]);
  assert.equal(result(1).json.project.goal, 'Help desk pilot');
  assert.deepEqual(result(2).json.tasks.map((task) => task.key), ['KH-1', 'KH-2']);
  assert.equal(result(3).json.lastResult.item, 'KH-2');
  // Everything else: refused by the server, with no data of the other project.
  assert.deepEqual([result(4).json.project, result(4).json.error], [null, NOT_IN_SCOPE]);
  assert.deepEqual([result(5).isError, result(5).json.error, result(5).json.tasks], [true, NOT_IN_SCOPE, undefined]);
  for (const index of [6, 7]) assert.deepEqual(result(index).json, { error: 'No cycle with this number', cycles: { pulsatoria: [1003] } });
  for (const index of [8, 9]) assert.deepEqual([result(index).isError, result(index).text], [true, 'project-not-allowed']);
  const everything = Array.from({ length: 10 }, (_, index) => result(index).text || '').join('\n');
  assert.doesNotMatch(everything, /Billing|Invoices|WM-1|V-1|Ship the architect chat|Lane-K|webmoon fixture|vabes fixture/);
});

test('server: the chief architect reads status, tasks and cycles across projects; files stay in its work scope', () => {
  const scope = architectMcpEnv({ thread: 'architect', scopeKeys: ['vabes'], repoRoot: REPO_ROOT, env: boardEnv() });
  const result = callServer(scope, [
    { tool: 'vabes_board_status' },
    { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
    { tool: 'vabes_project_tasks', arguments: { project: 'webmoon' } },
    { tool: 'vabes_cycle_status', arguments: { cycle: 1003 } },
    { tool: 'vabes_cycle_status', arguments: { cycle: 8 } },
    { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } },
    { tool: 'vabes_workspace_list', arguments: { project: 'pulsatoria' } },
  ]);
  assert.deepEqual(result(0).json.projects.map((project) => project.key), SNAPSHOT.projects.map((project) => project.key));
  assert.deepEqual(result(0).json.cycles.map((cycle) => cycle.number), [1003, 16, 8]);
  assert.deepEqual(result(1).json.tasks.map((task) => task.key), ['KH-1', 'KH-2']);
  assert.deepEqual(result(2).json.tasks, [{ key: 'WM-1', title: 'Invoices' }]);
  assert.deepEqual([result(3).json.project, result(4).json.project], ['pulsatoria', 'webmoon']);
  assert.equal(result(5).isError, false);
  assert.deepEqual([result(6).isError, result(6).text], [true, 'project-not-allowed']);

  // With Katusha Help selected first, the Vabes repository is still never served under its key.
  const mixed = callServer(architectMcpEnv({ thread: 'architect', scopeKeys: ['pulsatoria', 'vabes'], repoRoot: REPO_ROOT, env: boardEnv() }), [
    { tool: 'vabes_workspace_list', arguments: { project: 'pulsatoria' } },
    { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } },
  ]);
  assert.deepEqual([mixed(0).isError, mixed(0).text], [true, 'project-not-allowed']);
  assert.equal(mixed(1).isError, false);
});

test('server: key and folder are one binding; the folder of one project is never served under another key', () => {
  for (const key of ['pulsatoria', 'webmoon']) {
    const scope = architectMcpEnv({ thread: 'project-architect', projectKey: key, workdir: folderOf(key), env: boardEnv() });
    const other = key === 'pulsatoria' ? 'webmoon' : 'pulsatoria';
    const result = callServer(scope, [
      { tool: 'vabes_workspace_read_text', arguments: { project: key, path: 'README.md' } },
      { tool: 'vabes_workspace_list', arguments: { project: key, path: 'docs' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: other, path: 'README.md' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: key, path: `../${other}/README.md` } },
      { tool: 'vabes_search_knowledge', arguments: { query: 'fixturemarker' } },
    ]);
    assert.equal(result(0).json.text, `# ${key} fixture workspace\n`);
    assert.deepEqual(result(1).json.entries, [{ name: `${key}-plan.md`, directory: false }]);
    for (const index of [2, 3]) assert.deepEqual([result(index).isError, result(index).text], [true, 'project-not-allowed'], key);
    assert.deepEqual([result(4).isError, result(4).text], [true, 'invalid-path']);
    const found = JSON.stringify(result(5).json ?? result(5).text);
    assert.match(found, new RegExp(`${key}-plan\\.md`));
    assert.doesNotMatch(found, new RegExp(`${other}-plan\\.md|vabes-plan\\.md`));
  }
});
