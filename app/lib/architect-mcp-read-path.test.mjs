/// End-to-end read path of the architect chat through the Claude route, without a provider:
// owl-brain chat -> planning-architect-cli (real arguments, MCP config and child environment)
// -> fake Claude CLI (a real MCP client) -> the real Vabes MCP stdio server -> an isolated
// stand-in for the monitor's /api/status. Every assertion is on a tool call that really ran.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createOwlBrain } from '../owl-brain.mjs';
import { setPlanningArchitectCliSpawnForTests } from './planning-architect-cli.mjs';
import { FAKE_CLAUDE, PROJECTS, READ_TOOLS, SNAPSHOT, projectFolders, startStandin } from './fixtures/mcp-read-path/board-fixture.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

let board;
let port;
let savedPort;

before(async () => {
  board = await startStandin();
  port = board.port;
  savedPort = process.env.LOOPS_MONITOR_PORT;
  // The adapter takes the board port from the monitor's own environment; the isolated board lives here.
  process.env.LOOPS_MONITOR_PORT = String(port);
});

after(() => {
  setPlanningArchitectCliSpawnForTests(null);
  if (savedPort === undefined) delete process.env.LOOPS_MONITOR_PORT; else process.env.LOOPS_MONITOR_PORT = savedPort;
  delete process.env.FAKE_CLAUDE_SERVER_ENV;
  board?.stop();
});

/** A brain with its own settings folder and project folders; nothing of the live installation. */
function chatFixture(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-chat-'));
  const folders = projectFolders(dir);
  fs.writeFileSync(path.join(dir, 'owl.json'), JSON.stringify({
    licenseActive: true,
    planning: { architectChannel: 'claude' },
    reasoning: { channel: 'claude', enabled: { cursor: true, codex: true, claude: true, gemini: false, deepseek: false } },
  }));
  const brain = createOwlBrain({
    dir, env: {}, fetch: async (url) => { throw new Error('unexpected fetch ' + url); },
    getStatus: () => SNAPSHOT, projects: () => PROJECTS, projectFolders: () => folders,
    forward: () => null, readCommands: () => [], log: () => {},
    ...extra,
  });
  const folderOf = (key) => folders.find((row) => row.key === key).folder;
  return { dir, brain, folderOf, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

/**
 * Send one chat message on the Claude route and return what the fake CLI really did, together
 * with the exact arguments and environment the adapter gave it.
 */
async function ask(f, body, calls) {
  const spawned = [];
  setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    spawned.push({ cmd, args, env: opts.env, cwd: opts.cwd });
    return spawnSync(process.execPath, [FAKE_CLAUDE, ...args], opts);
  });
  try {
    const answer = (await f.brain.handle({
      op: 'chat', context: 'planning', architectProvider: 'claude', lang: 'en',
      text: 'Check the board.\nMCP-FIXTURE-CALLS ' + JSON.stringify(calls), ...body,
    })).data;
    assert.equal(spawned.length, 1, 'the chat must start the CLI exactly once: ' + JSON.stringify(answer).slice(0, 400));
    assert.equal(answer.source, 'claude', JSON.stringify(answer).slice(0, 400));
    const transcript = JSON.parse(answer.reply);
    const result = (index) => {
      const row = transcript.calls[index];
      return { ...row, json: row.text && row.text.startsWith('{') ? JSON.parse(row.text) : undefined };
    };
    return { answer, transcript, result, spawn: spawned[0] };
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
  }
}

const scopeEnv = (env) => Object.fromEntries(Object.entries(env).filter(([key]) => /^VABES_MCP_|^LOOPS_MONITOR_PORT$/.test(key)));
const servedByStandin = () => board.served();
const withSnapshot = async (snapshot, run) => {
  board.setSnapshot(snapshot);
  try { return await run(); } finally { board.setSnapshot(SNAPSHOT); }
};
const MAIN = { project: 'vabes', thread: 'architect' };
const KATUSHA = { project: 'pulsatoria', thread: 'project-architect' };

