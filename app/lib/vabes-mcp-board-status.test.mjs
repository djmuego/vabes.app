import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readBoardStatus, summarizeBoardStatus, readProjectTasks, summarizeProjectTasks, summarizeCycleStatus,
  workProjectAllowed, statusProjectAllowed, parseMcpStatusProjectArg,
} from './vabes-mcp-board-status.mjs';

const sample = {
  version: '7.3.1',
  secret: 'must-not-leak',
  projects: [{ key: 'vabes', name: 'Vabes', status: {
    goal: 'Stable agent cycles', blocker: 'Connector review', nextStep: 'Verify MCP',
    pipeline: { inReview: 2 }, queue: { ready: 1 }, secret: 'private prompt',
  } }],
  lanes: [{ n: 17, key: 'vabes', role: 'review', state: 'stopped', waiting: 'owner', secret: 'private log' }],
  mcp: { enabled: true, secret: 'private config' },
  logs: ['private log'],
};

test('board status exposes useful project facts without raw config or logs', () => {
  const result = summarizeBoardStatus(sample, 'vabes');
  assert.equal(result.project.goal, 'Stable agent cycles');
  assert.equal(result.project.lanes[0].state, 'stopped');
  assert.doesNotMatch(JSON.stringify(result), /must-not-leak|private prompt|private log|private config/);
});

test('board status lists projects and aggregate lane states without selecting a project', () => {
  const result = summarizeBoardStatus(sample);
  assert.deepEqual(result.projects, [{ key: 'vabes', name: 'Vabes' }]);
  assert.deepEqual(result.lanes, { running: 0, hold: 0, stopped: 1, waiting: 0, limited: 0, stalled: 0 });
  assert.equal(result.mcpEnabled, true);
});

test('board totals distinguish active, waiting, limited and stalled lanes within scope', () => {
  const status = {
    ...sample,
    projects: [...sample.projects, { key: 'luna', name: 'Луна' }],
    lanes: [
      { n: 17, key: 'vabes', state: 'working' },
      { n: 18, key: 'vabes', state: 'running' },
      { n: 19, key: 'vabes', state: 'idle', inIteration: true },
      { n: 20, key: 'vabes', state: 'stopped', inIteration: true },
      { n: 21, key: 'vabes', state: 'hold' },
      { n: 22, key: 'vabes', state: 'pause' },
      { n: 23, key: 'vabes', state: 'cap' },
      { n: 24, key: 'vabes', state: 'stuck' },
      { n: 1, key: 'luna', state: 'working' },
      { n: 2, key: 'luna', state: 'idle' },
      { n: 3, key: 'luna', state: 'stuck' },
    ],
  };
  const result = summarizeBoardStatus(status, '', { VABES_MCP_ALLOWED_PROJECTS: 'vabes' });
  assert.deepEqual(result.lanes, { running: 2, hold: 1, stopped: 1, waiting: 2, limited: 1, stalled: 1 });
});

test('project scope hides other projects unless explicitly included', () => {
  const extended = {
    ...sample,
    projects: [...sample.projects, { key: 'luna', name: 'Луна', status: {} }],
    lanes: [...sample.lanes, { n: 1, key: 'luna', state: 'running' }],
  };
  const defaultView = summarizeBoardStatus(extended);
  assert.deepEqual(defaultView.projects.map((p) => p.key), ['vabes']);
  assert.equal(defaultView.lanes.running, 0);
  assert.match(summarizeBoardStatus(extended, 'luna').error, /not available/);
  const broadView = summarizeBoardStatus(extended, 'luna', { VABES_MCP_ALLOWED_PROJECTS: 'vabes,luna' });
  assert.equal(broadView.project.key, 'luna');
});

const portfolio = {
  projects: [
    { key: 'vabes', name: 'Vabes', status: {} },
    { key: 'webmoon', name: 'WebMoon', status: {} },
    { key: 'pulsatoria', name: 'Катюша Help', status: {} },
    { key: 'luna', name: 'Луна', status: {} },
    { key: 'redhub', name: 'Red Hub', status: {} },
  ],
  lanes: [
    { n: 8, key: 'webmoon', lane: 'WM-8', role: 'code', vendor: 'cursor', state: 'working' },
    { n: 17, key: 'vabes', lane: 'V-17', role: 'review', vendor: 'codex', state: 'stopped' },
    { n: 1000, key: 'pulsatoria', lane: 'P-1000', role: 'plan', vendor: 'claude', state: 'idle' },
  ],
};

