import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function section(start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return html.slice(a, b);
}
const source = [
  section('const PLANNING_BACKUP_LOADED=', 'function planningNamedChatBusy('),
  section('const ARCHITECT_MODE_LS=', 'function loadPlanningChannel('),
  section('async function submitProjectPlanningMessage(', 'function parseRouteHash('),
].join('\n');
const tick = () => new Promise(resolve => setImmediate(resolve));
const thread = 'project-architect';
const scope = 'vabes|' + thread;
const metaKey = 'vabes.chats.active.v1.' + scope;
const messagesKey = 'tb6.messages.' + scope;
const previous = { id: 'original', role: 'user', text: 'Earlier', at: 10 };
const confirmed = {
  stamp: 20, messages: [previous], history: [], activeMeta: { chatId: 'persisted', createdAt: 10 },
  contextLimit: 12, threadsMeta: [], activeThread: thread,
};

function fixture({ storageFails = false } = {}) {
  const storage = new Map(), requests = [], renders = [], timers = new Map(), timeouts = new Map(), toasts = [];
  const noOp = () => {};
  let nextTimer = 0, nextMessage = 0;
  const readRows = () => JSON.parse(storage.get(messagesKey) || '[]');
  const planningForm = { dataset: { planningDraftScope: '', planningKey: 'vabes' } };
  const doc = {
    activeElement: {
      matches: sel => sel === '[data-planning-input]',
      closest: sel => (sel === '[data-planning-form]' ? planningForm : null),
    },
    querySelector: () => null,
  };
  const context = {
    URLSearchParams, document: doc, TOKEN: 'fixture-token',
    LANG: 'en', SEC: 'chats', D: { projects: [{ key: 'vabes' }] },
    CHATS_VOICE_MODE: null, CHATS_VOICE: null, CHATS_VOICE_CALL: null, PLANNING_DICTATION: false,
    PLANNING_BUSY: false, PLANNING_BUSY_CHATS: new Map(),
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    ls: (key, fallback) => storage.get('tb6.' + key) ?? fallback,
    lsSet: (key, value) => storage.set('tb6.' + key, value),
    resolvePlanningProjectKey: key => key,
    chatsHubProjectKey: () => 'vabes',
    activePlanningDraftScope: () => '',
    isPlanningChatVisible: (key, tid) => key === 'vabes' && tid === thread,
    refreshChatsTranscriptWhileTerminal: () => false,
    CHATS_TRANSCRIPT_VIEW: null,
    planningMessagesThreadId: () => thread,
    planningHistoryScope: (key, id) => key + '|' + id,
    planningBusyChatKey: (key, id) => key + '|' + id,
    isPlanningChatBusy: (key, id) => context.PLANNING_BUSY_CHATS.has(context.planningBusyChatKey(key, id)),
    planningThreadMessagesKey: (key, id) => 'messages.' + key + '|' + id,
    planningActiveThreadKey: key => 'active.' + key,
    planningThreadsMetaKey: key => 'threads.' + key,
    getPlanningActiveThread: () => thread,
    loadPlanningThreadsMeta: () => [],
    setPlanningActiveThread: noOp,
    VabesChatsHub: { ensureActiveChatId() {
      const meta = JSON.parse(storage.get(metaKey) || '{}');
      const chatId = meta.chatId || 'local-new';
      storage.set(metaKey, JSON.stringify({ ...meta, chatId }));
      return { ok: true, chatId };
    } },
    chatsVoiceChatIdentity: () => storage.get(metaKey) || null,
    planningRouteToArchitectProvider: route => route,
    loadPlanningChannel: () => 'codex',
    loadPlanningModel: noOp, loadPlanningExecutorPower: noOp, loadPlanningHero: noOp,
    syncChatsSidebarBusy: noOp, startPlanningBusyClock: noOp, stopPlanningBusyClock: noOp,
    renderChatsPage(force) { renders.push({ force, rows: readRows() }); },
    renderProjectPage: noOp, scrollPlanningChatToEnd: noOp, scrollChatsHubToEnd: noOp,
    speakChatsVoiceTurn: noOp, toast: message => toasts.push(message),
    pushProjectPlanningMessage(key, row, id) {
      if (storageFails) return null;
      const rows = [...readRows(), { ...row, at: Date.now(), id: 'message-' + ++nextMessage }];
      storage.set(messagesKey, JSON.stringify(rows));
      vm.runInContext('queuePlanningChatBackup("vabes","project-architect")', context);
      return rows;
    },
    loadProjectPlanningMessages: readRows,
    planningOwlHistory: rows => rows,
    normalizePlanningAssistantReply: text => text,
    planningDuplicateAssistant: () => false,
    setTimeout(fn, ms) { const id = ++nextTimer; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    AbortSignal: { timeout(ms) {
      const controller = new AbortController();
      timeouts.set(controller.signal, { ms, abort: () => controller.abort() });
      return controller.signal;
    } },
    fetch(url, init) {
      return new Promise((resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('fixture timeout')), { once: true });
        requests.push({
          url, ...init,
          body: init.body ? JSON.parse(init.body) : undefined,
          respond(data, ok = true) { resolve({ ok, status: ok ? 200 : 500, json: async () => data }); },
        });
      });
    },
    requestPlanningOwlChat(body) {
      return new Promise(resolve => requests.push({ url: 'provider', body, respond: resolve }));
    },
  };
  vm.createContext(context);
  const send = vm.runInContext(`const META_ARCHITECT_STORAGE_KEY='meta-architect';
function getPlanningActiveThread(key){return '${thread}';}
function setPlanningActiveThread(key,t){}
function planningMessagesStoreKey(key,threadId){const tid=String(threadId||getPlanningActiveThread(key)||'architect');return tid==='architect'?META_ARCHITECT_STORAGE_KEY:String(key||'').trim();}
${source}\nsubmitProjectPlanningMessage;`, context);
  const takeTimer = ms => {
    const entry = [...timers.entries()].find(([, timer]) => timer.ms === ms);
    assert.ok(entry, 'Expected timer: ' + ms);
    timers.delete(entry[0]);
    entry[1].fn();
  };
  return {
    send: value => send('vabes', value), requests, renders, readRows, takeTimer, timeouts, toasts, storage,
    busy: () => context.PLANNING_BUSY_CHATS.size > 0,
    busyKeys: context.PLANNING_BUSY_CHATS,
    focusTerminal() {
      doc.activeElement = {
        matches: sel => sel === '[data-chat-terminal]',
        closest: sel => (sel === '[data-chat-terminal]' ? { dataset: {} } : null),
      };
    },
  };
}