test('main chat reads Vabes and Katusha Help through one scoped MCP call path; answers match the board snapshot', async () => {
  const f = chatFixture();
  try {
    const servedBefore = await servedByStandin();
    const run = await ask(f, { ...MAIN, architectProjectKeys: ['vabes', 'pulsatoria'] }, [
      { tool: 'vabes_connection_check' },
      { tool: 'vabes_board_status' },
      { tool: 'vabes_board_status', arguments: { project: 'vabes' } },
      { tool: 'vabes_board_status', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_cycle_status', arguments: { cycle: 1003 } },
      { tool: 'vabes_workspace_list', arguments: { project: 'vabes' } },
      { tool: 'vabes_project_note', arguments: { project: 'vabes', text: 'fixture note', requestId: 'fixture-note-00000001' } },
    ]);

    // What the chat handed to the CLI: only the Vabes server, only read tools, the selected scope.
    const config = run.spawn.args[run.spawn.args.indexOf('--mcp-config') + 1];
    assert.equal(path.dirname(config), path.join(f.dir, 'config'));
    assert.match(path.basename(config), /^architect-mcp-[0-9a-f]{16}\.json$/);
    assert.deepEqual(run.spawn.args, [
      '--restricted', '--permission-prompts', 'none', '--strict-mcp-config', '--mcp-config', config,
      '--allowedTools', READ_TOOLS.map((name) => 'mcp__vabes__' + name).join(','),
    ]);
    // Chief architect: the whole board for status, the selected projects for work, and the
    // file tools bound to the Vabes repository under the key `vabes`.
    const chiefScope = {
      LOOPS_MONITOR_PORT: String(port),
      VABES_MCP_ALLOWED_PROJECTS: 'vabes,pulsatoria',
      VABES_MCP_STATUS_PROJECTS: '*',
      VABES_MCP_WORKSPACE_PROJECT: 'vabes',
      VABES_MCP_KNOWLEDGE_ROOT: REPO_ROOT,
    };
    // The scope is in the MCP config's own env block and, the same, in the CLI environment.
    assert.deepEqual(JSON.parse(fs.readFileSync(config, 'utf8')), {
      mcpServers: { vabes: { command: process.execPath, args: [path.join(REPO_ROOT, 'app', 'lib', 'vabes-mcp-builtin-server.mjs')], env: chiefScope } },
    });
    assert.equal(run.spawn.cwd, REPO_ROOT);
    assert.deepEqual(scopeEnv(run.spawn.env), chiefScope);

    // What really ran: the one configured server, its tools, and each call's own result.
    assert.deepEqual(Object.keys(run.transcript.servers), ['vabes']);
    assert.equal(run.transcript.servers.vabes.info.name, 'vabes-local');
    assert.deepEqual(
      [...run.transcript.servers.vabes.tools].sort(),
      [...READ_TOOLS, 'vabes_project_note', 'vabes_conversations_list', 'vabes_chat_read', 'vabes_chat_post'].sort(),
    );
    assert.deepEqual(run.transcript.calls.map((row) => [row.tool, row.permitted, row.isError ?? null]), [
      ['vabes_connection_check', true, false], ['vabes_board_status', true, false], ['vabes_board_status', true, false],
      ['vabes_board_status', true, false], ['vabes_project_tasks', true, false], ['vabes_cycle_status', true, false],
      ['vabes_workspace_list', true, false], ['vabes_project_note', false, null],
    ]);

    const board = run.result(1).json;
    assert.equal(board.version, SNAPSHOT.version);
    assert.deepEqual(board.projects, PROJECTS);
    assert.deepEqual(board.cycles, [
      { project: 'pulsatoria', number: 1003, name: 'Eva', role: 'architect', vendor: 'claude', state: 'idle' },
      { project: 'vabes', number: 16, name: 'Lane-K', role: 'implement', vendor: 'cursor', state: 'working' },
      { project: 'webmoon', number: 8, name: 'Codex', role: 'implement', vendor: 'codex', state: 'stopped' },
    ]);
    const boardOf = (key) => SNAPSHOT.projects.find((project) => project.key === key);
    for (const [index, key] of [[2, 'vabes'], [3, 'pulsatoria']]) {
      const project = run.result(index).json.project;
      assert.equal(project.key, key);
      assert.equal(project.name, boardOf(key).name);
      assert.equal(project.goal, boardOf(key).status.goal);
      assert.equal(project.blocker, boardOf(key).status.blocker);
      assert.equal(project.nextStep, boardOf(key).status.nextStep);
    }
    assert.deepEqual(run.result(3).json.project.lanes, [{ number: 1003, role: 'architect', state: 'idle', waiting: 'review' }]);
    assert.deepEqual(run.result(4).json, {
      project: { key: 'pulsatoria', name: 'Катюша Help' },
      tasks: [{ key: 'KH-1', title: 'Ticket intake', status: 'done' }, { key: 'KH-2', title: 'Reply drafts', status: 'ready' }],
      total: 2, truncated: false, queue: { ready: 1 },
    });
    assert.deepEqual(run.result(5).json, {
      project: 'pulsatoria', number: 1003, role: 'architect', model: 'opus', state: 'idle', power: 'on',
      inIteration: false, waiting: 'review', lastResult: { type: 'PLAN', item: 'KH-2', text: 'plan written' },
    });
    const files = run.result(6).json.entries.map((entry) => entry.name);
    assert.ok(files.includes('app') && files.includes('README.md'));
    assert.ok(files.every((name) => !name.startsWith('.')));

    // No answer carries a path, a launcher or a log; the status came from the isolated board.
    const everything = run.transcript.calls.map((row) => row.text || '').join('\n');
    assert.doesNotMatch(everything, /never\\\\shown|never-shown|launcher|"dir"/);
    assert.equal(await servedByStandin(), servedBefore + 5);
    // The note tool is not on the advice allow list: the call never reached the server.
    assert.equal(fs.existsSync(path.join(REPO_ROOT, '.dispatch', 'mcp-architect-notes', 'fixture-note-00000001.json')), false);
  } finally { f.cleanup(); }
});

test('files stay inside the selected work scope while status covers the board', async () => {
  const f = chatFixture();
  try {
    const run = await ask(f, { ...MAIN, architectProjectKeys: ['vabes'] }, [
      { tool: 'vabes_board_status', arguments: { project: 'webmoon' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'WebMoon' } },
      { tool: 'vabes_workspace_list', arguments: { project: 'webmoon' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'webmoon', path: 'README.md' } },
      { tool: 'vabes_workspace_list', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: '../pulsatoria/README.md' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } },
    ]);
    assert.equal(scopeEnv(run.spawn.env).VABES_MCP_ALLOWED_PROJECTS, 'vabes');
    // Status of a project that was not selected is readable by design (ARCH-SCOPE-1, wish W206).
    assert.equal(run.result(0).json.project.key, 'webmoon');
    assert.deepEqual(run.result(1).json.tasks, [{ key: 'WM-1', title: 'Invoices' }]);
    // Its files are not, whatever the model asks for.
    for (const index of [2, 3, 4]) assert.deepEqual([run.result(index).isError, run.result(index).text], [true, 'project-not-allowed']);
    assert.deepEqual([run.result(5).isError, run.result(5).text], [true, 'invalid-path']);
    assert.equal(run.result(6).isError, false);
  } finally { f.cleanup(); }
});

