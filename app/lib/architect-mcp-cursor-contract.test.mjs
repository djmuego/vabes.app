import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createOwlBrain } from '../owl-brain.mjs';
import { setPlanningArchitectCliSpawnForTests } from './planning-architect-cli.mjs';
import { architectMcpEnv } from './architect-mcp-env.mjs';
import { prepareArchitectCursorMcp } from './architect-mcp-cursor-workspace.mjs';
import { PROJECTS, READ_TOOLS, SNAPSHOT, projectFolders, startStandin } from './fixtures/mcp-read-path/board-fixture.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(here, '..', '..');
const FAKE_CURSOR = path.join(here, 'fixtures', 'mcp-read-path', 'fake-cursor.mjs');
const NOT_IN_SCOPE = 'Project is not available in this connector scope';

let board;
let root;
let folders;
let savedPort;
before(async () => {
  board = await startStandin();
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-cursor-'));
  folders = projectFolders(root);
  fs.mkdirSync(path.join(root, 'marker-home', '.cursor'), { recursive: true });
  fs.writeFileSync(path.join(root, 'marker-home', '.cursor', 'mcp.json'), JSON.stringify({
    mcpServers: { 'user-marker': { command: 'never-started', args: [] } },
  }));
  savedPort = process.env.LOOPS_MONITOR_PORT;
  process.env.LOOPS_MONITOR_PORT = String(board.port);
});
after(() => {
  setPlanningArchitectCliSpawnForTests(null);
  if (savedPort === undefined) delete process.env.LOOPS_MONITOR_PORT; else process.env.LOOPS_MONITOR_PORT = savedPort;
  board?.stop();
  if (root) fs.rmSync(root, { recursive: true, force: true });
});
const folderOf = (key) => folders.find((row) => row.key === key).folder;
const boardEnv = () => ({ LOOPS_MONITOR_PORT: String(board.port) });

function runFakeCursor(scope, calls, { userHome = path.join(root, 'marker-home') } = {}) {
  const prepared = prepareArchitectCursorMcp({
    mcpEnv: { ...scope, VABES_MCP_TOOLSET: 'read-only' },
    repoRoot: REPO_ROOT,
  });
  const clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^VABES_MCP_|^LOOPS_MONITOR_PORT$|^USERPROFILE$|^HOME$/.test(key)));
  const run = spawnSync(process.execPath, [
    FAKE_CURSOR, '--trust', '-p', '--output-format', 'text', '--mode', 'ask',
    '--workspace', prepared.workspaceRoot, '--add-dir', REPO_ROOT,
  ], {
    input: 'MCP-FIXTURE-CALLS ' + JSON.stringify(calls),
    encoding: 'utf8',
    windowsHide: true,
    cwd: root,
    timeout: 120000,
    env: { ...clean, USERPROFILE: userHome, HOME: userHome, ...boardEnv() },
  });
  prepared.cleanup();
  assert.equal(run.status, 0, String(run.stderr).slice(0, 600));
  const transcript = JSON.parse(run.stdout);
  const result = (index) => {
    const row = transcript.calls[index];
    return { ...row, json: row.text && row.text.startsWith('{') ? JSON.parse(row.text) : undefined };
  };
  return { transcript, result };
}

test('isolated home excludes user marker; workspace vabes answers scoped reads', () => {
  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-cursor-clean-home-'));
  const scope = architectMcpEnv({
    thread: 'project-architect', projectKey: 'pulsatoria', workdir: folderOf('pulsatoria'), env: boardEnv(),
  });
  const { transcript, result } = runFakeCursor(scope, [
    { tool: 'vabes_board_status' },
    { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
    { tool: 'vabes_project_tasks', arguments: { project: 'webmoon' } },
  ], { userHome: emptyHome });
  fs.rmSync(emptyHome, { recursive: true, force: true });
  assert.deepEqual(transcript.userServers, []);
  assert.deepEqual(Object.keys(transcript.servers), ['vabes']);
  assert.deepEqual([...transcript.servers.vabes.tools].sort(), [...READ_TOOLS].sort());
  assert.deepEqual(result(0).json.projects, [{ key: 'pulsatoria', name: 'Катюша Help' }]);
  assert.deepEqual([result(2).isError, result(2).json.error], [true, NOT_IN_SCOPE]);
});

test('leaky home exposes marker server names when isolation is not applied', () => {
  const scope = architectMcpEnv({ thread: 'architect', scopeKeys: ['vabes'], repoRoot: REPO_ROOT, env: boardEnv() });
  const leaky = runFakeCursor(scope, [], { userHome: path.join(root, 'marker-home') });
  assert.deepEqual(leaky.transcript.userServers, ['user-marker']);
});

function chatFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-cursor-chat-'));
  const chatFolders = projectFolders(dir);
  fs.writeFileSync(path.join(dir, 'owl.json'), JSON.stringify({
    licenseActive: true,
    planning: { architectChannel: 'cursor' },
    reasoning: { channel: 'cursor', enabled: { cursor: true, codex: true, claude: true, gemini: false, deepseek: false } },
  }));
  const brain = createOwlBrain({
    dir, env: {}, fetch: async (url) => { throw new Error('unexpected fetch ' + url); },
    getStatus: () => SNAPSHOT, projects: () => PROJECTS, projectFolders: () => chatFolders,
    forward: () => null, readCommands: () => [], log: () => {},
  });
  return { brain, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

async function askCursor(body, calls) {
  const f = chatFixture();
  const spawned = [];
  const isolatedHomes = [];
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    spawned.push({ args, env: opts.env, cwd: opts.cwd });
    if (opts.env?.USERPROFILE) isolatedHomes.push(opts.env.USERPROFILE);
    return spawnSync(process.execPath, [FAKE_CURSOR, ...args], { ...opts, input: 'MCP-FIXTURE-CALLS ' + JSON.stringify(calls) });
  });
  try {
    const answer = (await f.brain.handle({
      op: 'chat', context: 'planning', architectProvider: 'cursor', lang: 'en',
      text: 'Check the board.\nMCP-FIXTURE-CALLS ' + JSON.stringify(calls), ...body,
    })).data;
    assert.equal(spawned.length, 1, JSON.stringify(answer).slice(0, 300));
    const transcript = JSON.parse(answer.reply);
    return { transcript, spawn: spawned[0], isolatedHomes };
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    for (const home of isolatedHomes) {
      try { fs.rmSync(home, { recursive: true, force: true }); } catch {}
    }
    f.cleanup();
  }
}

