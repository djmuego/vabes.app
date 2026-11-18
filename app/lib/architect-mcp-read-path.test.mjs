// End-to-end read path of the architect chat through the Claude route, without a provider:
// owl-brain chat -> planning-architect-cli (real arguments, MCP config and child environment)
// -> fake Claude CLI (a real MCP client) -> the real Vabes MCP stdio server -> an isolated
// stand-in for the monitor's /api/status. Every assertion is on a tool call that really ran.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createOwlBrain } from '../owl-brain.mjs';
import { setPlanningArchitectCliSpawnForTests } from './planning-architect-cli.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(here, '..', '..');
const FAKE_CLAUDE = path.join(here, 'fixtures', 'mcp-read-path', 'fake-claude.mjs');
const STANDIN = path.join(here, 'fixtures', 'mcp-read-path', 'status-standin.mjs');

// Katusha Help keeps its stable registry key `pulsatoria`; the name comes from the board.
const PROJECTS = [
  { key: 'vabes', name: 'Vabes' },
  { key: 'pulsatoria', name: 'Катюша Help' },
  { key: 'webmoon', name: 'WebMoon' },
];
const SNAPSHOT = {
  version: '7.9.9-fixture',
  mcp: { enabled: true },
  projects: [
    { key: 'vabes', name: 'Vabes', status: { goal: 'Ship the architect chat', blocker: '', nextStep: 'Review', pipeline: null, tasks: { 'V-1': { title: 'Read path', status: 'ready' } }, queue: null } },
    { key: 'pulsatoria', name: 'Катюша Help', status: { goal: 'Help desk pilot', blocker: 'Waiting for review', nextStep: 'Module 2', pipeline: null, tasks: { 'KH-1': { title: 'Ticket intake', status: 'done' }, 'KH-2': { title: 'Reply drafts', status: 'ready' } }, queue: { ready: 1 } } },
    { key: 'webmoon', name: 'WebMoon', status: { goal: 'Billing', blocker: '', nextStep: '', pipeline: null, tasks: { 'WM-1': 'Invoices' }, queue: null } },
  ],
  lanes: [
    { n: 16, key: 'vabes', lane: 'Lane-K', role: 'implement', vendor: 'cursor', state: 'working', model: 'composer', power: 'on', inIteration: true, waiting: '', lastResult: { type: 'READY', item: 'V-1', text: 'done' }, dir: 'X:\\never\\shown', launcher: 'never-shown.ps1' },
    { n: 1003, key: 'pulsatoria', lane: 'Eva', role: 'architect', vendor: 'claude', state: 'idle', model: 'opus', power: 'on', inIteration: false, waiting: 'review', lastResult: { type: 'PLAN', item: 'KH-2', text: 'plan written' }, dir: 'X:\\never\\shown', launcher: 'never-shown.ps1' },
    { n: 8, key: 'webmoon', lane: 'Codex', role: 'implement', vendor: 'codex', state: 'stopped', model: 'gpt', power: 'off', inIteration: false, waiting: '', lastResult: null },
  ],
};

let standin;
let port;
let snapshotFile;
let savedPort;