test('a board that cannot answer, or does not list the project, gives a clear error and no invented data', async () => {
  const f = chatFixture();
  try {
    const calls = [
      { tool: 'vabes_board_status', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_cycle_status', arguments: { cycle: 1003 } },
    ];
    const down = await withSnapshot(null, () => ask(f, { ...MAIN, architectProjectKeys: ['vabes', 'pulsatoria'] }, calls));
    for (const index of [0, 1, 2]) {
      assert.deepEqual([down.result(index).isError, down.result(index).text], [true, 'Vabes board is unavailable on localhost']);
    }

    // The registry still knows the key, the board no longer lists it (stale selection).
    const without = { ...SNAPSHOT, projects: SNAPSHOT.projects.filter((p) => p.key !== 'pulsatoria'), lanes: SNAPSHOT.lanes.filter((l) => l.key !== 'pulsatoria') };
    const stale = await withSnapshot(without, () => ask(f, { ...MAIN, architectProjectKeys: ['vabes', 'pulsatoria'] }, calls));
    assert.equal(stale.result(0).json.project, null);
    assert.equal(stale.result(0).json.error, 'Project is not available in this connector scope');
    assert.deepEqual(stale.result(0).json.projects.map((p) => p.key), ['vabes', 'webmoon']);
    assert.equal(stale.result(1).isError, true);
    assert.equal(stale.result(1).json.error, 'Project is not available in this connector scope');
    assert.equal(stale.result(2).json.error, 'No cycle with this number');

    // A project with no status record yet: empty fields, never another project's data.
    const bare = { ...SNAPSHOT, projects: SNAPSHOT.projects.map((p) => (p.key === 'pulsatoria' ? { key: p.key, name: p.name } : p)) };
    const empty = await withSnapshot(bare, () => ask(f, { ...MAIN, architectProjectKeys: ['vabes', 'pulsatoria'] }, calls));
    assert.deepEqual([empty.result(0).json.project.goal, empty.result(0).json.project.blocker], ['', '']);
    assert.deepEqual([empty.result(1).json.tasks, empty.result(1).json.total], [[], 0]);
  } finally { f.cleanup(); }
});

/// --- Owner ruling 2026-11-19: a project architect reads status, tasks, cycles and files of its
// own project only, and the server enforces it; the chief architect keeps the whole board.

const KATUSHA_SCOPE = (f) => ({
  LOOPS_MONITOR_PORT: String(port),
  VABES_MCP_ALLOWED_PROJECTS: 'pulsatoria',
  VABES_MCP_STATUS_PROJECTS: 'pulsatoria',
  VABES_MCP_WORKSPACE_PROJECT: 'pulsatoria',
  VABES_MCP_KNOWLEDGE_ROOT: f.folderOf('pulsatoria'),
});
const NOT_IN_SCOPE = 'Project is not available in this connector scope';

test('the Katusha Help project architect reads its own status, tasks, cycle and files, bound to its registry folder', async () => {
  const f = chatFixture();
  try {
    const run = await ask(f, KATUSHA, [
      { tool: 'vabes_board_status' },
      { tool: 'vabes_board_status', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_cycle_status', arguments: { project: 'pulsatoria', cycle: 1003 } },
      { tool: 'vabes_workspace_list', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'pulsatoria', path: 'README.md' } },
      { tool: 'vabes_search_knowledge', arguments: { query: 'fixturemarker' } },
    ]);
    // Key and folder come from the same registry record; nothing else names the folder.
    assert.equal(run.spawn.cwd, f.folderOf('pulsatoria'));
    assert.deepEqual(scopeEnv(run.spawn.env), KATUSHA_SCOPE(f));
    const config = JSON.parse(fs.readFileSync(run.spawn.args[run.spawn.args.indexOf('--mcp-config') + 1], 'utf8'));
    assert.deepEqual(config.mcpServers.vabes.env, KATUSHA_SCOPE(f));

    // The summary itself holds its own project and its own cycle, and no other.
    assert.deepEqual(run.result(0).json.projects, [{ key: 'pulsatoria', name: 'Катюша Help' }]);
    assert.deepEqual(run.result(0).json.cycles.map((cycle) => [cycle.project, cycle.number]), [['pulsatoria', 1003]]);
    assert.deepEqual(run.result(0).json.lanes, { running: 0, hold: 0, stopped: 0, waiting: 1, limited: 0, stalled: 0 });
    assert.equal(run.result(1).json.project.name, 'Катюша Help');
    assert.equal(run.result(2).json.tasks.length, 2);
    assert.equal(run.result(3).json.state, 'idle');
    assert.deepEqual(run.result(4).json.entries.map((entry) => entry.name), ['docs', 'README.md']);
    assert.match(run.result(5).json.text, /pulsatoria fixture workspace/);
    const found = JSON.stringify(run.result(6).json ?? run.result(6).text);
    assert.match(found, /pulsatoria-plan\.md/);
    assert.doesNotMatch(found, /vabes-plan\.md|webmoon-plan\.md/);
  } finally { f.cleanup(); }
});

test('the server refuses a project architect every other project: status, tasks, cycles, files', async () => {
  const f = chatFixture();
  try {
    const run = await ask(f, KATUSHA, [
      { tool: 'vabes_board_status', arguments: { project: 'vabes' } },
      { tool: 'vabes_board_status', arguments: { project: 'webmoon' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'webmoon' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'Vabes' } },
      { tool: 'vabes_cycle_status', arguments: { cycle: 8 } },
      { tool: 'vabes_cycle_status', arguments: { project: 'pulsatoria', cycle: 16 } },
      { tool: 'vabes_workspace_list', arguments: { project: 'vabes' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'webmoon', path: 'README.md' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'pulsatoria', path: '../vabes/README.md' } },
    ]);
    for (const index of [0, 1]) {
      assert.equal(run.result(index).json.project, null);
      assert.equal(run.result(index).json.error, NOT_IN_SCOPE);
      assert.deepEqual(run.result(index).json.projects, [{ key: 'pulsatoria', name: 'Катюша Help' }]);
    }
    for (const index of [2, 3]) {
      assert.equal(run.result(index).isError, true);
      assert.equal(run.result(index).json.error, NOT_IN_SCOPE);
      assert.equal(run.result(index).json.tasks, undefined);
    }
    // A cycle of another project is indistinguishable from a cycle that does not exist.
    for (const index of [4, 5]) {
      assert.equal(run.result(index).isError, true);
      assert.deepEqual(run.result(index).json, { error: 'No cycle with this number', cycles: { pulsatoria: [1003] } });
    }
    for (const index of [6, 7]) assert.deepEqual([run.result(index).isError, run.result(index).text], [true, 'project-not-allowed']);
    assert.deepEqual([run.result(8).isError, run.result(8).text], [true, 'invalid-path']);
    // Nothing of another project appears anywhere in what the server returned.
    const everything = run.transcript.calls.map((row) => row.text || '').join('\n');
    assert.doesNotMatch(everything, /Billing|Invoices|WM-1|V-1|Ship the architect chat|Lane-K|vabes fixture|webmoon fixture/);
  } finally { f.cleanup(); }
});

test('a project chat stays its own project whatever is selected: no other key, no other folder', async () => {
  const f = chatFixture();
  try {
    const selections = [['pulsatoria', 'vabes'], ['vabes'], ['ghost', '../vabes', 'PULSATORIA'], []];
    for (const architectProjectKeys of selections) {
      const run = await ask(f, { ...KATUSHA, architectProjectKeys }, [
        { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } },
        { tool: 'vabes_workspace_read_text', arguments: { project: 'pulsatoria', path: 'README.md' } },
        { tool: 'vabes_project_tasks', arguments: { project: 'vabes' } },
      ]);
      const label = JSON.stringify(architectProjectKeys);
      assert.deepEqual(scopeEnv(run.spawn.env), KATUSHA_SCOPE(f), label);
      assert.equal(run.spawn.cwd, f.folderOf('pulsatoria'), label);
      assert.deepEqual([run.result(0).isError, run.result(0).text], [true, 'project-not-allowed'], label);
      assert.match(run.result(1).json.text, /pulsatoria fixture workspace/, label);
      assert.equal(run.result(2).json.error, NOT_IN_SCOPE, label);
    }
  } finally { f.cleanup(); }
});

