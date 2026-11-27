import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');

test('module document preview handler is defined for project plan clicks', () => {
  assert.match(html, /function openProjectModuleDocument\b/);
  assert.match(html, /openProjectModuleDocument\(moduleDoc\)/);
});

test('cycle wizard save calls define assignment helpers on the page', () => {
  const chunk = projectWizardRendererChunk();
  for (const name of ['replaceProjectCycleOptions', 'updateProjectCycleFields', 'projectCycleReview', 'projectCyclePrompt', 'projectCycleAssignment', 'validateProjectCycleAssignment']) {
    assert.match(chunk, new RegExp(`function ${name}\\b`), name);
  }
});

test('registry list offers remove only for user-sourced projects', () => {
  assert.match(html, /if\(project\.source==='user'\)addButton\(projectText\('Убрать из табло'/);
  assert.match(html, /badge\.textContent=project\.source==='user'\?projectText\('Твой проект'/);
});

function projectSettingsFunctions() {
  const start = html.indexOf('function formatProjectFolderChangeWarning');
  const end = html.indexOf('async function saveProjectWizard', start);
  assert.ok(start >= 0 && end > start, 'wizard settings functions exist');
  return html.slice(start, end);
}

function projectWizardRendererChunk() {
  const start = html.indexOf('function projectWizardSteps');
  const end = html.indexOf('async function openProjectWizard', start);
  assert.ok(start >= 0 && end > start, 'project wizard renderer exists');
  return html.slice(html.indexOf('const PROJECT_EDITOR'), end);
}

function runWizardRenderer(initial = {}) {
  const nodes = new Map();
  const makeEl = (tag) => {
    const el = {
      tagName: tag.toUpperCase(),
      children: [],
      dataset: {},
      value: '',
      textContent: '',
      disabled: false,
      hidden: false,
      readOnly: false,
      replaceChildren() { this.children.length = 0; },
      append(...kids) { this.children.push(...kids); },
      setAttribute() {},
      removeAttribute() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      nextElementSibling: null,
    };
    if (tag === 'option') return el;
    return el;
  };
  const dialog = { open: true, querySelectorAll: () => [], querySelector: () => null };
  nodes.set('projectWizard', dialog);
  for (const id of [
    'projectWizardProvider', 'projectWizardAgentMode', 'projectWizardTitle', 'projectWizardClose',
    'projectWizardAgentFields', 'projectWizardManaged', 'projectWizardImport', 'projectWizardAgentHint',
    'projectWizardBack', 'projectWizardNext', 'projectWizardCancelPick', 'projectWizardFeedback',
    'projectWizardIconLegend', 'projectWizardIconHint', 'projectWizardIconFieldset',
    'projectWizardPlanningHero', 'projectWizardReview', 'projectWizardName', 'projectWizardFolder',
    'projectWizardRepository', 'projectWizardRole', 'projectWizardAgentName', 'projectWizardModel',
    'projectWizardIcon', 'projectWizardSystemPrompt', 'projectWizardPrompt', 'projectWizardCycleFolder',
    'projectWizardLauncher',
  ]) {
    nodes.set(id, makeEl(id === 'projectWizardProvider' ? 'select' : 'div'));
  }
  const agentMode = nodes.get('projectWizardAgentMode');
  agentMode.querySelector = (sel) => (sel.includes('managed') ? makeEl('option') : sel.includes('import') ? makeEl('option') : makeEl('option'));
  const ctx = vm.createContext({
    LANG: 'en',
    document: {
      createElement: (tag) => makeEl(tag),
      querySelector: () => null,
    },
    VabesProjectPlanLaunch: { PLANNING_SUPERHEROES: [], resolveProjectPlanningHeroId: () => '' },
    VabesProjectIcons: { renderPicker() {}, entries: [] },
    PROJECT_TEXT: {
      title: ['', 'Add a project'],
      editTitle: ['', 'Project settings'],
      cycleTitle: ['', 'Add an agent'],
      cycleEditTitle: ['', 'Agent settings'],
      roleArchitect: ['', 'Architect'],
      roleCoder: ['', 'Coder'],
      roleReviewer: ['', 'Reviewer'],
      planningHeroAuto: ['', 'Default'],
    },
    $: (id) => nodes.get(id) || (nodes.set(id, makeEl('div')), nodes.get(id)),
    projectText: (_ru, en) => en,
    D: {},
  });
  vm.runInContext(projectWizardRendererChunk(), ctx);
  if (initial.editor) {
  vm.runInContext(`Object.assign(PROJECT_EDITOR, ${JSON.stringify(initial.editor)})`, ctx);
  }
  return {
    ctx,
    providerSelect: () => nodes.get('projectWizardProvider'),
    setRegistry: (registry) => vm.runInContext(`PROJECT_EDITOR.registry = ${JSON.stringify(registry)}`, ctx),
    patchEditor: (patch) => vm.runInContext(`Object.assign(PROJECT_EDITOR, ${JSON.stringify(patch)})`, ctx),
  };
}

test('formatProjectFolderChangeWarning lists empty and detailed warnings', () => {
  const LANG = 'ru';
  const projectText = (ru) => ru;
  const ctx = vm.createContext({ projectText, LANG });
  vm.runInContext(`${projectSettingsFunctions()}\nthis.format = formatProjectFolderChangeWarning;`, ctx);
  const format = ctx.format;
  assert.equal(format([]), '');
  const text = format([
    { kind: 'legacy-cycle', n: 1, name: 'Legacy', folder: 'D:\\old\\lane', launcher: 'D:\\old\\lane\\go.cmd' },
    { kind: 'user-cycle', n: 1000, name: 'Agent', folder: 'D:\\old\\agent', launcher: 'D:\\old\\agent\\go.cmd' },
  ]);
  assert.match(text, /Цикл №1: Legacy/);
  assert.match(text, /D:\\old\\lane/);
  assert.match(text, /Агент №1000: Agent/);
  assert.match(text, /D:\\old\\agent\\go\.cmd/);
});

test('renderProjectWizard disables missing managed providers in the real select', () => {
  const { ctx, providerSelect, setRegistry, patchEditor } = runWizardRenderer();
  ctx.$('projectWizardAgentMode').value = 'managed';
  patchEditor({ mode: 'cycle', step: 1 });
  setRegistry({
    capabilities: { managedCycleCreation: true, importExistingCycle: true, folderPicker: false },
    providers: [
      { id: 'cursor', name: 'Cursor', managed: true, available: true, connection: 'configured' },
      { id: 'claude', name: 'Claude', managed: true, available: false, connection: 'missing', connectionReason: 'CLI missing' },
    ],
  });
  ctx.renderProjectWizard();
  const select = providerSelect();
  const claude = select.children.find((o) => o.value === 'claude');
  assert.ok(claude);
  assert.equal(claude.disabled, true);
  assert.match(claude.textContent, /unavailable|CLI missing/);
});

test('cycle edit click opens cycle-edit wizard on a stopped managed agent', () => {
  const calls = [];
  const handler = html.match(/else if\(action==='edit-cycle'\)void openProjectWizard\('cycle-edit',key,button\.dataset\.projectCycleId\)/);
  assert.ok(handler, 'cycle edit click handler exists');
  const context = vm.createContext({
    openProjectWizard: (mode, key, cycleId) => { calls.push({ mode, key, cycleId }); },
  });
  const button = { dataset: { projectCycleId: 'cycle-uuid' } };
  const key = 'user';
  vm.runInContext(`(function (action, key, button) { if(action==='edit-cycle')void openProjectWizard('cycle-edit',key,button.dataset.projectCycleId); })`, context).call(context, 'edit-cycle', key, button);
  assert.deepEqual(calls, [{ mode: 'cycle-edit', key: 'user', cycleId: 'cycle-uuid' }]);
});

test('project edit click opens the wizard without opening the workspace', () => {
  const calls = [];
  const handler = html.match(/const pedit=t\.closest\('\[data-project-edit\]'\); if\(pedit\)\{e\.stopPropagation\(\);void openProjectWizard\('edit',pedit\.dataset\.projectEdit\);return\}/);
  assert.ok(handler, 'project edit click handler exists');
  const context = vm.createContext({
    openProjectWizard: (mode, key) => { calls.push({ mode, key }); },
    openProjectWorkspace: () => { calls.push('workspace'); },
  });
  const target = { dataset: { projectEdit: 'vabes' } };
  const e = { stopPropagation() {} };
  const t = { closest(sel) { return sel === '[data-project-edit]' ? target : null; } };
  vm.runInContext(`(function (e, t) { ${handler[0]} })`, context).call(context, e, t);
  assert.deepEqual(calls, [{ mode: 'edit', key: 'vabes' }]);
});

test('saveProjectWizard cycle-edit posts project-cycle-update payload', () => {
  const posted = [];
  const start = html.indexOf('async function saveProjectWizard');
  const end = html.indexOf('function cancelProjectFolderPick', start);
  const saveFn = html.slice(start, end);
  const ctx = vm.createContext({
    LANG: 'en',
    PROJECT_EDITOR: { busy: false, loading: false, picking: false, ready: true, mode: 'cycle-edit', cycleId: 'cid', savedKey: 'user', feedback: null },
    projectWizardData: () => ({ provider: 'claude', role: 'coder', model: 'm1', agentName: 'Agent' }),
    validateProjectWizard: () => true,
    projectRequest: async (action, body) => { posted.push({ action, body }); return {}; },
    renderProjectWizard() {},
    closeProjectWizard() {},
    renderProjectRegistry() {},
    toast() {},
    tick() {},
    projectText: (_r, e) => e,
  });
  vm.runInContext(`${saveFn}\nthis.save = saveProjectWizard;`, ctx);
  return ctx.save().then((ok) => {
    assert.equal(ok, true);
    assert.equal(posted.length, 1);
    assert.equal(posted[0].action, 'project-cycle-update');
    assert.equal(posted[0].body.id, 'cid');
    assert.equal(posted[0].body.provider, 'claude');
    assert.equal(posted[0].body.role, 'coder');
    assert.equal(posted[0].body.model, 'm1');
    assert.equal(posted[0].body.name, 'Agent');
  });
});