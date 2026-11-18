import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createChatsVoiceController } from './chats-voice-controller.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function section(start, end) {
  const first = html.indexOf(start);
  const last = html.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, `production source boundaries: ${start}`);
  return html.slice(first, last);
}
const production = [
  section('let CHATS_VOICE=null;', 'let CHATS_CALL_AT='),
  section('function getPlanningActiveThread(', 'function ensureMetaArchitectChannel('),
  section('function setChatsHubProjectKey(', 'function chatsTerminalChannelStorageKey('),
  section('function getChatsVoiceController(){', 'function planningHistoryScope('),
  section('function planningHistoryScope(', 'const PLANNING_BACKUP_LOADED='),
  section('const ARCHITECT_MODE_LS=', 'function loadPlanningChannel('),
  section('async function submitProjectPlanningMessage(', 'function parseRouteHash('),
  section('function planningBusyChatKey(key,threadId){', 'function planningBusyChatStarts('),
  section(' let CHAT_MESSAGE_SPEECH=null,CHAT_MESSAGE_AUDIO=null;', " document.addEventListener('click',async event=>{const btn="),
].join('\n');
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
  const storage = new Map();
  const saved = [], requests = [], recognitions = [], spoken = [];
  const listeners = new Map();
  class Recognition {
    constructor() { recognitions.push(this); }
    start() {}
    abort() { this.aborted = true; }
    final(text) {
      this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
    }
  }
  class Utterance { constructor(text) { this.text = text; } }
  const doc = {
    hidden: false,
    querySelector() { return null; },
    addEventListener(name, fn) { listeners.set(name, fn); },
    removeEventListener(name, fn) { if (listeners.get(name) === fn) listeners.delete(name); },
  };
  const noop = () => {};
  const context = {
    TextEncoder, console, document: doc, window: { addEventListener() {} },
    SpeechRecognition: Recognition, SpeechSynthesisUtterance: Utterance,
    speechSynthesis: { speak(value) { spoken.push(value); }, cancel() {} },
    // MAIN-CHATS-TTS fixture bridge: ticket tests use immediate fake playback; integration tests cover real MP3 lifecycle.
    VabesChatsHub: { createChatsVoiceController, chatsCallBargeInFromVoiceSetting: () => 'off', ensureActiveChatId: () => ({ ok: true, chatId: 'fixture-chat' }), createChatsVoiceIntegration: () => ({
      synthesis: { speak(value) { spoken.push(value); }, cancel() {} }, Utterance, cancel() {},
    }) },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    ls: (key, fallback) => storage.get(key) ?? fallback,
    lsSet: (key, value) => storage.set(key, value),
    LANG: 'ru', SEC: 'chats', CHATS_FOCUS_KEY: 'vabes',
    D: { projects: [{ key: 'vabes' }, { key: 'another' }] },
    PLANNING_BUSY: false, PLANNING_DICTATION: false, PLANNING_BUSY_CHATS: new Map(),
    CHATS_CALL_LOBBY_COLLAPSED: true,
    chatsHubProjectKey: () => context.CHATS_FOCUS_KEY,
    resolvePlanningProjectKey: key => key,
    planningActiveThreadKey: key => `thread:${key}`,
    planningMessagesThreadId: (key, thread) => thread || storage.get(`thread:${key}`) || 'architect',
    planningRouteToArchitectProvider: value => value,
    loadPlanningChannel: () => 'codex',
    loadPlanningModel: () => '', loadPlanningExecutorPower: () => '', loadPlanningHero: () => '',
    planningBusyChatKey: (key, thread) => `${key}|${thread}`,
    pushProjectPlanningMessage(key, row, thread) { saved.push({ key, thread, ...row }); return saved; },
    loadProjectPlanningMessages: (key, thread) => saved.filter(row => row.key === key && row.thread === thread),
    planningOwlHistory: rows => rows,
    normalizePlanningAssistantReply: text => text,
    planningDuplicateAssistant: () => false,
    requestPlanningOwlChat(body) { return new Promise(resolve => requests.push({ body, resolve })); },
    toast: noop, queuePlanningChatBackup: noop, syncChatsSidebarBusy: noop,
    ensurePlanningChatBackup: async () => {}, flushPlanningChatBackup: async () => {},
    PLANNING_BACKUP_DIRTY: new Set(), PLANNING_BACKUP_SENDING: new Set(), PLANNING_BACKUP_LOADED: new Set(),
    planningBackupId: (key, thread) => `${key}|${thread}`,
    startPlanningBusyClock: noop, stopPlanningBusyClock: noop,
    startChatsCallTimer: noop, stopChatsCallTimer: noop,
    renderProjectPage: noop, scrollPlanningChatToEnd: noop, scrollChatsHubToEnd: noop,
    $: () => null,
  };
  vm.createContext(context);
  vm.runInContext(production + `
    const META_ARCHITECT_STORAGE_KEY='meta-architect';
    function planningMessagesStoreKey(key,threadId){const tid=String(threadId||getPlanningActiveThread(key)||'architect');return tid==='architect'?META_ARCHITECT_STORAGE_KEY:String(key||'').trim();}
    function syncChatsVoiceUi(){ if(typeof syncChatsVoiceTurn==='function')syncChatsVoiceTurn(); }
    function renderChatsPage(){ syncChatsVoiceUi(); }
    globalThis.fixtureApi={
      start:()=>toggleChatsVoice('call'), stop:endChatsCall,
      controller:()=>getChatsVoiceController(), send:submitProjectPlanningMessage,
      select:(key,thread)=>{setChatsHubProjectKey(key);setPlanningActiveThread(key,thread);},
      named:(stamp)=>{const key=chatsHubProjectKey(),thread=planningMessagesThreadId(key);localStorage.setItem('vabes.chats.active.v1.'+planningHistoryScope(key,thread),JSON.stringify({createdAt:stamp}));setPlanningActiveThread(key,thread);},
      sync:()=>syncChatsVoiceTurn(),
    };`, context);
  return { ...context.fixtureApi, context, saved, requests, recognitions, spoken, listeners, document: doc };
}