test('a project chat whose project is not an exact registry key is refused before any CLI starts', async () => {
  const f = chatFixture();
  const started = [];
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    started.push(args);
    return { status: 0, stdout: 'must not run', stderr: '' };
  });
  try {
    // A display name, another letter case, a path and an unknown key are not keys; a missing,
    // null or empty project is not replaced by the global default project either.
    for (const project of ['Катюша Help', 'PULSATORIA', '../pulsatoria', 'ghost', undefined, null, '']) {
      const answer = (await f.brain.handle({
        op: 'chat', context: 'planning', architectProvider: 'claude', lang: 'en', text: 'Check the board.',
        thread: 'project-architect', project, architectProjectKeys: ['vabes', 'pulsatoria'],
      })).data;
      assert.equal(answer.ok, false, String(project));
      assert.equal(answer.error, 'project-not-available', String(project));
    }
    assert.deepEqual(started, []);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
    f.cleanup();
  }
});

test('through the failover executor, the path the live chat takes, the chief keeps the board and a project chat stays bound', async () => {
  // With an MCP host present the chat calls the CLI through vabes-connector-executor, which
  // rebuilds the input for every engine it tries. That path does not forward the chat's settings
  // folder, so the test names it through the environment to stay out of the live installation.
  const f = chatFixture({ mcpHost: { list: () => ({}), refresh: async () => ({}) } });
  const savedOwlDir = process.env.VABES_OWL_DIR;
  process.env.VABES_OWL_DIR = f.dir;
  try {
    const chief = await ask(f, { ...MAIN, architectProjectKeys: ['vabes', 'pulsatoria'] }, [
      { tool: 'vabes_project_tasks', arguments: { project: 'webmoon' } },
    ]);
    assert.equal(scopeEnv(chief.spawn.env).VABES_MCP_STATUS_PROJECTS, '*');
    assert.equal(scopeEnv(chief.spawn.env).VABES_MCP_ALLOWED_PROJECTS, 'vabes,pulsatoria');
    assert.equal(path.dirname(chief.spawn.args[chief.spawn.args.indexOf('--mcp-config') + 1]), path.join(f.dir, 'config'));
    assert.deepEqual(chief.result(0).json.tasks, [{ key: 'WM-1', title: 'Invoices' }]);

    const project = await ask(f, KATUSHA, [
      { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'webmoon' } },
    ]);
    assert.deepEqual(scopeEnv(project.spawn.env), KATUSHA_SCOPE(f));
    assert.equal(project.result(0).json.tasks.length, 2);
    assert.equal(project.result(1).json.error, NOT_IN_SCOPE);
  } finally {
    if (savedOwlDir === undefined) delete process.env.VABES_OWL_DIR; else process.env.VABES_OWL_DIR = savedOwlDir;
    f.cleanup();
  }
});

