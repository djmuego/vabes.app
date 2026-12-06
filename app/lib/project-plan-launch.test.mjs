import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {
  PROJECT_SUBSECTIONS,
  PROJECT_SIDE_NAV,
  PROJECT_WORKSPACE_NAV,
  DEFAULT_PROJECT_SUB,
  normalizeProjectSub,
  planBarTone,
  formatPlanPercent,
  projectCompletionPhase,
  renderPlanMap,
  renderProjectCyclesPanel,
  renderProjectWorkspace,
  renderProjectMergePanel,
  renderProjectAlertsPanel,
  renderProjectList,
  projectConnectionState,
  hubCardRepoDisplay,
  hubCycleMiniClass,
  hubLaneCycleDescription,
  projectContextItemCount,
  projectContextStoragePercent,
  renderProjectSideRail,
  renderProjectSideNav,
  renderProjectControlInternalNav,
  resolveProjectNavGroupsExpanded,
  isProjectControlSub,
  moduleReadinessBucket,
  collectPlanModules,
  renderProjectSideReadiness,
  renderPlanningPanel,
  renderPlanningChatsComposeDock,
} from './project-plan-launch.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

test('renderProjectList uses simple responsive grid', () => {
  const html = renderProjectList({
    esc,
    language: 'ru',
    projects: [{
      key: 'vabes', name: 'Vabes', lamp: 'red', on: 1, total: 3,
      description: 'Табло циклов по модулям.',
      verified: 52, written: 4, planState: 'ok',
      openDecisions: 2, taskCount: 5,
    }],
  });
  assert.match(html, /data-hub-view="grid"/);
  assert.match(html, /class="ppl-hub-grid"/);
  assert.match(html, /data-project-select="vabes"/);
});

test('hub compact card shows cycle lamp when plan percent missing', () => {
  const html = renderProjectList({
    esc,
    language: 'ru',
    projects: [{ key: 'x', name: 'X', lamp: 'red', on: 0, total: 5, planState: 'pending', lanes: [] }],
  });
  assert.match(html, /сбой|зависание/i);
  assert.doesNotMatch(html, /ppl-list-phase-badge[^>]*>Нет данных</);
});

test('grouped sidebar: chat first, knowledge base, receive removed', () => {
  assert.equal(PROJECT_SIDE_NAV.length, 26);
  assert.equal(PROJECT_WORKSPACE_NAV.length, 26);
  assert.equal(DEFAULT_PROJECT_SUB, 'plan');
  assert.equal(normalizeProjectSub('receive'), 'plan');
  assert.equal(PROJECT_WORKSPACE_NAV[0].id, 'chat');
  assert.deepEqual(PROJECT_SIDE_NAV.map((s) => s.id), [
    'chat',
    'planning',
    'module-card',
    'plan',
    'assign',
    'alerts',
    'reviews',
    'tokens',
    'logs',
    'archive',
    'cycles',
    'execution',
    'journal',
    'plan-journal',
    'merge',
    'board',
    'standards',
    'evidence',
    'knowledge-prompts',
    'knowledge-skills',
    'knowledge-methodologies',
    'knowledge-owner-prompts',
    'knowledge-repos',
    'knowledge-stacks',
    'files',
    'terminal',
  ]);
  assert.equal(normalizeProjectSub('planning'), 'planning');
  assert.equal(normalizeProjectSub('plan-launch'), 'plan');
  assert.equal(normalizeProjectSub('tokens'), 'tokens');
  assert.equal(normalizeProjectSub('logs'), 'logs');
  assert.equal(normalizeProjectSub('archive'), 'archive');
  assert.equal(isProjectControlSub('reviews'), true);
  assert.equal(isProjectControlSub('plan'), false);
  assert.equal(normalizeProjectSub('docs'), 'files');
});