test('hydration locks duplicate submits and established chat dispatch skips the archive write', async () => {
  const f = fixture();
  const sent = f.send('New question');
  assert.equal(f.busy(), true);
  assert.equal(f.busyKeys.has(scope), true);
  assert.equal(await f.send('Duplicate'), false);
  assert.equal(f.requests.length, 1);
  assert.equal(f.timeouts.get(f.requests[0].signal).ms, 4000);
  f.requests[0].respond({ state: confirmed });
  await tick();

  assert.equal(f.renders.at(-1).force, true);
  assert.deepEqual(f.renders.at(-1).rows.map(row => row.text), ['Earlier', 'New question']);
  assert.deepEqual(f.requests.map(row => row.url), ['/api/planning-chat-state?project=vabes&thread=project-architect', 'provider']);
  assert.equal(f.requests[1].body.passportReady, true);
  assert.equal(f.requests[1].body.chatId, 'persisted');

  f.takeTimer(120);
  assert.equal(f.requests[2].method, 'POST');
  assert.equal(f.requests[2].body.messages.at(-1).text, 'New question');
  f.requests[1].respond({ ok: true, reply: 'Answer' });
  assert.equal(await sent, true);
  assert.equal(f.busy(), false);
  assert.equal(f.busyKeys.size, 0);
  f.requests[2].respond({ ok: true });
  await tick();
});

test('a fresh chat displays the message before its new passport identity is acknowledged', async () => {
  const f = fixture();
  const sent = f.send('First question');
  f.requests[0].respond({ state: null });
  await tick();
  assert.equal(f.renders.at(-1).rows.at(-1).text, 'First question');
  assert.equal(f.requests.length, 2);
  assert.equal(f.requests[1].url, '/api/planning-chat-state');
  assert.equal(f.requests[1].body.activeMeta.chatId, 'local-new');
  f.requests[1].respond({ ok: true });
  await tick();
  assert.equal(f.requests[2].url, 'provider');
  assert.equal(f.requests[2].body.passportReady, true);
  f.requests[2].respond({ ok: true, reply: 'Answer' });
  assert.equal(await sent, true);
});