test('a project folder that disappears after the chat checked it stops the call: no CLI and no MCP start, on either path', async () => {
  for (const viaExecutor of [true, false]) {
    let f;
    // The chat asks for its MCP host after it has checked the folder; the folder goes away there.
    const getMcpHost = () => {
      fs.rmSync(f.folderOf('pulsatoria'), { recursive: true, force: true });
      return viaExecutor ? { list: () => ({}), refresh: async () => ({}) } : null;
    };
    f = chatFixture({ getMcpHost });
    const savedOwlDir = process.env.VABES_OWL_DIR;
    process.env.VABES_OWL_DIR = f.dir;
    const launched = [];
    setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
      if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
      if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
      launched.push({ cmd, cwd: opts.cwd });
      return { status: 0, stdout: 'must not run', stderr: '' };
    });
    try {
      assert.equal(fs.existsSync(f.folderOf('pulsatoria')), true);
      const answer = (await f.brain.handle({
        op: 'chat', context: 'planning', architectProvider: 'claude', lang: 'en', text: 'Check the board.', ...KATUSHA,
      })).data;
      const label = viaExecutor ? 'executor path' : 'direct path';
      assert.equal(fs.existsSync(f.folderOf('pulsatoria')), false, label);
      // The chat itself answers, with the folder as the reason: no engine is tried and blamed.
      assert.deepEqual([answer.ok, answer.error], [false, 'missing-folder'], label + ': ' + JSON.stringify(answer).slice(0, 300));
      assert.match(answer.message, /no longer available/, label);
      assert.equal(fs.existsSync(path.join(f.dir, 'architect-provider-health.json')), false, label);
      assert.deepEqual(launched, [], label);
      // No MCP configuration was written for a scope that must not exist.
      assert.equal(fs.existsSync(path.join(f.dir, 'config')), false, label);
    } finally {
      setPlanningArchitectCliSpawnForTests(null);
      if (savedOwlDir === undefined) delete process.env.VABES_OWL_DIR; else process.env.VABES_OWL_DIR = savedOwlDir;
      f.cleanup();
    }
  }
});

