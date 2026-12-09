import test from 'node:test';
import assert from 'node:assert/strict';
import { readBoardStatus, summarizeBoardStatus, readProjectTasks, summarizeProjectTasks, summarizeCycleStatus } from './vabes-mcp-board-status.mjs';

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

test('connector list keeps every portfolio project and its folder', () => {
  const status = {
    projects: [
      { key: 'vabes', name: 'Vabes', dir: 'D:\\project\\vabes.app', status: null },
      { key: 'luna', name: 'Луна', dir: 'D:\\project\\AI-Assistant-Luna' },
      { key: 'webmoon', name: 'WebMoon', dir: 'D:\\project\\webmoon' },
      { key: 'redhub', name: 'Red Hub', dir: 'D:\\project\\Red-Hub-Pro' },
      { key: 'pulsatoria', name: 'katusha.halp', dir: 'D:\\project\\katusha.halp' },
      { key: 'moon-control', name: 'Moon-control', dir: 'D:\\project\\akvigor.com' },
    ],
    lanes: [],
  };
  const result = summarizeBoardStatus(status, '', { VABES_MCP_ALLOWED_PROJECTS: '*' });
  assert.deepEqual(result.projects.map((p) => p.key), [
    'vabes', 'luna', 'webmoon', 'redhub', 'pulsatoria', 'moon-control',
  ]);
  assert.equal(result.projects.find((p) => p.key === 'luna').dir, 'D:\\project\\AI-Assistant-Luna');
  assert.equal(result.projects.find((p) => p.key === 'vabes').dir, 'D:\\project\\vabes.app');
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
  assert.match(summarizeCycleStatus(fixture, 'vabes', 99).error, /not available/);
  assert.match(summarizeCycleStatus(fixture, 'luna', 17).error, /not available/);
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
