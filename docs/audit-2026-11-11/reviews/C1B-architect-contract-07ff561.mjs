// Offline decision fixture. Optionally add --legacy-without-id for an older record.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

assert.ok(process.argv[2], 'candidate checkout required');
const app = resolve(process.argv[2], 'app');
const page = readFileSync(resolve(app, 'index.html'), 'utf8');
const history = await import(pathToFileURL(resolve(app, 'lib/chats-history-store.mjs')));
const prefs = await import(pathToFileURL(resolve(app, 'lib/planning-architect-choice.mjs')));
function fragment(start, end) {
  const from = page.indexOf(start);
  const to = page.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, 'update fixture adapter for ' + start);
  return page.slice(from, to);
}

const project = 'vabes';
const thread = 'architect';
const scope = 'meta-architect';
const activeKey = 'tb6.fixture.messages';
const values = new Map();
const storage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: key => values.delete(key),
};
const noop = () => {};
function loadPage() {
  const ctx = vm.createContext({
    localStorage: storage, VabesChatsHub: { ...prefs, ...history }, SEC: 'project', LANG: 'en',
    lsRaw: key => values.get('tb6.' + key), ls: (key, fallback) => values.get('tb6.' + key) ?? fallback,
    lsSet: (key, value) => storage.setItem('tb6.' + key, value),
    getPlanningActiveThread: () => thread, planningHistoryScope: () => scope,
    planningThreadMessagesKey: () => 'fixture.messages', planningNamedChatBusy: () => false,
    dashPrompt: async () => 'Second', setPlanningActiveThread: noop, queuePlanningChatBackup: noop,
    renderProjectPage: noop, toast: message => assert.fail(message),
    planningProviderProfiles: () => ({ claude: { models: [{ id: 'opus' }] }, codex: { models: [{ id: 'gpt-6' }] } }),
    loadPlanningModel: noop, loadPlanningExecutorPower: noop, loadPlanningHero: noop,
    D: { projects: [] }, ensurePlanningChatBackup: noop,
    chatsVoiceChatIdentity: () => storage.getItem('vabes.chats.active.v1.' + scope),
  });
  vm.runInContext([
    fragment('function planningArchitectPrefs(){', 'function architectScopeStorageKey('),
    fragment('async function startNamedPlanningChat(', 'function openPlanningHistory('),
    'async function submitSelection(key,threadId,projectOnly=true){',
    fragment('const uiChatId=planningUiChatId(key,threadId);\n  const activeRoute=', '  const dialog=chatsVoiceChatIdentity(key,threadId);'),
    'return [activeProvider,planningOwlArchitectModel(key,threadId,chatIdentity.chatId)];}',
  ].join('\n'), ctx);
  return ctx;
}
let failed = 0;
function expect(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed++;
  console.log(JSON.stringify({ label, ok, actual, expected }));
}
const original = ['claude', 'opus'];
const defaults = ['codex', 'gpt-6'];
const historyInput = { storage, scope, activeKey };
function selection(ctx) {
  const id = ctx.planningUiChatId(project, thread);
  return [ctx.loadPlanningChannel(project, thread, id), ctx.loadPlanningArchitectModel(project, thread, id)];
}
function openSaved(id) {
  const result = history.openChatHistory({ ...historyInput, id });
  assert.equal(result.ok, true, 'restore fixture snapshot');
  return result.savedId;
}

let ctx = loadPage();
storage.setItem(activeKey, JSON.stringify([{ role: 'user', text: 'Original conversation' }]));
storage.setItem('vabes.chats.active.v1.' + scope, JSON.stringify({ name: 'Original' }));
const hasPriorId = process.argv[3] !== '--legacy-without-id';
let firstId;
if (hasPriorId) {
  const first = history.ensureActiveChatId(historyInput);
  assert.equal(first.ok, true);
  firstId = first.chatId;
}
ctx.lsSet('project.planning.channel.vabes', defaults[0]);
ctx.lsSet('project.planning.architectModel.vabes', defaults[1]);
ctx.savePlanningChannel(project, original[0], thread);
ctx.savePlanningArchitectModel(project, original[1], thread);
expect('A before any send', selection(ctx), original);
await ctx.startNamedPlanningChat(project, thread);
expect('B immediately after New chat', selection(ctx), defaults);
const [archivedA] = history.listChatHistory(historyInput).rows;
assert.equal(archivedA.name, 'Original');
ctx = loadPage();
expect('B after reload before first send', selection(ctx), defaults);
expect('B first send selection', [...await ctx.submitSelection(project, thread)], defaults);
const second = ctx.planningUiChatId(project, thread);
assert.ok(second && second !== firstId);
// Supply history content locally after observing request selection.
storage.setItem(activeKey, JSON.stringify([{ role: 'user', text: 'Second conversation' }]));
expect('B after first send', selection(ctx), defaults);
const archivedB = openSaved(archivedA.id);
const restoredId = ctx.planningUiChatId(project, thread);
if (hasPriorId) expect('restored A has original identity', restoredId, firstId);
expect('restored A before its own send', selection(ctx), original);
expect('A first send selection', [...await ctx.submitSelection(project, thread)], original);
const idAfterSend = ctx.planningUiChatId(project, thread);
assert.ok(idAfterSend && idAfterSend !== second);
const savedAfterSend = openSaved(archivedB);
expect('restored B has second identity', ctx.planningUiChatId(project, thread), second);
ctx.savePlanningChannel(project, 'claude', thread, second);
ctx.savePlanningArchitectModel(project, '', thread, second);
ctx = loadPage();
expect('B explicit provider default after reload', selection(ctx), ['claude', '']);
expect('B explicit default omits request model', ctx.planningOwlArchitectModel(project, thread, second), undefined);
openSaved(savedAfterSend);
expect('A identity after round trip', ctx.planningUiChatId(project, thread), idAfterSend);
expect('A unaffected by B override', selection(ctx), original);
console.log(JSON.stringify({ mismatches: failed }));
process.exitCode = Number(failed > 0);