before(async () => {
  snapshotFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-read-')), 'status.json');
  fs.writeFileSync(snapshotFile, JSON.stringify(SNAPSHOT));
  standin = spawn(process.execPath, [STANDIN, snapshotFile], { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
  port = await new Promise((resolve, reject) => {
    standin.once('error', reject);
    standin.stdout.once('data', (chunk) => resolve(Number(String(chunk).match(/PORT (\d+)/)?.[1])));
  });
  assert.ok(port > 0);
  savedPort = process.env.LOOPS_MONITOR_PORT;
  // The adapter copies the monitor's environment to the CLI child; the isolated board lives here.
  process.env.LOOPS_MONITOR_PORT = String(port);
});

after(() => {
  setPlanningArchitectCliSpawnForTests(null);
  if (savedPort === undefined) delete process.env.LOOPS_MONITOR_PORT; else process.env.LOOPS_MONITOR_PORT = savedPort;
  delete process.env.FAKE_CLAUDE_SERVER_ENV;
  standin?.kill();
  fs.rmSync(path.dirname(snapshotFile), { recursive: true, force: true });
});

/** A brain with its own settings folder and project folders; nothing of the live installation. */
function chatFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-chat-'));
  const folders = PROJECTS.map((project) => {
    const folder = path.join(dir, 'repos', project.key);
    fs.mkdirSync(path.join(folder, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'README.md'), `# ${project.key} fixture workspace\n`);
    fs.writeFileSync(path.join(folder, 'docs', `${project.key}-plan.md`), `# Plan of ${project.key}\n\nfixturemarker-${project.key}\n`);
    return { key: project.key, folder };
  });
  fs.writeFileSync(path.join(dir, 'owl.json'), JSON.stringify({
    licenseActive: true,
    planning: { architectChannel: 'claude' },
    reasoning: { channel: 'claude', enabled: { cursor: true, codex: true, claude: true, gemini: false, deepseek: false } },
  }));
  const brain = createOwlBrain({
    dir, env: {}, fetch: async (url) => { throw new Error('unexpected fetch ' + url); },
    getStatus: () => SNAPSHOT, projects: () => PROJECTS, projectFolders: () => folders,
    forward: () => null, readCommands: () => [], log: () => {},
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

const READ_TOOLS = [
  'vabes_connection_check', 'vabes_board_status', 'vabes_project_tasks', 'vabes_cycle_status',
  'vabes_workspace_list', 'vabes_workspace_read_text', 'vabes_search_knowledge', 'vabes_read_knowledge',
];
const scopeEnv = (env) => Object.fromEntries(Object.entries(env).filter(([key]) => /^VABES_MCP_|^LOOPS_MONITOR_PORT$/.test(key)));
const servedByStandin = async () => (await (await fetch(`http://127.0.0.1:${port}/__served`)).json()).served;
const withSnapshot = async (snapshot, run) => {
  fs.writeFileSync(snapshotFile, snapshot === null ? '' : JSON.stringify(snapshot));
  try { return await run(); } finally { fs.writeFileSync(snapshotFile, JSON.stringify(SNAPSHOT)); }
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
    const config = path.join(f.dir, 'config', 'architect-mcp.json');
    assert.deepEqual(run.spawn.args, [
      '--restricted', '--permission-prompts', 'none', '--strict-mcp-config', '--mcp-config', config,
      '--allowedTools', READ_TOOLS.map((name) => 'mcp__vabes__' + name).join(','),
    ]);
    assert.deepEqual(JSON.parse(fs.readFileSync(config, 'utf8')), {
      mcpServers: { vabes: { command: process.execPath, args: [path.join(REPO_ROOT, 'app', 'lib', 'vabes-mcp-builtin-server.mjs')] } },
    });
    assert.equal(run.spawn.cwd, REPO_ROOT);
    assert.deepEqual(scopeEnv(run.spawn.env), {
      LOOPS_MONITOR_PORT: String(port),
      VABES_MCP_ALLOWED_PROJECTS: 'vabes,pulsatoria',
      VABES_MCP_STATUS_PROJECTS: '*',
      VABES_MCP_KNOWLEDGE_ROOT: REPO_ROOT,
    });

    // What really ran: the one configured server, its tools, and each call's own result.
    assert.deepEqual(Object.keys(run.transcript.servers), ['vabes']);
    assert.equal(run.transcript.servers.vabes.info.name, 'vabes-local');
    assert.deepEqual([...run.transcript.servers.vabes.tools].sort(), [...READ_TOOLS, 'vabes_project_note'].sort());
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

test('the Katusha Help project architect reads its own status, tasks and cycle from its own folder', async () => {
  const f = chatFixture();
  try {
    const run = await ask(f, KATUSHA, [
      { tool: 'vabes_board_status', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_project_tasks', arguments: { project: 'pulsatoria' } },
      { tool: 'vabes_cycle_status', arguments: { project: 'pulsatoria', cycle: 1003 } },
      { tool: 'vabes_workspace_list', arguments: { project: 'vabes' } },
      { tool: 'vabes_workspace_read_text', arguments: { project: 'webmoon', path: 'README.md' } },
      { tool: 'vabes_search_knowledge', arguments: { query: 'fixturemarker' } },
    ]);
    // The working folder comes from the registry record of the key, not from a name or the model.
    assert.equal(run.spawn.cwd, f.folderOf('pulsatoria'));
    assert.deepEqual(scopeEnv(run.spawn.env), {
      LOOPS_MONITOR_PORT: String(port),
      VABES_MCP_ALLOWED_PROJECTS: 'pulsatoria',
      VABES_MCP_STATUS_PROJECTS: '*',
      VABES_MCP_KNOWLEDGE_ROOT: f.folderOf('pulsatoria'),
    });
    assert.equal(run.result(0).json.project.name, 'Катюша Help');
    assert.equal(run.result(1).json.tasks.length, 2);
    assert.equal(run.result(2).json.state, 'idle');
    // Files of other projects are refused.
    for (const index of [3, 4]) assert.deepEqual([run.result(index).isError, run.result(index).text], [true, 'project-not-allowed']);
    // Knowledge search runs in its own folder only.
    const found = JSON.stringify(run.result(5).json ?? run.result(5).text);
    assert.match(found, /pulsatoria-plan\.md/);
    assert.doesNotMatch(found, /vabes-plan\.md|webmoon-plan\.md/);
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

// --- Contracts the assignment requires that the adapter at this revision does not meet.
// They are `todo`: each one runs, shows the present behaviour in its failure, and does not fail the suite.

test('contract: a project architect reads the status of its own project only',
  { todo: 'VABES_MCP_STATUS_PROJECTS is "*" for every architect chat (ARCH-SCOPE-1, wish W206); owner decision needed' }, async () => {
    const f = chatFixture();
    try {
      const run = await ask(f, KATUSHA, [
        { tool: 'vabes_project_tasks', arguments: { project: 'webmoon' } },
        { tool: 'vabes_board_status' },
      ]);
      assert.equal(run.result(0).isError, true);
      assert.deepEqual(run.result(1).json.projects.map((p) => p.key), ['pulsatoria']);
    } finally { f.cleanup(); }
  });

test('contract: a project architect can list and read the files of its own project',
  { todo: 'the adapter never sets VABES_MCP_WORKSPACE_PROJECT, so the file tools stay bound to the key "vabes"' }, async () => {
    const f = chatFixture();
    try {
      const run = await ask(f, KATUSHA, [
        { tool: 'vabes_workspace_list', arguments: { project: 'pulsatoria' } },
        { tool: 'vabes_workspace_read_text', arguments: { project: 'pulsatoria', path: 'README.md' } },
      ]);
      assert.equal(run.result(0).isError, false, run.result(0).text);
      assert.match(run.result(1).json.text, /pulsatoria fixture workspace/);
    } finally { f.cleanup(); }
  });

test('contract: a project key never serves the folder of another project',
  { todo: 'with several projects selected in a project chat the folder is the first key\'s and the file tools answer for "vabes"' }, async () => {
    const f = chatFixture();
    try {
      const run = await ask(f, { ...KATUSHA, architectProjectKeys: ['pulsatoria', 'vabes'] }, [
        { tool: 'vabes_workspace_read_text', arguments: { project: 'vabes', path: 'README.md' } },
      ]);
      // Either the Vabes folder is read under the key "vabes", or the call is refused.
      if (!run.result(0).isError) assert.doesNotMatch(run.result(0).json.text, /pulsatoria fixture workspace/);
    } finally { f.cleanup(); }
  });

test('contract: a stale or invalid project selection never moves the chat to another project',
  { todo: 'resolveArchitectProjectScope falls back to the first project of the list when no selected key is known' }, async () => {
    const f = chatFixture();
    try {
      const run = await ask(f, { ...KATUSHA, architectProjectKeys: ['ghost', '../vabes', 'PULSATORIA'] }, [
        { tool: 'vabes_connection_check' },
      ]);
      assert.equal(scopeEnv(run.spawn.env).VABES_MCP_ALLOWED_PROJECTS, 'pulsatoria');
      assert.equal(run.spawn.cwd, f.folderOf('pulsatoria'));
    } finally { f.cleanup(); }
  });

test('contract: the scope reaches the server even when the client passes only the env block of the MCP config',
  { todo: 'scope and board port travel in the CLI process environment; whether Claude Code hands that to a stdio server is not documented' }, async () => {
    const f = chatFixture();
    process.env.FAKE_CLAUDE_SERVER_ENV = 'declared-only';
    try {
      // File tools only: with no port in its environment the server would look for the live board.
      const run = await ask(f, KATUSHA, [{ tool: 'vabes_workspace_list', arguments: { project: 'vabes' } }]);
      assert.equal(run.transcript.envMode, 'declared-only');
      assert.deepEqual([run.result(0).isError, run.result(0).text], [true, 'project-not-allowed']);
    } finally {
      delete process.env.FAKE_CLAUDE_SERVER_ENV;
      f.cleanup();
    }
  });


test('Codex and Cursor routes start without any MCP server at this revision: the read path is Claude-only', async () => {
  const f = chatFixture();
  try {
    for (const channel of ['codex', 'cursor']) {
      const spawned = [];
      setPlanningArchitectCliSpawnForTests((cmd, args, opts) => {
        if (cmd === 'where.exe') return { status: 0, stdout: `C:\bin\${channel}.exe`, stderr: '' };
        if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
        spawned.push({ args, input: String(opts.input || '') });
        return { status: 0, stdout: 'plain reply', stderr: '' };
      });
      try {
        await f.brain.handle({ op: 'chat', context: 'planning', architectProvider: channel, lang: 'en', text: 'Check the board.', ...MAIN });
      } finally { setPlanningArchitectCliSpawnForTests(null); }
      assert.equal(spawned.length, 1, channel);
      const all = spawned[0].args.join(' ') + '\n' + spawned[0].input;
      assert.doesNotMatch(all, /mcp-config|mcp_servers|mcp__vabes|vabes_board_status/i, channel);
    }
  } finally { f.cleanup(); }
});
