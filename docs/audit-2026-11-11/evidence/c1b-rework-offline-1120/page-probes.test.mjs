import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../../../../.worktrees/rc-aud-4/app/', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const prefs = await import(new URL('lib/planning-architect-choice.mjs', root));

function fragment(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start + from.length);
  assert.ok(start >= 0 && end > start, `Missing page fragment ${from}`);
  return html.slice(start, end);
}

test('serviceV2 selects only preferences supported by both the chat and project', () => {
  const scope = { chat: 'claude', thread: 'claude', project: 'claude', model: '' };
  const context = createContext({
    D: { owl: { settings: { chat: { serviceV2: true } } } }, VabesChatsConvPage: {},
    planningUiChatId: () => 'chat',
    loadPlanningChannel: (_key, thread, chat) => chat ? scope.chat : thread ? scope.thread : scope.project,
    loadPlanningArchitectModel: () => '', planningOwlArchitectModel: () => scope.model || undefined,
  });
  runInContext(fragment('function planningConvServiceAllowed(', 'function planningProviderStatusLine('), context);
  const allowed = () => context.planningConvServiceAllowed('vabes', 'thread');
  assert.equal(allowed(), true);
  scope.chat = 'cursor';
  assert.equal(allowed(), false);
  scope.chat = scope.thread = 'cursor';
  assert.equal(allowed(), false);
  scope.project = 'cursor';
  scope.model = 'explicit';
  assert.equal(allowed(), false);
  scope.model = '';
  context.D.owl.settings.chat.serviceV2 = false;
  assert.equal(allowed(), false);
});

test('provider metadata coalesces refresh and expires the cached result', async () => {
  let now = 10_000;
  let release;
  let calls = 0;
  let renders = 0;
  const context = createContext({
    Date: { now: () => now }, SEC: 'chats',
    requestPlanningOwlChat() {
      calls++;
      return new Promise(resolve => { release = resolve; });
    },
    renderChatsPage() { renders++; },
    planningArchitectPrefs: () => ({
      shouldRefreshPlanningOwlMeta: args => prefs.shouldRefreshPlanningOwlMeta({ ...args, now }),
    }),
  });
  runInContext(fragment('let PLANNING_ARCHITECT_OWL=null;', 'function planningConvServiceAllowed('), context);
  const one = context.refreshPlanningArchitectOwlMeta();
  const two = context.refreshPlanningArchitectOwlMeta();
  assert.equal(calls, 1);
  release({ owl: { available: true } });
  assert.equal((await one).available, true);
  assert.equal((await two).available, true);
  assert.equal((await context.refreshPlanningArchitectOwlMeta()).available, true);
  assert.equal(renders, 1);
  now += 3_600_000;
  const next = context.refreshPlanningArchitectOwlMeta();
  assert.equal(calls, 2);
  release({ owl: { available: false } });
  assert.equal((await next).available, false);
  assert.equal(renders, 2);
});
