import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');

function projectPlanBundleScript() {
  const markerStart = html.indexOf('<!-- VABES_PROJECT_PLAN_LAUNCH_START -->');
  const markerEnd = html.indexOf('<!-- VABES_PROJECT_PLAN_LAUNCH_END -->', markerStart);
  assert.ok(markerStart >= 0 && markerEnd > markerStart, 'project plan embed markers exist');
  const block = html.slice(markerStart, markerEnd);
  const script = block.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(script, 'project plan bundle script exists');
  return script[1];
}

function projectPageController() {
  const helpersStart = html.indexOf('function loadUiProjectNavV2()');
  const pageStart = html.indexOf('function renderProjectPage(){', helpersStart);
  const pageEnd = html.indexOf('\nfunction projectWorkspaceSubLabel(', pageStart);
  assert.ok(helpersStart >= 0 && pageStart > helpersStart && pageEnd > pageStart, 'project page controller functions exist');
  return html.slice(helpersStart, pageEnd);
}

function createProjectPage() {
  const storage = new Map();
  const elements = {
    projectWorkspace: { innerHTML: '' },
    projectPageTitle: { textContent: '' },
    projectPageSub: { textContent: '' },
  };
  const context = vm.createContext({
    console: { error() {} },
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); },
    },
    ls(key, fallback) { return storage.has(`tb6.${key}`) ? storage.get(`tb6.${key}`) : fallback; },
    lsSet(key, value) { storage.set(`tb6.${key}`, String(value)); },
    document: { body: { classList: { toggle() {} } } },
    $: (id) => elements[id] || (elements[id] = { innerHTML: '', textContent: '' }),
    esc(value) {
      return String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      })[char]);
    },
    ui(value) { return String(value ?? ''); },
    SEC: 'project',
    LANG: 'en',
    D: { projects: [{ key: 'demo', status: {} }], power: [], lanes: [], decisions: [], guardEvents: [] },
    PROJECT_FOCUS_KEY: 'demo',
    PROJECT_SUB: 'plan',
    PROJECT_PLAN_FILTER: 'all',
    PROJECT_PLAN: { state: 'no-data' },
    PROJECT_PLAN_LOADING: false,
    PROJECT_MODULE_ID: null,
    PROJECT_INTEGR_OUTPUT: '',
    PROJECT_ARCHITECT_THREAD_ID: 'project-architect',
    PLANNING_BUSY: false,
    PLANNING_MODEL_CACHE: null,
    VN: {},
    ST: {},
    projectPowerList: () => [{ key: 'demo', name: 'Demo project' }],
    projectWorkspaceSubLabel: (sub) => sub,
    projectWorkspaceDescription: () => '',
    projectRegistryMeta: () => ({}),
    loadProjectNavGroupsExpanded: () => [],
    projectPlanningFocusActive: () => false,
    planningDraftScope: () => [],
    planningCompanionLabel: () => '',
    planningAttachLabel: () => '',
    loadPlanningChannel: () => 'auto',
    loadPlanningHero: () => '',
    resolvePlanningHeroForKey: () => '',
    loadPlanningThreadsMeta: () => [],
    loadProjectPlanningMessages: () => [],
    loadPlanningModel: () => '',
    loadPlanningExecutorPower: () => 'balanced',
    loadPlanningChannelsAdvanced: () => false,
    syncProjectPaneFocus() {},
  });

  vm.runInContext(projectPlanBundleScript(), context, { filename: 'project-plan-launch-embed.js' });
  context.VabesProjectPlanLaunch = {
    ...context.VabesProjectPlanLaunch,
    buildPlanningChatThreads: () => [],
  };
  vm.runInContext(projectPageController(), context, { filename: 'project-page-controller.js' });
  return { context, elements, storage };
}

test('project page call path defaults nav v2 off and renders both layouts when switched', () => {
  const { context, elements, storage } = createProjectPage();

  assert.equal(vm.runInContext('loadUiProjectNavV2()', context), false);
  vm.runInContext('renderProjectPage()', context);
  const legacyHtml = elements.projectWorkspace.innerHTML;
  assert.match(legacyHtml, /class="ppl-side-nav/);
  assert.match(legacyHtml, /data-project-sub="chat"/);
  assert.doesNotMatch(legacyHtml, /data-project-nav-v2="1"/);
  assert.equal(storage.has('tb6.ui.projectNavV2'), false);

  vm.runInContext('saveUiProjectNavV2(true); renderProjectPage()', context);
  const navV2Html = elements.projectWorkspace.innerHTML;
  assert.equal(storage.get('tb6.ui.projectNavV2'), '1');
  assert.match(navV2Html, /data-project-nav-v2="1"/);
  assert.equal([...navV2Html.matchAll(/data-project-nav-v2-section="/g)].length, 5);
  assert.doesNotMatch(navV2Html, /Заглушка/);
  assert.match(navV2Html, /data-project-part="plan"/);

  assert.equal(vm.runInContext("projectNavV2DefaultSub('work')", context), 'cycles');
  context.PROJECT_SUB = 'execution';
  assert.equal(vm.runInContext("projectNavV2DefaultSub('work')", context), 'execution');
  context.PROJECT_SUB = 'files';
  assert.equal(vm.runInContext("projectNavV2DefaultSub('materials')", context), 'files');
});