test('contract N03: cursor advice route uses isolated home, workspace vabes only, read toolset', async () => {
  const run = await askCursor({ project: 'pulsatoria', thread: 'project-architect', architectMode: 'advice' }, [
    { tool: 'vabes_connection_check' },
  ]);
  assert.deepEqual(Object.keys(run.transcript.servers), ['vabes']);
  assert.ok(run.spawn.args.includes('--workspace'));
  assert.ok(run.spawn.args.includes('--mode'));
  assert.equal(run.spawn.env.VABES_MCP_ALLOWED_PROJECTS, undefined);
  assert.equal(fs.existsSync(path.join(run.spawn.env.USERPROFILE, '.cursor', 'mcp.json')), false);
  assert.deepEqual([...run.transcript.servers.vabes.tools].sort(), [...READ_TOOLS].sort());
});

function captureCursorSpawnDirs(slot, args, opts) {
  const wi = args.indexOf('--workspace');
  slot.workspace = wi >= 0 ? args[wi + 1] : null;
  slot.home = opts.env?.USERPROFILE || null;
}

function assertTempDirsRemoved(captured) {
  assert.ok(captured.workspace, 'workspace path captured');
  assert.ok(captured.home, 'isolated home captured');
  assert.equal(fs.existsSync(captured.workspace), false, 'workspace temp dir leaked');
  assert.equal(fs.existsSync(captured.home), false, 'isolated home leaked');
}

test('contract N03: cursor advice removes workspace and isolated home after success', async () => {
  const f = chatFixture();
  const captured = {};
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    captureCursorSpawnDirs(captured, args, opts);
    return spawnSync(process.execPath, [FAKE_CURSOR, ...args], {
      ...opts,
      input: 'MCP-FIXTURE-CALLS ' + JSON.stringify([{ tool: 'vabes_connection_check' }]),
    });
  });
  try {
    await f.brain.handle({
      op: 'chat', context: 'planning', architectProvider: 'cursor', lang: 'en',
      text: 'Check.\nMCP-FIXTURE-CALLS ' + JSON.stringify([{ tool: 'vabes_connection_check' }]),
      project: 'pulsatoria', thread: 'project-architect', architectMode: 'advice',
    });
    assertTempDirsRemoved(captured);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    f.cleanup();
  }
});

test('contract N03: cursor advice removes temp dirs when spawn throws', async () => {
  const f = chatFixture();
  const captured = {};
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    captureCursorSpawnDirs(captured, args, opts);
    throw new Error('spawn-fail-fixture');
  });
  try {
    await f.brain.handle({
      op: 'chat', context: 'planning', architectProvider: 'cursor', lang: 'en',
      text: 'Check.', project: 'pulsatoria', thread: 'project-architect', architectMode: 'advice',
    });
  } catch {
    // planning may surface spawn errors through the brain reply; either way cleanup must run
  }
  try {
    assertTempDirsRemoved(captured);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    f.cleanup();
  }
});

test('contract N03: cursor work mode does not attach MCP workspace', async () => {
  const f = chatFixture();
  const spawned = [];
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    spawned.push({ args, env: opts.env });
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  try {
    await f.brain.handle({
      op: 'chat', context: 'planning', architectProvider: 'cursor', lang: 'en',
      text: 'ping', architectMode: 'work', project: 'vabes', thread: 'architect',
    });
    assert.equal(spawned.length, 1);
    assert.ok(!spawned[0].args.includes('--workspace'));
    assert.equal(spawned[0].env.VABES_MCP_ALLOWED_PROJECTS, 'vabes');
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    f.cleanup();
  }
});