for (const response of [{ ok: true, reply: 'Old reply', source: 'codex' }, { ok: false, message: 'Old timeout' }]) {
  test(`production ${response.ok ? 'reply' : 'error'} after hangup/restart stays visible but cannot speak in the new call`, async () => {
    const f = fixture();
    try {
      f.start(); f.recognitions.at(-1).final('Question'); await tick();
      assert.equal(f.requests.length, 1);
      f.stop(); f.start();
      f.requests[0].resolve(response); await tick();
      assert.equal(f.spoken.length, 0);
      assert.equal(f.controller().state, 'listening');
      assert.ok(f.saved.some(row => row.text === (response.reply || response.message)));
    } finally { f.controller().dispose(); }
  });
}

test('production pending reply is invalidated by a chat switch, including switching back before completion', async () => {
  const f = fixture();
  try {
    f.select('vabes', 'project-architect'); f.start();
    f.recognitions.at(-1).final('Question'); await tick();
    f.select('another', 'project-architect');
    assert.equal(f.controller().active, false);
    assert.equal(f.controller().state, 'idle');
    assert.equal(f.recognitions.at(-1).aborted, true);
    f.select('vabes', 'project-architect'); f.start();
    assert.equal(f.controller().state, 'listening');
    f.requests[0].resolve({ ok: true, reply: 'Saved old chat answer', source: 'codex' }); await tick();
    assert.equal(f.spoken.length, 0);
    assert.ok(f.saved.some(row => row.key === 'vabes' && row.thread === 'project-architect' && row.text === 'Saved old chat answer'));
  } finally { f.controller().dispose(); }
});

test('production pending reply cannot cross named sessions of the same architect thread', async () => {
  const f = fixture();
  try {
    f.named(10); f.start(); f.recognitions.at(-1).final('Question'); await tick();
    f.named(20); f.named(10);
    f.requests[0].resolve({ ok: true, reply: 'Old named session', source: 'codex' }); await tick();
    assert.equal(f.spoken.length, 0);
    assert.ok(f.saved.some(row => row.text === 'Old named session'));
  } finally { f.controller().dispose(); }
});

test('leaving Chats during a pending reply ends the call even when the conversation identity is unchanged', async () => {
  const f = fixture();
  try {
    f.start(); f.recognitions.at(-1).final('Question'); await tick();
    assert.equal(f.controller().state, 'thinking');
    f.context.SEC = 'project'; f.sync();
    assert.equal(f.controller().active, false);
    assert.equal(f.controller().state, 'idle');
    f.requests[0].resolve({ ok: true, reply: 'Saved after section leave', source: 'codex' }); await tick();
    assert.equal(f.spoken.length, 0);
    assert.ok(f.saved.some(row => row.text === 'Saved after section leave'));
  } finally { f.controller().dispose(); }
});

test('production current voice turn speaks exactly once and resumes one microphone after playback', async () => {
  const f = fixture();
  try {
    f.start(); const recognition = f.recognitions.at(-1);
    recognition.final('Question'); recognition.final('Duplicate final'); await tick();
    assert.equal(f.requests.length, 1);
    f.requests[0].resolve({ ok: true, reply: 'Current answer', source: 'codex' }); await tick();
    assert.equal(f.spoken.length, 1);
    assert.equal(f.spoken[0].text, 'Current answer');
    assert.equal(f.saved.filter(row => row.role === 'assistant').length, 1);
    f.spoken[0].onend(); f.spoken[0].onend();
    assert.equal(f.recognitions.length, 2);
    assert.equal(f.controller().state, 'listening');
  } finally { f.controller().dispose(); }
});

test('a typed request submitted before a call cannot acquire playback rights when its reply arrives', async () => {
  const f = fixture();
  try {
    const done = f.send('vabes', 'Earlier typed question');
    await tick(); assert.equal(f.requests.length, 1); f.start();
    f.requests[0].resolve({ ok: true, reply: 'Typed answer', source: 'codex' }); await done;
    assert.equal(f.spoken.length, 0);
    assert.ok(f.saved.some(row => row.text === 'Typed answer'));
  } finally { f.controller().dispose(); }
});

test('explicit playback and interruption still work without a request ticket', () => {
  const f = fixture();
  try {
    f.start(); assert.equal(f.controller().speak('Explicit playback').ok, true);
    assert.equal(f.spoken.length, 1);
    assert.equal(f.controller().interrupt().ok, true);
    assert.equal(f.controller().state, 'listening');
    f.spoken[0].onend(); assert.equal(f.recognitions.length, 2);
  } finally { f.controller().dispose(); }
});