test('memory command awaits durability of the exact message before writing the passport', async () => {
  const f = fixture();
  const sent = f.send('/memory goal: Keep it fast');
  f.requests[0].respond({ state: confirmed });
  await tick();
  assert.equal(f.requests.length, 2);
  assert.equal(f.requests[1].url, '/api/planning-chat-state');
  const message = f.requests[1].body.messages.at(-1);
  f.requests[1].respond({ ok: true });
  await tick();
  assert.match(f.requests[2].url, /^\/api\/planning-passport\?/);
  f.requests[2].respond({ ok: true, revision: 4 });
  await tick();
  assert.equal(f.requests[3].url, '/api/planning-passport');
  assert.equal(f.requests[3].body.chatId, 'persisted');
  assert.equal(f.requests[3].body.messageId, message.id);
  f.requests[3].respond({ ok: true });
  assert.equal(await sent, true);
  assert.equal(f.readRows().at(-1).role, 'system');
  assert.equal(f.requests.some(row => row.url === 'provider'), false);
});

test('an unresponsive backup is bounded and does not block a normal request indefinitely', async () => {
  const f = fixture();
  const sent = f.send('Question');
  f.requests[0].respond({ state: null });
  await tick();
  const timeout = f.timeouts.get(f.requests[1].signal);
  assert.equal(timeout.ms, 4000);
  timeout.abort();
  await tick();
  assert.equal(f.requests[2].url, 'provider');
  assert.equal(f.requests[2].body.passportReady, false);
  f.requests[2].respond({ ok: true, reply: 'Answer' });
  assert.equal(await sent, true);
  assert.equal(f.busy(), false);
});

test('a local storage failure releases busy and leaves the draft for the form to restore', async () => {
  const f = fixture({ storageFails: true });
  const sent = f.send('Question');
  f.requests[0].respond({ state: null });
  assert.equal(await sent, false);
  assert.equal(f.busy(), false);
  assert.equal(f.busyKeys.size, 0);
  assert.equal(f.requests.length, 1);
  assert.match(f.toasts.at(-1), /was not saved/);
});

test('an externally changed named chat cannot receive the old chat’s pending reply', async () => {
  const f = fixture();
  const sent = f.send('Question');
  f.requests[0].respond({ state: confirmed });
  await tick();
  f.storage.set(metaKey, JSON.stringify({ chatId: 'other', createdAt: 200 }));
  f.storage.set(messagesKey, '[]');
  f.requests[1].respond({ ok: true, reply: 'From the other dialog' });
  assert.equal(await sent, true);
  assert.deepEqual(f.readRows(), []);
  assert.match(f.toasts.at(-1), /chat changed/);
});

test('same-thread reply refresh respects focus inside the terminal', async () => {
  const f = fixture();
  const sent = f.send('Question');
  f.requests[0].respond({ state: confirmed });
  await tick();
  assert.equal(f.renders.at(-1).force, true);
  f.focusTerminal();
  f.requests[1].respond({ ok: true, reply: 'Answer' });
  assert.equal(await sent, true);
  assert.equal(f.renders.at(-1).force, false);
  assert.equal(f.readRows().at(-1).text, 'Answer');
});


test('same-dialog transcript is updated in place while the terminal remains focused', () => {
  const inserted = [];
  const thread = { isConnected: true, replaceChildren: (...children) => inserted.push(children) };
  const view = { key: 'vabes', threadId: 'project-architect', dialog: 'named-1', thread, context: { busy: true } };
  let currentDialog = view.dialog;
  const message = { text: 'Visible reply' };
  const context = {
    CHATS_TRANSCRIPT_VIEW: view, PLANNING_BUSY: false, PLANNING_COMPOSE_DEFER_RENDER: false,
    PLANNING_BUSY_CHATS: new Map(), planningBusyChatKey: (key, id) => `${key}|${id}`,
    isPlanningChatBusy: (key, id) => context.PLANNING_BUSY_CHATS.has(context.planningBusyChatKey(key, id)),
    chatsHubProjectKey: () => 'vabes', planningMessagesThreadId: () => view.threadId,
    chatsVoiceChatIdentity: () => currentDialog, loadProjectPlanningMessages: () => [message],
    document: { createElement() { return { content: { querySelector: () => ({ childNodes: [message] }) } }; } },
    VabesProjectPlanLaunch: { renderPlanningPanel(ctx) { assert.equal(ctx.busy, false); assert.equal(ctx.messages[0], message); } },
  };
  vm.createContext(context);
  const update = vm.runInContext(section('function refreshChatsTranscriptWhileTerminal(', 'let CHATS_VOICE=null;')
    + '\nrefreshChatsTranscriptWhileTerminal;', context);
  assert.equal(update(view.key, view.threadId), true);
  assert.deepEqual(inserted, [[message]]);
  assert.equal(context.PLANNING_COMPOSE_DEFER_RENDER, true);
  currentDialog = 'named-2';
  assert.equal(update(view.key, view.threadId), false);
  assert.equal(inserted.length, 1);
});