test('the chief architect with a stale selection falls back to its home project and keeps the board', async () => {
  const f = chatFixture();
  try {
    const run = await ask(f, { ...MAIN, architectProjectKeys: ['ghost', 'PULSATORIA', '../webmoon'] }, [
      { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_workspace_list', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } },
    ]);
    assert.equal(scopeEnv(run.spawn.env).VABES_MCP_ALLOWED_PROJECTS, 'vabes');
    assert.equal(scopeEnv(run.spawn.env).VABES_MCP_STATUS_PROJECTS, '*');
    assert.equal(run.spawn.cwd, REPO_ROOT);
    assert.equal(run.result(0).json.tasks.length, 2);
    assert.deepEqual([run.result(1).isError, run.result(1).text], [true, 'project-not-allowed']);
    assert.equal(run.result(2).isError, false);
  } finally { f.cleanup(); }
});

test('the shape of a request cannot make a project chat the chief or slip past the project checks', async () => {
  const f = chatFixture();
  try {
    // A thread that only looks like a thread once it is trimmed, case-folded or turned into a
    // string is refused at the door: it is neither the chief nor anybody's chat, with or without
    // a chat id that belongs to the chief's Claude session.
    const started = [];
    setPlanningArchitectCliSpawnForTests((cmd, args) => {
      if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
      if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
      started.push(args);
      return { status: 0, stdout: JSON.stringify({ type: 'result', result: 'reply', session_id: '22222222-2222-4222-8222-222222222222' }), stderr: '' };
    });
    try {
      const chatId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
      // The chief talks first, so a Claude session exists for this chat id.
      const chief = (await f.brain.handle({ op: 'chat', context: 'planning', architectProvider: 'claude', lang: 'en', text: 'Hello.', ...MAIN, chatId })).data;
      assert.equal(chief.source, 'claude');
      assert.equal(started.length, 1);
      for (const thread of [['architect'], { toString: () => 'architect' }, ' architect', 'Architect', 'architect ', 0, true, '']) {
        for (const body of [{ project: 'pulsatoria' }, { project: 'vabes', chatId }, { project: 'pulsatoria', chatId }]) {
          const answer = (await f.brain.handle({
            op: 'chat', context: 'planning', architectProvider: 'claude', lang: 'en', text: 'Check the board.', thread, architectProjectKeys: ['vabes', 'pulsatoria'], ...body,
          })).data;
          assert.deepEqual([answer.ok, answer.error], [false, 'bad-thread'], JSON.stringify(thread) ?? String(thread));
        }
      }
      // Nothing was started for them: no launch, so no resume of the chief's session either.
      assert.equal(started.length, 1);
    } finally { setPlanningArchitectCliSpawnForTests(null); }

    // A context that is not exactly a planning context is not a planning chat: whatever it
    // starts gets no MCP server and no project scope at all.
    for (const context of [' meta-architect', ['meta-architect'], 'meta-architect ', ['planning']]) {
      const launched = [];
      setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
        if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
        if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
        launched.push({ args, env: opts.env });
        return { status: 0, stdout: 'plain reply', stderr: '' };
      });
      try {
        for (const body of [{}, { project: 'pulsatoria', thread: 'project-architect' }, { thread: 'architect' }]) {
          await f.brain.handle({ op: 'chat', context, architectProvider: 'claude', lang: 'en', text: 'передай архитектору проверить табло и ответить', ...body });
          await f.brain.handle({ op: 'chat', context, architectProvider: 'claude', lang: 'en', text: 'What is on the board?', ...body });
        }
      } finally { setPlanningArchitectCliSpawnForTests(null); }
      for (const run of launched) {
        assert.equal(run.args.includes('--mcp-config'), false, JSON.stringify(context));
        assert.deepEqual(scopeEnv(run.env), { LOOPS_MONITOR_PORT: String(port) }, JSON.stringify(context));
      }
    }
  } finally { f.cleanup(); }
});

