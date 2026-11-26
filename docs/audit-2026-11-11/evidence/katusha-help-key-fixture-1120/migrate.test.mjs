import assert from 'node:assert/strict';
import test from 'node:test';
import { readProjectTasks, summarizeBoardStatus } from '../../../../app/lib/vabes-mcp-board-status.mjs';
import { migrateFixture, targetKey } from './migrate.mjs';

const seed = {
  lanes: {
    projects: { pulsatoria: { name: 'katusha.halp', statusFile: 'D:/project/katusha.halp/.dispatch/status.json' }, vabes: { name: 'Vabes' } },
    lanes: [
      ...[14, 15, 19, 20].map(n => ({
        n, key: 'pulsatoria', project: 'katusha.halp', dir: `D:/project/katusha.halp/tools/lane-${n}`,
      })),
      { n: 16, key: 'vabes', project: 'Vabes', dir: 'D:/project/vabes.app/tools/loop' },
    ],
  },
  chats: ['pulsatoria', 'katusha.halp'].map((project, index) => ({
    project, thread: `thread-${index}`, messages: [{ role: 'user', text: 'Keep the original message' }],
  })),
  uiSettings: {
    'project.key': 'katusha.halp',
    'chats.project.key': 'pulsatoria',
    'tb6.chats.project.appearance.v1.katusha.halp': '{"icon":"05-evi","color":"default"}',
  },
  mcpEnv: { VABES_MCP_ALLOWED_PROJECTS: 'pulsatoria', VABES_MCP_WORKSPACE_PROJECT: 'katusha.halp' },
  userRegistry: { version: 1, projects: [], cycles: [] },
};

test('replace the actual registry key, and retain every cycle number and physical path', () => {
  const before = structuredClone(seed);
  const after = migrateFixture(before);
  assert.equal(Object.hasOwn(after.lanes.projects, 'pulsatoria'), false);
  assert.deepEqual(after.lanes.projects[targetKey], { ...before.lanes.projects.pulsatoria, name: 'Катюша Help' });
  const katusha = after.lanes.lanes.filter(lane => lane.key === targetKey);
  assert.deepEqual(katusha.map(lane => lane.n), [14, 15, 19, 20]);
  assert.deepEqual(katusha.map(lane => lane.dir), before.lanes.lanes.slice(0, 4).map(lane => lane.dir));
  assert.deepEqual(after.lanes.lanes[4], before.lanes.lanes[4]);
  assert.deepEqual(before, seed);
});

test('preserve chats, history, and unrelated appearance settings', () => {
  const before = structuredClone(seed);
  before.uiSettings['tb6.chats.project.appearance.v1.other-katusha.halp'] = 'unrelated';
  before.userRegistry.cycles = [{ n: 1004, project: 'pulsatoria' }, { n: 1005, project: 'webmoon' }];
  const after = migrateFixture(before);
  assert.deepEqual(after.chats, before.chats.map(chat => ({ ...chat, project: targetKey })));
  assert.equal(after.uiSettings['project.key'], targetKey);
  assert.equal(after.uiSettings['chats.project.key'], targetKey);
  assert.equal(after.uiSettings['tb6.chats.project.appearance.v1.katusha-help'], before.uiSettings['tb6.chats.project.appearance.v1.katusha.halp']);
  assert.equal(after.uiSettings['tb6.chats.project.appearance.v1.other-katusha.halp'], 'unrelated');
  assert.deepEqual(after.userRegistry.cycles, [{ n: 1004, project: targetKey }, { n: 1005, project: 'webmoon' }]);
});

test('real MCP reader sees the migrated fixture and preserves its scope boundary', async () => {
  const before = structuredClone(seed);
  before.mcpEnv.VABES_MCP_ALLOWED_PROJECTS = 'pulsatoria';
  const { lanes, mcpEnv } = migrateFixture(before);
  const status = {
    lanes: lanes.lanes,
    projects: [
      { key: targetKey, name: lanes.projects[targetKey].name, status: { tasks: { demo: { title: 'Fixture task', status: 'ready' } } } },
      { key: 'webmoon', name: 'WebMoon', status: { tasks: {} } },
    ],
  };
  const fetchImpl = async () => Response.json(status);
  assert.deepEqual(summarizeBoardStatus(status, '', mcpEnv).projects.map(p => p.key), [targetKey]);
  const own = await readProjectTasks(targetKey, { env: mcpEnv, fetchImpl });
  assert.equal(own.error, undefined);
  assert.equal(own.tasks.length, 1);
  for (const key of ['webmoon', 'pulsatoria']) {
    const foreign = await readProjectTasks(key, { env: mcpEnv, fetchImpl });
    assert.equal(foreign.error, 'Project is not available in this connector scope');
  }
});

test('reject an occupied registry key and conflicting appearance values without touching inputs', () => {
  const occupied = structuredClone(seed);
  occupied.lanes.projects[targetKey] = { name: 'Existing project' };
  assert.throws(() => migrateFixture(occupied), /no target entry/);
  const collision = structuredClone(seed);
  collision.uiSettings['tb6.chats.project.appearance.v1.katusha-help'] = 'different';
  const previous = structuredClone(collision);
  assert.throws(() => migrateFixture(collision), /conflicting.*appearance/);
  assert.deepEqual(collision, previous);
});