test('status scope star lists all fixture projects; default work scope stays narrow', () => {
  const star = summarizeBoardStatus(portfolio, '', {
    VABES_MCP_STATUS_PROJECTS: '*',
    VABES_MCP_ALLOWED_PROJECTS: 'vabes',
  });
  assert.equal(star.projects.length, 5);
  assert.equal(star.cycles.length, 3);
  const legacy = summarizeBoardStatus(portfolio, '', { VABES_MCP_ALLOWED_PROJECTS: 'vabes' });
  assert.equal(legacy.projects.length, 1);
  assert.equal(legacy.cycles.length, 1);
  assert.equal(legacy.cycles[0].number, 17);
});

const portfolioCycleRows = [
  { project: 'pulsatoria', number: 1000, name: 'P-1000', role: 'plan', vendor: 'claude', state: 'idle' },
  { project: 'vabes', number: 17, name: 'V-17', role: 'review', vendor: 'codex', state: 'stopped' },
  { project: 'webmoon', number: 8, name: 'WM-8', role: 'code', vendor: 'cursor', state: 'working' },
];

test('cycle catalog uses project names, omits paths, and sorts', () => {
  const view = summarizeBoardStatus(portfolio, '', { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.deepEqual(view.cycles.map((c) => [c.project, c.number]), [
    ['pulsatoria', 1000], ['vabes', 17], ['webmoon', 8],
  ]);
  assert.deepEqual(view.cycles, portfolioCycleRows);
  assert.equal(view.projects.find((p) => p.key === 'pulsatoria').name, 'Катюша Help');
  const blob = JSON.stringify(view);
  assert.doesNotMatch(blob, /launcher|\\\\|\/home\/|do-not-return|secret-log/i);
});

test('cycle catalog sorts same-project rows by cycle number', () => {
  const messy = {
    projects: [{ key: 'webmoon', name: 'WebMoon', status: {} }],
    lanes: [
      { n: 3, key: 'webmoon', lane: 'WM-3', role: 'code', vendor: 'cursor', state: 'idle' },
      { n: 1, key: 'webmoon', lane: 'WM-1', role: 'code', vendor: 'cursor', state: 'idle' },
      { n: 2, key: 'webmoon', lane: 'WM-2', role: 'code', vendor: 'cursor', state: 'idle' },
    ],
  };
  const view = summarizeBoardStatus(messy, '', { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.deepEqual(view.cycles.map((c) => c.number), [1, 2, 3]);
  const miss = summarizeCycleStatus(messy, '', 99, { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.deepEqual(miss.cycles.webmoon, [1, 2, 3]);
});

test('cycle by number without project; wrong project hint adds note', () => {
  const ok = summarizeCycleStatus(portfolio, '', 8, { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(ok.project, 'webmoon');
  assert.equal(ok.number, 8);
  assert.equal(ok.note, undefined);
  const hint = summarizeCycleStatus(portfolio, 'vabes', 8, { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(hint.note, 'Cycle belongs to project webmoon');
  assert.equal(hint.project, 'webmoon');
});

test('unknown cycle returns catalog; case-insensitive project keys', () => {
  const miss = summarizeCycleStatus(portfolio, '', 99, { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(miss.error, 'No cycle with this number');
  assert.deepEqual(miss.cycles.webmoon, [8]);
  const byCase = summarizeBoardStatus(portfolio, 'WebMoon', { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(byCase.project.key, 'webmoon');
});

test('status list scope hides foreign cycles like missing numbers', () => {
  const env = { VABES_MCP_STATUS_PROJECTS: 'vabes' };
  const hidden = summarizeCycleStatus(portfolio, '', 8, env);
  const missing = summarizeCycleStatus(portfolio, '', 99, env);
  assert.equal(hidden.error, 'No cycle with this number');
  assert.deepEqual(hidden, missing);
  assert.deepEqual(hidden.cycles, { vabes: [17] });
});

test('work scope helpers ignore status scope variable', () => {
  const env = { VABES_MCP_STATUS_PROJECTS: '*', VABES_MCP_ALLOWED_PROJECTS: 'vabes' };
  assert.equal(statusProjectAllowed('webmoon', env), true);
  assert.equal(workProjectAllowed('webmoon', env), false);
});

test('board status fetches only loopback and reports HTTP failures', async () => {
  let url = '';
  const ok = await readBoardStatus('vabes', {
    env: { LOOPS_MONITOR_PORT: '7091' },
    fetchImpl: async (target) => {
      url = target;
      return { ok: true, json: async () => sample };
    },
  });
  assert.equal(url, 'http://127.0.0.1:7091/api/status');
  assert.equal(ok.project.key, 'vabes');
  await assert.rejects(readBoardStatus('', {
    fetchImpl: async () => ({ ok: false, status: 503 }),
  }), /503/);
});

test('project tasks answer uses the board project name, not the key', () => {
  const withTasks = {
    ...portfolio,
    projects: portfolio.projects.map((p) => (p.key === 'pulsatoria'
      ? { ...p, status: { tasks: { 'T-1': 'Help task' } } }
      : { ...p, status: {} })),
  };
  const env = { VABES_MCP_STATUS_PROJECTS: '*' };
  const result = summarizeProjectTasks(withTasks, 'pulsatoria', env);
  assert.deepEqual(result.project, { key: 'pulsatoria', name: 'Катюша Help' });
  assert.equal(result.tasks[0].title, 'Help task');
});

test('project tasks are bounded, scoped, and exclude raw status', async () => {
  const fixture = { ...sample, projects: [{ ...sample.projects[0], status: {
    ...sample.projects[0].status,
    tasks: { 'TASK-1': 'Ship project plan', 'TASK-2': { title: 'Review module', status: 'ready', secret: 'do-not-return' } },
  } }] };
  const result = summarizeProjectTasks(fixture, 'vabes');
  assert.equal(result.total, 2);
  assert.equal(result.tasks[1].status, 'ready');
  assert.doesNotMatch(JSON.stringify(result), /do-not-return/);
  assert.match(summarizeProjectTasks(fixture, 'luna').error, /not available/);
  const fetched = await readProjectTasks('vabes', { fetchImpl: async () => ({ ok: true, json: async () => fixture }) });
  assert.equal(fetched.tasks[0].key, 'TASK-1');
});

test('cycle detail is scoped and excludes raw logs and recent history', () => {
  const fixture = { ...sample, lanes: [{ ...sample.lanes[0], model: 'codex', power: 'on',
    lastResult: { type: 'GO', item: 'TASK-1', text: 'Completed', raw: 'do-not-return' },
    recent: ['private'],
  }] };
  const result = summarizeCycleStatus(fixture, 'vabes', 17);
  assert.equal(result.model, 'codex');
  assert.equal(result.lastResult.item, 'TASK-1');
  assert.doesNotMatch(JSON.stringify(result), /do-not-return|private/);
  assert.equal(summarizeCycleStatus(fixture, 'vabes', 99).error, 'No cycle with this number');
  const wrongProject = summarizeCycleStatus(fixture, 'luna', 17);
  assert.equal(wrongProject.project, 'vabes');
  assert.match(wrongProject.note, /belongs to project/);
});

const CYCLE_ROW_KEYS = new Set(['project', 'number', 'name', 'role', 'vendor', 'state']);

test('unknown-cycle suggestions cap at 200 numbers total', () => {
  const many = {
    projects: [{ key: 'vabes', name: 'Vabes', status: {} }],
    lanes: Array.from({ length: 201 }, (_, i) => ({ n: i + 1, key: 'vabes', lane: `V-${i + 1}`, state: 'idle' })),
  };
  const miss = summarizeCycleStatus(many, '', 999, { VABES_MCP_STATUS_PROJECTS: '*' });
  const listed = Object.values(miss.cycles).flat();
  assert.equal(listed.length, 200);
  assert.equal(miss.cyclesTruncated, true);
});

test('cycle catalog caps at 200 rows with truncation flag and exact allowed fields', () => {
  const many = {
    projects: [{ key: 'vabes', name: 'Vabes', status: {} }],
    lanes: Array.from({ length: 205 }, (_, i) => ({
      n: i + 1, key: 'vabes', lane: `V-${i + 1}`, role: 'r', vendor: 'v', state: 'idle',
    })),
  };
  const view = summarizeBoardStatus(many, '', { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(view.cycles.length, 200);
  assert.equal(view.cyclesTruncated, true);
  for (const row of view.cycles) {
    assert.deepEqual(new Set(Object.keys(row)), CYCLE_ROW_KEYS);
  }
  const blob = JSON.stringify(view);
  assert.doesNotMatch(blob, /launcher|configuration|\\\\scripts/i);
});

test('multi-cycle portfolio lists every scoped cycle and forbids stray fields', () => {
  const rich = {
    ...portfolio,
    lanes: [
      ...portfolio.lanes,
      { n: 2, key: 'webmoon', lane: 'WM-2', role: 'code', vendor: 'cursor', state: 'working' },
      { n: 3, key: 'luna', lane: 'L-3', role: 'plan', vendor: 'claude', state: 'idle' },
    ],
  };
  const view = summarizeBoardStatus(rich, '', { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(view.cycles.length, 5);
  assert.deepEqual(view.cycles.map((c) => [c.project, c.number]), [
    ['luna', 3], ['pulsatoria', 1000], ['vabes', 17], ['webmoon', 2], ['webmoon', 8],
  ]);
  for (const row of view.cycles) {
    assert.deepEqual(new Set(Object.keys(row)), CYCLE_ROW_KEYS);
  }
});

test('out-of-scope errors include project keys and names; keys are trimmed', () => {
  const env = { VABES_MCP_STATUS_PROJECTS: 'vabes' };
  const boardErr = summarizeBoardStatus(portfolio, 'webmoon', env);
  assert.match(boardErr.error, /not available/);
  assert.equal(boardErr.projects.length, 1);
  assert.deepEqual(boardErr.projects[0], { key: 'vabes', name: 'Vabes' });
  const taskErr = summarizeProjectTasks(portfolio, 'webmoon', env);
  assert.deepEqual(taskErr.projects, [{ key: 'vabes', name: 'Vabes' }]);
  const paddedBoard = summarizeBoardStatus(portfolio, '  WebMoon  ', { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(paddedBoard.project.key, 'webmoon');
  assert.ok(summarizeProjectTasks(portfolio, '  webmoon  ', { VABES_MCP_STATUS_PROJECTS: '*' }).project);
  const paddedCycle = summarizeCycleStatus(portfolio, '  WebMoon  ', 8, { VABES_MCP_STATUS_PROJECTS: '*' });
  assert.equal(paddedCycle.project, 'webmoon');
});

test('MCP status project arg trims padding and rejects malformed keys', () => {
  assert.equal(parseMcpStatusProjectArg('  WebMoon  '), 'webmoon');
  assert.equal(parseMcpStatusProjectArg('', { optional: true }), '');
  assert.equal(parseMcpStatusProjectArg('../escape'), null);
  assert.equal(parseMcpStatusProjectArg('   '), null);
});

test('cycle detail does not report a stale open log as an active iteration', () => {
  const candidates = [
    { state: 'stopped', procAlive: false, expected: false },
    { state: 'hold', expected: false },
    { state: 'working', procAlive: true, expected: true },
    { state: 'stuck', procAlive: true, expected: true },
    { state: 'working', procAlive: false, expected: false },
  ];
  for (const { expected, ...lane } of candidates) {
    const fixture = { ...sample, lanes: [{ ...sample.lanes[0], ...lane, inIteration: true }] };
    const result = summarizeCycleStatus(fixture, 'vabes', 17);
    assert.equal(result.state, lane.state);
    assert.equal(result.inIteration, expected, lane.state);
  }
});