test('a project that is named and is not a registry key is refused on every route; no identity keeps the prompt-only fallback off the CLI routes', async () => {
  const f = chatFixture();
  try {
    for (const project of ['ghost', 'PULSATORIA', 'Катюша Help']) {
      const answer = (await f.brain.handle({
        op: 'chat', context: 'planning', architectProvider: 'gemini', lang: 'en', text: 'Check the board.', thread: 'project-architect', project,
      })).data;
      assert.deepEqual([answer.ok, answer.error], [false, 'project-not-available'], project);
    }
    // No project at all on a route that starts no CLI: the old local answer, no refusal, no fetch.
    const local = (await f.brain.handle({
      op: 'chat', context: 'planning', architectProvider: 'gemini', lang: 'ru', text: 'Проверь табло.', thread: 'project-architect',
    })).data;
    assert.equal(local.source, 'local');
    assert.notEqual(local.error, 'project-not-available');
  } finally { f.cleanup(); }
});

test('the scope holds when the client gives the server only the env block of the MCP config', async () => {
  const f = chatFixture();
  process.env.FAKE_CLAUDE_SERVER_ENV = 'declared-only';
  try {
    const servedBefore = await servedByStandin();
    const run = await ask(f, KATUSHA, [
      { tool: 'vabes_board_status' },
      { tool: 'vabes_project_tasks', arguments: { project: 'webmoon' } },
      { tool: 'vabes_workspace_list', arguments: { project: 'vabes' } },
      { tool: 'vabes_workspace_list', arguments: { project: 'pulsatoria' } },
    ]);
    assert.equal(run.transcript.envMode, 'declared-only');
    // The board port travelled in the config too: the isolated board answered, not port 7090.
    assert.equal(await servedByStandin(), servedBefore + 2);
    assert.deepEqual(run.result(0).json.projects, [{ key: 'pulsatoria', name: 'Катюша Help' }]);
    assert.equal(run.result(1).json.error, NOT_IN_SCOPE);
    assert.deepEqual([run.result(2).isError, run.result(2).text], [true, 'project-not-allowed']);
    assert.deepEqual(run.result(3).json.entries.map((entry) => entry.name), ['docs', 'README.md']);
  } finally {
    delete process.env.FAKE_CLAUDE_SERVER_ENV;
    f.cleanup();
  }
});

