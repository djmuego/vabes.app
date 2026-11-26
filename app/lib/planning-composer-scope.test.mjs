import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function section(first, last) {
  const start = html.indexOf(first);
  const end = html.indexOf(last, start + first.length);
  assert.ok(start >= 0 && end > start, first);
  return html.slice(start, end);
}
const source = [
  section('const PLANNING_DRAFTS=', 'let CHATS_COMPOSE_MENU_OPEN='),
  section('const PLANNING_FILE_MAX_BYTES=', 'function planningCompanionLabel('),
  section('function handlePlanningComposeSubmit(', "document.addEventListener('change',event=>{const allToggle="),
].join('\n');
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
  let selectedProject = 'vabes', selectedThread = 'architect', currentHost = null;
  const storage = new Map(), toasts = [], requests = [], renders = [];
  const ctx = {
    LANG: 'en', SEC: 'chats', D: { projects: [] }, PLANNING_BUSY: false,
    PLANNING_BUSY_CHATS: new Map(),
    planningBusyChatKey: (key, id) => `${key}|${id}`,
    isPlanningChatBusy: (key, id) => ctx.PLANNING_BUSY_CHATS.has(ctx.planningBusyChatKey(key, id)),
    PROJECT_SUB: 'planning', PROJECT_FOCUS_KEY: 'vabes', PROJECT_ARCHITECT_THREAD_ID: 'project-architect',
    document: { addEventListener() {} },
    localStorage: { getItem: key => storage.get(key) },
    planningHistoryScope: (key, id) => key + '|' + id,
    chatsHubProjectKey: () => selectedProject,
    planningMessagesThreadId: () => selectedThread,
    renderChatsPage: () => renders.push(selectedProject + '|' + selectedThread),
    renderProjectPage: () => renders.push(ctx.PROJECT_FOCUS_KEY + '|project-architect'),
    toast: text => toasts.push(text), $: () => currentHost,
    readArchitectScopeFromForm() {},
    submitProjectPlanningMessage(key, composed) {
      return new Promise(resolve => requests.push({ key, composed, resolve }));
    },
  };
  vm.createContext(ctx);
  const api = vm.runInContext(source + '\n({planningDraftScope,activePlanningDraftScope,bindPlanningComposer,rememberPlanningDraft,readPlanningAttachFile,clearPlanningAttach,planningAttachLabel,handlePlanningComposeSubmit});', ctx);

  function move(project, thread, meta) {
    selectedProject = project;
    selectedThread = thread;
    if (meta !== undefined) storage.set('vabes.chats.active.v1.' + project + '|' + thread, JSON.stringify(meta));
  }
  function mount(project, thread, meta) {
    move(project, thread, meta);
    const scope = api.activePlanningDraftScope();
    const field = { value: '' }, file = { value: '' };
    const form = {
      dataset: { planningKey: project },
      closest: () => form,
      querySelector: selector => selector === '[data-planning-input]' ? field : file,
    };
    field.form = form;
    currentHost = {
      querySelector: selector => selector === '[data-planning-form]' ? form : field,
    };
    api.bindPlanningComposer(currentHost, scope);
    return {
      scope, field, form,
      type(value) { field.value = value; api.rememberPlanningDraft(field); },
      label: () => api.planningAttachLabel(scope),
      read: file => api.readPlanningAttachFile(file, scope),
      clear: () => api.clearPlanningAttach(scope, form),
      submit() { api.handlePlanningComposeSubmit({ target: form, preventDefault() {} }); },
    };
  }
  return { mount, move, ctx, toasts, requests, renders };
}

const file = (name, text) => ({ name, size: 20, type: 'text/plain', text: () => Promise.resolve(text) });

test('named dialogs on one thread keep independent drafts and attachment badges', async () => {
  const f = fixture();
  const first = f.mount('vabes', 'architect', { name: 'First', createdAt: 100 });
  first.type('Draft one');
  await first.read(file('private.txt', 'private text'));
  const second = f.mount('vabes', 'architect', { name: 'Second', createdAt: 200 });
  assert.equal(second.field.value, '');
  assert.equal(second.label(), null);
  second.type('Draft two');
  const restored = f.mount('vabes', 'architect', { name: 'First', createdAt: 100, chatId: 'assigned-on-send' });
  assert.equal(restored.field.value, 'Draft one');
  assert.match(restored.label(), /private\.txt/);
});

test('file read resolving after project switch can only attach to its original composer', async () => {
  const f = fixture();
  const a = f.mount('vabes', 'architect');
  let finish;
  const late = a.read({ ...file('a.txt', ''), text: () => new Promise(resolve => { finish = resolve; }) });
  const b = f.mount('luna', 'architect');
  finish('project A payload');
  await late;
  assert.equal(b.label(), null);
  assert.deepEqual(f.renders, []);
  b.type('For B');
  b.submit();
  assert.equal(f.requests[0].key, 'luna');
  assert.equal(f.requests[0].composed.outbound, 'For B');
  f.requests[0].resolve(true);
  await tick();
  assert.match(f.mount('vabes', 'architect').label(), /a\.txt/);
});

test('stale mounted form cannot send after the selected thread changes before redraw', async () => {
  const f = fixture();
  const mounted = f.mount('vabes', 'architect');
  mounted.type('Source draft');
  await mounted.read(file('source.txt', 'Source only'));
  f.move('vabes', 'lane-2');
  mounted.submit();
  assert.equal(f.requests.length, 0);
  assert.match(f.toasts.at(-1), /chat changed/);
  assert.equal(mounted.field.value, 'Source draft');
  assert.match(mounted.label(), /source\.txt/);
});

test('failure after switching projects restores only the originating draft and attachment', async () => {
  const f = fixture();
  const a = f.mount('vabes', 'architect');
  a.type('For A');
  await a.read(file('a.txt', 'Content A'));
  a.submit();
  const b = f.mount('luna', 'architect');
  b.type('For B');
  await b.read(file('b.txt', 'Content B'));
  f.requests[0].resolve(false);
  await tick();
  assert.equal(b.field.value, 'For B');
  assert.match(b.label(), /b\.txt/);
  const back = f.mount('vabes', 'architect');
  assert.equal(back.field.value, 'For A');
  assert.match(back.label(), /a\.txt/);
});

test('clearing an attachment invalidates a file read that finishes later', async () => {
  const f = fixture();
  const composer = f.mount('vabes', 'architect');
  let finish;
  const read = composer.read({ ...file('old.txt', ''), text: () => new Promise(resolve => { finish = resolve; }) });
  composer.clear();
  finish('Old content');
  await read;
  assert.equal(composer.label(), null);
});

test('same project and thread are shared deliberately between the two planning views', async () => {
  const f = fixture();
  const inChats = f.mount('vabes', 'project-architect', { name: 'Named', createdAt: 100 });
  inChats.type('Current draft');
  await inChats.read(file('one.txt', 'One'));
  f.ctx.SEC = 'project';
  const inProject = f.mount('vabes', 'project-architect');
  assert.equal(inProject.scope, inChats.scope);
  assert.equal(inProject.field.value, 'Current draft');
  assert.match(inProject.label(), /one\.txt/);
});

