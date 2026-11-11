import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAgentInstanceLabels,
  buildPlanningChatThreads,
  filterPlanningSavedThreads,
  planningThreadListLabel,
  planningThreadsMetaForStorage,
  projectAgentChatThreads,
  renderPlanningChatRailHTML,
  renderPlanningChatContextMenuHTML,
} from './planning-chat-threads.mjs';
import { PROJECT_ARCHITECT_THREAD_ID } from './planning-compose-options.mjs';

const esc = (s) => String(s);

test('planning chat rail shows architect as active with avatar nick', () => {
  const threads = buildPlanningChatThreads({
    language: 'ru',
    lanes: [{ n: 57, letter: 'O', lane: 'Architect', power: 'on', state: 'working', role: 'architect' }],
    planningBusy: false,
    activeThreadId: 'architect',
  });
  const html = renderPlanningChatRailHTML(esc, 'ru', threads, 'architect');
  assert.match(html, /data-planning-chats/);
  assert.match(html, /ppl-planning-chat-item--on/);
  assert.match(html, /data-hero-id="01-vabes"/);
  assert.match(html, /Vabes/);
  assert.match(html, /ppl-planning-chat-item--orchestrator/);
});

test('duplicate hero threads get numbered labels with same heroId skin', () => {
  const threads = applyAgentInstanceLabels(
    [
      { id: 'a', heroId: '01-vabes', nickname: '' },
      { id: 'b', heroId: '01-vabes', nickname: '' },
    ],
    'ru',
  );
  assert.equal(threads[0].nickname, 'Vabes 1');
  assert.equal(threads[1].nickname, 'Vabes 2');
});

test('context menu lists pin rename archive delete', () => {
  const menu = renderPlanningChatContextMenuHTML(esc, 'ru');
  assert.match(menu, /data-chat-menu-act="pin"/);
  assert.match(menu, /data-chat-menu-act="rename"/);
  assert.match(menu, /data-chat-menu-act="archive"/);
  assert.match(menu, /data-chat-menu-act="delete"/);
});

test('filterPlanningSavedThreads keeps project architect and custom agent rows', () => {
  const kept = filterPlanningSavedThreads([
    { id: 'architect', orchestrator: true },
    { id: '05-evi', heroId: '05-evi' },
    { id: 'lane-16', heroId: '03-ada' },
    { id: 'lane-17', heroId: '05-evi', userCreated: true },
    { id: 'notes', heroId: '06-sofa', userCreated: true },
    { id: 'agent-abc123def', heroId: '06-sofa', userCreated: true },
    { id: PROJECT_ARCHITECT_THREAD_ID, heroId: '03-ada' },
  ]);
  assert.deepEqual(
    kept.map((t) => t.id).sort(),
    [PROJECT_ARCHITECT_THREAD_ID, 'agent-abc123def'].sort(),
  );
});

test('buildPlanningChatThreads lists numbered custom MCP agent sessions', () => {
  const threads = buildPlanningChatThreads({
    language: 'ru',
    projectKey: 'vabes',
    includeOrchestrator: false,
    saved: [
      { id: PROJECT_ARCHITECT_THREAD_ID, heroId: '03-ada' },
      { id: 'agent-m7k3ab12-x9', heroId: '06-sofa', role: 'интеграции', userCreated: true, sessionNo: 1 },
      { id: 'agent-m7k3ab12-y8', heroId: '03-ada', role: 'ревью', userCreated: true, sessionNo: 2 },
    ],
    activeThreadId: 'agent-m7k3ab12-y8',
  });
  const agents = projectAgentChatThreads(threads);
  assert.equal(agents.length, 3);
  const second = agents.find((t) => t.id === 'agent-m7k3ab12-y8');
  assert.match(planningThreadListLabel(second, 'ru'), /#2/);
  assert.match(planningThreadListLabel(second, 'ru'), /ревью/);
  const html = renderPlanningChatRailHTML((s) => s, 'ru', threads, 'agent-m7k3ab12-y8');
  assert.match(html, /data-planning-session-no="2"/);
});

test('webmoon shows Vabes meta and Ada project architect without Vabes 1', () => {
  const threads = buildPlanningChatThreads({
    language: 'en',
    projectKey: 'webmoon',
    includeOrchestrator: true,
    saved: [
      { id: '01-vabes', heroId: '01-vabes' },
      { id: PROJECT_ARCHITECT_THREAD_ID, heroId: '01-vabes', nickname: 'Vabes 1' },
    ],
    activeThreadId: 'architect',
  });
  const meta = threads.find((t) => t.id === 'architect');
  const local = threads.find((t) => t.id === PROJECT_ARCHITECT_THREAD_ID);
  assert.equal(meta?.nickname, 'Vabes');
  assert.equal(local?.heroId, '03-ada');
  assert.equal(local?.nickname, 'Ada');
  assert.equal(threads.filter((t) => !t.orchestrator).length, 1);
});

test('buildPlanningChatThreads seeds meta + project architect only', () => {
  const lanes = [
    { n: 16, letter: 'K', lane: 'Cursor', power: 'on', state: 'working' },
    { n: 17, letter: 'C', lane: 'Codex', power: 'on', state: 'working' },
  ];
  const threads = buildPlanningChatThreads({
    language: 'ru',
    projectKey: 'vabes',
    lanes,
    includeOrchestrator: true,
    includeLiveLanes: false,
    activeThreadId: 'architect',
  });
  const ids = threads.map((t) => t.id).sort();
  assert.deepEqual(ids, ['architect', PROJECT_ARCHITECT_THREAD_ID]);
  const meta = threads.find((t) => t.id === 'architect');
  const local = threads.find((t) => t.id === PROJECT_ARCHITECT_THREAD_ID);
  assert.equal(meta?.heroId, '01-vabes');
  assert.equal(meta?.nickname, 'Vabes');
  assert.equal(local?.heroId, '09-adam');
  assert.equal(local?.nickname, 'Адам');
});

test('buildPlanningChatThreads for chats sidebar omits portfolio meta thread', () => {
  const threads = buildPlanningChatThreads({
    language: 'ru',
    projectKey: 'vabes',
    includeOrchestrator: false,
    activeThreadId: PROJECT_ARCHITECT_THREAD_ID,
  });
  assert.equal(threads.some((t) => t.id === 'architect'), false);
  assert.equal(threads.some((t) => t.id === PROJECT_ARCHITECT_THREAD_ID), true);
  const local = threads.find((t) => t.id === PROJECT_ARCHITECT_THREAD_ID);
  assert.equal(local?.heroId, '09-adam');
  assert.equal(local?.nickname, 'Адам');
});

test('planningThreadsMetaForStorage strips orchestrator row', () => {
  const rows = planningThreadsMetaForStorage([
    { id: 'architect', orchestrator: true, live: true, active: true },
    { id: PROJECT_ARCHITECT_THREAD_ID, heroId: '01-vabes' },
    { id: 'agent-test01-ab', heroId: '06-sofa', sessionNo: 3, userCreated: true },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, PROJECT_ARCHITECT_THREAD_ID);
  assert.equal(rows[1].sessionNo, 3);
});