test('Codex advice route declares a per-call Vabes MCP server; Cursor advice uses isolated workspace MCP', async () => {
  const f = chatFixture();
  try {
    for (const channel of ['codex', 'cursor']) {
      const spawned = [];
      setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
        if (cmd === 'where.exe') return { status: 0, stdout: `C:\\bin\\${channel}.exe`, stderr: '' };
        if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
        spawned.push({ args, env: opts.env, argsList: args });
        return { status: 0, stdout: 'plain reply', stderr: '' };
      });
      try {
        await f.brain.handle({ op: 'chat', context: 'planning', architectProvider: channel, lang: 'en', text: 'Check the board.', ...MAIN });
      } finally { setPlanningArchitectCliSpawnForTests(null); }
      assert.equal(spawned.length, 1, channel);
      const all = spawned[0].argsList.join(' ') + '\n' + String(spawned[0].input || '');
      if (channel === 'codex') {
        assert.match(all, /mcp_servers\.vabes/);
        assert.ok(spawned[0].argsList.includes('--ignore-user-config'));
      } else {
        assert.ok(spawned[0].argsList.includes('--workspace'));
        assert.doesNotMatch(all, /mcp-config|mcp_servers|mcp__vabes|vabes_board_status/i, channel);
        assert.notEqual(spawned[0].env.USERPROFILE, process.env.USERPROFILE);
      }
    }
  } finally { f.cleanup(); }
});