test('nav groups default expanded; stored prefs override', () => {
  const defaults = resolveProjectNavGroupsExpanded('journal', {});
  assert.equal(defaults.plan, true);
  assert.equal(defaults.control, true);
  assert.equal(defaults.journals, true);
  const map = resolveProjectNavGroupsExpanded('journal', { plan: true, control: false, journals: false });
  assert.equal(map.journals, true);
  assert.equal(map.plan, true);
  assert.equal(map.control, false);
});

test('project side nav: chat first, accordion group toggles', () => {
  const html = renderProjectSideNav({ esc, language: 'ru', activeSub: 'journal', navGroupsExpanded: resolveProjectNavGroupsExpanded('journal', {}) });
  const chatAt = html.indexOf('data-project-sub="chat"');
  const planAt = html.indexOf('data-project-sub="plan"');
  assert.ok(chatAt >= 0 && chatAt < planAt);
  assert.match(html, /data-project-sub="planning"/);
  assert.match(html, /ppl-side-nav-link--group-leaf[^>]*data-project-sub="alerts"[^>]*>[\s\S]*Контроль/);
  assert.doesNotMatch(html, /data-project-sub="reviews"/);
  assert.doesNotMatch(html, /data-project-nav-group-toggle="control"/);
  assert.match(html, /Контроль/);
  assert.match(html, /Журналы/);
  assert.match(html, /Работа по проекту/);
  assert.match(html, /ppl-side-nav-link--on/);
  assert.match(html, /Карточка модуля/);
  assert.match(html, /Каркас проекта/);
  assert.match(html, /База знаний/);
  assert.match(html, /data-project-nav-group-toggle="journals"/);
  assert.doesNotMatch(html, /ppl-side-nav-group--collapsed/);
  assert.doesNotMatch(html, /data-project-sub="receive"/);
  assert.doesNotMatch(html, /Получать/);
  assert.equal((html.match(/data-project-sub="/g) || []).length, 22);
});

test('control panel internal tabs list five sections', () => {
  const tabs = renderProjectControlInternalNav('logs', { esc, language: 'ru' });
  assert.match(tabs, /ppl-control-tabs/);
  assert.match(tabs, /data-project-sub="alerts"/);
  assert.match(tabs, /data-project-sub="archive"/);
  assert.match(tabs, /Архивы работ/);
  assert.match(tabs, /ppl-control-tab--on[^>]*data-project-sub="logs"|data-project-sub="logs"[^>]*ppl-control-tab--on/);
  const ws = renderProjectWorkspace({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    activeSub: 'tokens',
    power: { on: 0, total: 0 },
  });
  assert.match(ws, /ppl-control-tabs/);
  assert.match(ws, /data-project-sub="tokens"/);
  const sideNav = ws.match(/<nav class="ppl-side-nav"[\s\S]*?<\/nav>/)?.[0] || '';
  assert.ok(sideNav.length > 0);
  assert.doesNotMatch(sideNav, /data-project-sub="tokens"/);
  assert.doesNotMatch(sideNav, /data-project-sub="reviews"/);
  assert.doesNotMatch(sideNav, /data-project-sub="logs"/);
});

test('renderPlanningPanel includes chat rail and context menu', () => {
  const html = renderPlanningPanel({
    esc,
    language: 'ru',
    projectKey: 'pulsatoria',
    projectName: 'Пульсатория',
    messages: [],
    companionName: 'Vabes',
    lanes: [{ n: 1, letter: 'O', lane: 'O', power: 'on', state: 'working' }],
    planningActiveThreadId: 'architect',
  });
  assert.match(html, /data-planning-chats/);
  assert.match(html, /data-planning-chat-menu/);
  assert.match(html, /ppl-planning-layout/);
  assert.match(html, /ppl-planning-project-badge/);
  assert.match(html, /data-planning-project-key="pulsatoria"/);
});

test('project planning keeps its own architect chat in the header without a Vabes rail', () => {
  const html = renderPlanningPanel({
    esc,
    language: 'ru',
    projectKey: 'pulsatoria',
    projectName: 'Пульсатория',
    companionName: 'Vabes',
    planningActiveThreadId: 'project-architect',
    planningHeroSelected: '05-evi',
    planningChatThreads: [
      { id: 'architect', nickname: 'Vabes', heroId: '01-vabes', orchestrator: true },
      { id: 'project-architect', nickname: 'Ева', heroId: '05-evi' },
    ],
    messages: [{ id: 'local-1', role: 'assistant', text: 'План готов', at: 1 }],
  });
  assert.match(html, /data-planning-thread="project-architect"/);
  assert.match(html, /data-planning-chat-id="project-architect"[^>]*aria-current="true"/);
  assert.match(html, /Ева/);
  assert.match(html, /data-planning-chat-history/);
  assert.match(html, /data-planning-chat-new/);
  assert.match(html, /План готов/);
});

test('project planning sends to its local architect while Chats retains its selected thread', () => {
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const fn = source.match(/function planningMessagesThreadId\(key,threadId\)\{[^}]+\}/)?.[0];
  assert.ok(fn);
  const scope = {
    SEC: 'project',
    PROJECT_SUB: 'planning',
    PROJECT_FOCUS_KEY: 'pulsatoria',
    PROJECT_ARCHITECT_THREAD_ID: 'project-architect',
    getPlanningActiveThread: () => 'architect',
  };
  const threadFor = runInNewContext(`(${fn})`, scope);
  assert.equal(threadFor('pulsatoria'), 'project-architect');
  assert.equal(threadFor('pulsatoria', 'agent-1'), 'agent-1');
  scope.SEC = 'chats';
  assert.equal(threadFor('pulsatoria'), 'architect');
});

test('renderPlanningPanel renders assistant messages without TDZ on activeChannels', () => {
  const html = renderPlanningPanel({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    messages: [{ role: 'assistant', text: 'ok', id: 'cm-1', at: 1 }],
    companionName: 'Vabes',
    chatsVscShell: true,
    planningChatThreads: [
      {
        id: 'architect',
        channels: ['cursor', 'codex'],
        nickname: 'Arch',
      },
    ],
    planningActiveThreadId: 'architect',
    planningChannelSelected: 'cursor',
  });
  assert.match(html, /ppl-planning-msg--assistant/);
  assert.match(html, /ppl-planning-msg-row--assistant/);
  assert.match(html, /data-chat-act="forward"/);
  assert.doesNotMatch(html, /data-planning-input/);
  const dock = renderPlanningChatsComposeDock({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    busy: false,
    chatsVscShell: true,
    planningActiveThreadId: 'architect',
    planningChannelSelected: 'cursor',
    planningExecutorPowerSelected: 'balanced',
  });
  assert.match(dock, /data-planning-input/);
  assert.match(dock, /data-chats-compose-overflow/);
});

test('renderPlanningPanel shows CLI wait hint while busy', () => {
  const html = renderPlanningPanel({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    messages: [],
    busy: true,
    planningChannelSelected: 'auto',
  });
  assert.match(html, /Архитектор думает/);
  assert.match(html, /CLI до ~2 мин/);
});

test('renderPlanningPanel includes channel and power selects without duplicate superhero picker', () => {
  const html = renderPlanningPanel({
    esc,
    language: 'ru',
    projectKey: 'pulsatoria',
    projectName: 'Пульсатория',
    messages: [],
    companionName: 'Vabes',
  });
  assert.doesNotMatch(html, /data-planning-hero/);
  assert.doesNotMatch(html, /Супергерой/);
  assert.match(html, /data-planning-route/);
  assert.match(html, /Архитектор \(маршрут\)/);
  assert.doesNotMatch(html, /data-planning-executor/);
  assert.match(html, /data-planning-form/);
  assert.match(html, /ppl-planning-compose-bar/);
  assert.match(html, /data-planning-file-trigger/);
  assert.match(html, /data-planning-dictate/);
  assert.match(html, /aria-label="Надиктовать сообщение"/);
  assert.match(html, /aria-label="Отправить"/);
});

test('project planning composer keeps voice and send adjacent, while chats uses its separate call control', () => {
  const planning = renderPlanningPanel({ esc, language: 'ru', projectKey: 'vabes', messages: [] });
  assert.match(planning, /data-planning-dictate[\s\S]*?<\/button>\s*<button type="submit"/);
  const chats = renderPlanningChatsComposeDock({ esc, language: 'ru', projectKey: 'vabes', chatsVscShell: true });
  assert.doesNotMatch(chats, /data-planning-dictate/);
});

test('workspace panels wrap with status badge', () => {
  const stub = renderProjectWorkspace({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    activeSub: 'knowledge-skills',
  });
  assert.match(stub, /ppl-workspace-panel/);
  assert.match(stub, /data-panel-status="stub"/);
  assert.match(stub, /База знаний · Skills/);
  assert.match(stub, /knowledge\/skills\//);
  const live = renderProjectWorkspace({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    activeSub: 'plan',
    power: { on: 0, total: 1 },
  });
  assert.match(live, /data-panel-status="live"/);
});

test('hubCardRepoDisplay shortens github remote', () => {
  assert.equal(hubCardRepoDisplay('https://github.com/acme/vabes').short, 'acme/vabes');
});

test('hubLaneCycleDescription prefers description then role', () => {
  assert.equal(hubLaneCycleDescription({ lane: 'Cursor A', role: 'код' }), 'Cursor A — код');
  assert.equal(hubLaneCycleDescription({ lane: 'SEO', description: 'статьи' }), 'SEO — статьи');
  assert.equal(hubLaneCycleDescription({ label: 'релиз', role: 'код' }), 'релиз');
});

test('hub card lists cycle descriptions under chips', () => {
  const html = renderProjectList({
    esc,
    language: 'ru',
    projects: [{
      key: 'vabes',
      name: 'Vabes',
      lamp: 'green',
      on: 2,
      total: 2,
      planState: 'ok',
      description: 'Краткое описание проекта.',
      lanes: [
        { n: 14, lane: 'IMPLEMENT', role: 'код', power: 'on', state: 'working' },
        { n: 15, lane: 'Cursor A', role: 'выпуск + код', power: 'on', state: 'idle' },
      ],
    }],
  });
  assert.match(html, /ppl-hub-card-desc/);
  assert.match(html, /ppl-hub-cycle-battery/);
  assert.match(html, /ppl-hub-cycle-desc-row/);
  assert.match(html, />код</);
  assert.match(html, />выпуск \+ код</);
  assert.match(html, /ppl-hub-card-cycles-block/);
  assert.match(html, /ppl-hub-cycle-cell--empty/);
});

test('side rail blocks: nav then context then readiness', () => {
  const html = renderProjectSideRail({
    esc,
    language: 'ru',
    activeSub: 'plan',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    folderPath: 'D:\\project\\vabes.app',
  });
  const nav = html.indexOf('ppl-side-block--nav');
  const menu = html.indexOf('>Меню разделов<');
  const ctx = html.indexOf('>Контекст<');
  const ready = html.indexOf('>Готовность<');
  assert.ok(nav >= 0 && menu > nav && ctx > nav && ready > ctx);
  assert.doesNotMatch(html, /ppl-side-block--instructions/);
  assert.doesNotMatch(html, />Папка</);
});

test('alerts panel uses two-column alerts and guard layout', () => {
  const html = renderProjectAlertsPanel({ esc, language: 'ru', attention: [], guardEvents: [] });
  assert.match(html, /service-alerts-grid/);
  assert.match(html, /service-alerts-col--alerts/);
  assert.match(html, /service-alerts-col--guard/);
});

test('merge panel includes local build and rollback buttons', () => {
  const html = renderProjectMergePanel({ esc, language: 'ru' });
  assert.match(html, /data-project-integr="build-local"/);
  assert.match(html, /Локальная сборка/);
  assert.match(html, /data-project-integr="rollback"/);
  assert.match(html, /data-project-integr="merge-open"/);
});

test('renderProjectWorkspace includes plan panel and sticky subnav', () => {
  const html = renderProjectWorkspace({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    power: { on: 1, total: 3 },
    activeSub: 'plan',
    folderPath: 'D:\\project\\vabes.app',
  });
  assert.doesNotMatch(html, /ppl-subnav--sticky/);
  assert.match(html, /data-project-sub="plan"/);
  assert.match(html, /data-project-sub="files"/);
  assert.match(html, /Окно с файлами/);
  assert.match(html, /Карта модулей/);
  assert.match(html, /ppl-side-nav/);
  assert.match(html, /ppl-side-block--readiness/);
  assert.doesNotMatch(html, /data-project-sub="archive"/);
});

test('renderProjectWorkspace tasks now with filter', () => {
  const html = renderProjectWorkspace({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    plan: { state: 'no-data' },
    power: { on: 1, total: 3 },
    activeSub: 'plan',
    taskFilter: 'all',
    projectStatus: { tasks: { 'P0-X': 'fix tablo' }, decisions: [] },
    lanes: [],
  });
  assert.match(html, /P0-X/);
  assert.match(html, /data-ppl-section-menu/);
  assert.match(html, /data-project-back/);
  assert.match(html, /ppl-workspace-bar/);
  assert.doesNotMatch(html, /data-ppl-app-menu/);
  assert.match(html, /ppl-workspace-bar__sections-glyph/);
  assert.match(html, /ppl-workspace-bar__back-glyph/);
});

test('renderProjectCyclesPanel lists lanes', () => {
  const html = renderProjectCyclesPanel({
    esc,
    language: 'ru',
    projectKey: 'pulsatoria',
    lanes: [{ n: 14, lane: 'IMPLEMENT', vendor: 'Cursor', stateLabel: 'ожидание', power: 'on', cap: 20, capUsed: 3 }],
  });
  assert.match(html, /data-tog="14"/);
});

const assignedLane = {
  n: 41, lane: 'Synthetic coder', vendor: 'Codex', model: 'fixture-model',
  state: 'idle', stateLabel: 'Idle', power: 'off', cap: 20, capUsed: 3,
  assignment: { moduleId: 'library', moduleTitle: 'Библиотека', taskId: 'LIB-1', paths: ['app/lib', 'docs/library.md'] },
};

test('compact cycle row renders saved assignment in Russian and English with existing metadata', () => {
  for (const [language, labels] of [
    ['ru', ['Модуль: Библиотека', 'Задача: LIB-1', 'Пути: app/lib, docs/library.md']],
    ['en', ['Module: Библиотека', 'Task: LIB-1', 'Paths: app/lib, docs/library.md']],
  ]) {
    const html = renderProjectCyclesPanel({ esc, language, lanes: [assignedLane] });
    for (const label of labels) assert.ok(html.includes(label));
    assert.match(html, /Codex · fixture-model/);
    assert.match(html, />Idle<\/span>/);
    assert.match(html, />3\/20<\/div>/);
    assert.match(html, /data-lane-open="41"/);
  }
});

test('compact cycle assignment escapes saved text and preserves the runtime task', () => {
  const payload = '<img src=x onerror="boom"> & data';
  const lane = {
    ...assignedLane, taskItem: 'LIVE-2', taskLabel: 'Review',
    assignment: { moduleTitle: payload, taskId: payload, paths: [payload] },
  };
  const html = renderProjectCyclesPanel({ esc, language: 'en', lanes: [lane] });
  assert.doesNotMatch(html, /<img|<script/);
  assert.equal(html.split(esc(payload)).length - 1, 3);
  assert.match(html, /LIVE-2/);
  assert.match(html, />Review<\/span>/);
});

test('legacy cycles omit assignment and partial assignments use saved IDs without invented paths', () => {
  for (const assignment of [undefined, null, {}]) {
    const html = renderProjectCyclesPanel({ esc, lanes: [{ ...assignedLane, assignment }] });
    assert.doesNotMatch(html, /data-project-cycle-assignment/);
    assert.match(html, /Codex · fixture-model/);
    assert.match(html, /Idle/);
  }
  for (const [language, expected] of [['ru', 'Пути не указаны'], ['en', 'Paths not specified']]) {
    const html = renderProjectCyclesPanel({ esc, language, lanes: [{
      ...assignedLane, assignment: { moduleId: 'library' },
    }] });
    assert.ok(html.includes(expected));
    assert.match(html, /: library/);
    assert.doesNotMatch(html, /Задача:|Task:|docs\/library/);
  }
});

test('assignment survives compact/full/collapsed/reopened rendering without mutating the lane', () => {
  const lane = structuredClone(assignedLane);
  const before = structuredClone(lane);
  const ctx = { esc, language: 'en', lanes: [lane] };
  const compact = renderProjectCyclesPanel(ctx);
  // A synthetic card renderer owns its collapse state; the summary stays outside it.
  const renderCard = collapsed => renderProjectCyclesPanel({
    ...ctx,
    renderCycleCard: () => `<div class="card${collapsed ? ' is-collapsed' : ''}"><span>Codex · fixture-model · Idle</span></div>`,
  });
  const opened = renderCard(false);
  const collapsed = renderCard(true);
  const reopened = renderCard(false);
  for (const html of [compact, opened, collapsed, reopened, renderProjectCyclesPanel(ctx)]) {
    assert.match(html, /Module: Библиотека · Task: LIB-1 · Paths: app\/lib, docs\/library.md/);
    assert.match(html, /Codex · fixture-model/);
    assert.match(html, /Idle/);
    assert.equal(html.split('data-project-cycle-assignment').length - 1, 1);
  }
  assert.match(collapsed, /<\/span><\/div><div class="mut" data-project-cycle-assignment/);
  assert.equal(opened, reopened);
  assert.equal(compact, renderProjectCyclesPanel(ctx));
  assert.deepEqual(lane, before);
});

test('project workspace forwards saved assignment to its compact cycle panel', () => {
  const html = renderProjectWorkspace({
    esc, language: 'en', projectKey: 'synthetic', projectName: 'Synthetic',
    activeSub: 'cycles', plan: { state: 'no-data' }, lanes: [assignedLane],
  });
  assert.match(html, /Module: Библиотека · Task: LIB-1 · Paths: app\/lib, docs\/library.md/);
});

test('moduleReadinessBucket and side readiness render', () => {
  assert.equal(moduleReadinessBucket(null), 'idle');
  assert.equal(moduleReadinessBucket(10), 'active');
  assert.equal(moduleReadinessBucket({ written: 5, verified: 0 }), 'started');
  assert.equal(moduleReadinessBucket({ written: 0, verified: 90, slices: ['a'] }), 'active');
  const mods = collectPlanModules({
    state: 'ok',
    groups: [{ modules: [{ id: 'a', title: 'Alpha', verified: 90 }, { id: 'b', title: 'Beta', verified: 12 }] }],
    totals: { verified: 51, written: 4 },
  });
  assert.equal(mods.length, 2);
  const html = renderProjectSideReadiness(
    { state: 'ok', groups: [{ modules: mods }], modules: mods, totals: { verified: 51, written: 4 } },
    { esc, language: 'ru' },
  );
  assert.match(html, /Готовность/);
  assert.match(html, /ppl-side-mod-list/);
  assert.match(html, /data-bucket="active"/);
  assert.doesNotMatch(html, /Запланировано/);
  assert.match(html, /data-plan-module="b"/);
});

test('projectContextItemCount and storage estimate', () => {
  const c = projectContextItemCount({
    state: 'ok',
    mapDocs: ['a.md'],
    totals: { moduleCount: 3 },
  });
  assert.equal(c.total, 4);
  assert.equal(projectContextStoragePercent(c), 8);
});
