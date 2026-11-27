import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { patchMainChatsTtsIndex, patchMainChatsTtsBundler, patchMainChatsTtsController } from '../../tools/prepare-main-chats-tts-integration.mjs';
import { createChatsVoiceIntegration, chatsVoiceErrorText, chatsVoicePlaybackText } from './chats-voice-integration.mjs';
import { messagePlaybackErrorText } from '../voice-cpu-pilot/message-playback.mjs';

const source = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const html = patchMainChatsTtsIndex(source);
const controllerSource = patchMainChatsTtsController(fs.readFileSync(new URL('./chats-voice-controller.mjs', import.meta.url), 'utf8'));
const { createChatsVoiceController } = await import('data:text/javascript;base64,' + Buffer.from(controllerSource).toString('base64'));
const tick = () => new Promise(resolve => setImmediate(resolve));
function section(start, end) {
  const a = html.indexOf(start), b = html.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start); return html.slice(a, b);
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

function fixture({ failure } = {}) {
  const storage = new Map(), requests = [], saved = [], microphones = [], audio = [], ttsRequests = [], toasts = [];
  const noop = () => {};
  class Recognition {
    constructor() { microphones.push(this); }
    start() {} abort() { this.aborted = true; }
    final(text) { this.onresult?.({ results: [Object.assign([{ transcript: text }], { isFinal: true })] }); }
  }
  class Audio {
    constructor(src) { this.src = src; audio.push(this); }
    play() { queueMicrotask(() => this.onplaying?.()); return Promise.resolve(); }
    pause() { this.paused = true; }
    load() {} removeAttribute() {}
  }
  const document = { hidden: false, querySelector: () => null, addEventListener: noop, removeEventListener: noop };
  const wavBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45, 0x66, 0x6d, 0x74, 0x20, 0x10, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x44, 0xac, 0x00, 0x00, 0x88, 0x58, 0x01, 0x00, 0x02, 0x00, 0x10, 0x00, 0x64, 0x61, 0x74, 0x61, 0x00, 0x00, 0x00, 0x00]);
  const fixtureFetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (String(url).includes('/api/tts')) {
      ttsRequests.push({ ...body, op: 'tts-local' });
      return new Response(wavBytes, { headers: { 'content-type': 'audio/wav' } });
    }
    ttsRequests.push(body);
    if (body.op === 'status') return Response.json({ ok: true, owl: { voice: { provider: 'elevenlabs', voiceRu: 'voice123', model: 'eleven_flash_v2_5', speakReplies: true }, eleven: { configured: true } } });
    if (failure) return Response.json({ ok: false, error: failure }, { status: 429 });
    return new Response(new Uint8Array([73, 68, 51]), { headers: { 'content-type': 'audio/mpeg' } });
  };
  const context = {
    console, TextEncoder, Blob, Response, AbortController, setTimeout, clearTimeout, document,
    window: { addEventListener: noop }, TOKEN: 'fixture-token', Audio,
    URL: { createObjectURL: () => 'blob:fixture', revokeObjectURL: noop },
    fetch: fixtureFetch,
    messagePlaybackErrorText,
    SpeechRecognition: Recognition,
    speechSynthesis: { speak() { throw new Error('Implicit browser TTS'); }, cancel() {} },
    SpeechSynthesisUtterance: class {},
    VabesChatsHub: {
      createChatsVoiceController, chatsCallBargeInFromVoiceSetting: () => 'off', chatsVoiceErrorText, chatsVoicePlaybackText, ensureActiveChatId: () => ({ ok: true, chatId: 'fixture-chat' }),
      createChatsVoiceIntegration: options => createChatsVoiceIntegration({
        ...options, Audio, Blob, URL: context.URL, fetch: fixtureFetch, getToken: () => context.TOKEN,
      }),
    },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    ls: (key, fallback) => storage.get(key) ?? fallback, lsSet: (key, value) => storage.set(key, value),
    LANG: 'ru', SEC: 'chats', CHATS_FOCUS_KEY: 'vabes', D: { projects: [{ key: 'vabes' }, { key: 'other' }] },
    PLANNING_BUSY: false, PLANNING_DICTATION: false, PLANNING_BUSY_CHATS: new Map(), CHATS_CALL_LOBBY_COLLAPSED: true,
    chatsHubProjectKey: () => context.CHATS_FOCUS_KEY, resolvePlanningProjectKey: key => key,
    planningActiveThreadKey: key => `thread:${key}`,
    planningMessagesThreadId: (key, thread) => thread || storage.get(`thread:${key}`) || 'architect',
    planningRouteToArchitectProvider: value => value, loadPlanningChannel: () => 'codex',
    loadPlanningModel: () => '', loadPlanningExecutorPower: () => '', loadPlanningHero: () => '',
    planningBusyChatKey: (key, thread) => `${key}|${thread}`,
    pushProjectPlanningMessage(key, row, thread) { saved.push({ key, thread, ...row }); return saved; },
    loadProjectPlanningMessages: (key, thread) => saved.filter(r => r.key === key && r.thread === thread),
    planningOwlHistory: rows => rows, normalizePlanningAssistantReply: text => text, planningDuplicateAssistant: () => false,
    requestPlanningOwlChat: body => new Promise(resolve => requests.push({ body, resolve })),
    toast: message => toasts.push(message), queuePlanningChatBackup: noop, syncChatsSidebarBusy: noop,
    ensurePlanningChatBackup: async () => {}, flushPlanningChatBackup: async () => {},
    PLANNING_BACKUP_DIRTY: new Set(), PLANNING_BACKUP_SENDING: new Set(), PLANNING_BACKUP_LOADED: new Set(),
    planningBackupId: (key, thread) => `${key}|${thread}`,
    startPlanningBusyClock: noop, stopPlanningBusyClock: noop, startChatsCallTimer: noop, stopChatsCallTimer: noop,
    renderProjectPage: noop, scrollPlanningChatToEnd: noop, scrollChatsHubToEnd: noop,
    $: () => null,
  };
  vm.createContext(context);
  vm.runInContext(production + `
    globalThis.VabesMessagePlayback={
      messagePlaybackErrorText,
      createMessagePlayback:()=>{
        let current=null;
        return {
          speak(text){ const a=new Audio('blob:'+text); a.onended=()=>{}; current=a; return Promise.resolve({status:'completed',engine:'local'}); },
          cancel(){ current?.pause(); current=null; },
          selectProvider(p){return p;}, get playback(){return{state:'idle'};}
        };
      }
    };
    globalThis.fetch=fetch;
    const META_ARCHITECT_STORAGE_KEY='meta-architect';
    function planningMessagesStoreKey(key,threadId){const tid=String(threadId||getPlanningActiveThread(key)||'architect');return tid==='architect'?META_ARCHITECT_STORAGE_KEY:String(key||'').trim();}
    function syncChatsVoiceUi(){syncChatsVoiceTurn();}
    function renderChatsPage(){syncChatsVoiceUi();}
    globalThis.api={start:()=>toggleChatsVoice('call'),stop:endChatsCall,controller:getChatsVoiceController,send:submitProjectPlanningMessage,
      select:(key,thread)=>{setChatsHubProjectKey(key);setPlanningActiveThread(key,thread);},
      named:stamp=>{const key=chatsHubProjectKey(),thread=planningMessagesThreadId(key);localStorage.setItem('vabes.chats.active.v1.'+planningHistoryScope(key,thread),JSON.stringify({createdAt:stamp}));setPlanningActiveThread(key,thread);},
      sync:syncChatsVoiceUi,listen:playChatMessageText,error:()=>CHATS_VOICE_ERROR,
      dispose:()=>{CHATS_VOICE?.dispose();stopChatMessageSpeech();CHATS_TTS_BRIDGE?.dispose();}
    };`, context);
  assert.ok(vm.runInContext('globalThis.VabesMessagePlayback?.createMessagePlayback', context));
  const api = vm.runInContext('globalThis.api', context);
  return { ...api, context, requests, saved, microphones, audio, ttsRequests, toasts };
}

test('candidate shared-file transformations are idempotent, parse and retain turn tickets', () => {
  assert.equal(patchMainChatsTtsIndex(html), html);
  assert.ok(html.includes('ticket!==CHATS_VOICE_TURN'));
  assert.ok(html.includes("if(v!=='chats'&&CHATS_VOICE?.active&&CHATS_VOICE_MODE!=='wake')CHATS_VOICE.stop()"));
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const body = match[2].trim();
    if (!body || /\btype\s*=\s*["']module["']/i.test(match[1]) || /^\s*import\s/m.test(body)) continue;
    new vm.Script(body);
  }
  const bundler = patchMainChatsTtsBundler(fs.readFileSync(new URL('../../tools/build-chats-hub.mjs', import.meta.url), 'utf8'));
  assert.equal(patchMainChatsTtsBundler(bundler), bundler);
  assert.match(bundler, /fs.readFileSync\(ttsPath/);
  assert.match(bundler, /fs.readFileSync\(voiceIntegrationPath/);
});

test('candidate actual request glue speaks one answer once through ElevenLabs and resumes microphone', async () => {
  const f = fixture();
  try {
    f.start(); f.microphones[0].final('Вопрос'); f.microphones[0].final('Дубль'); await tick();
    assert.equal(f.requests.length, 1); f.requests[0].resolve({ ok: true, reply: 'Готово.', source: 'codex' }); await tick();
    assert.equal(f.audio.length, 1); assert.equal(f.ttsRequests.filter(r => r.op === 'tts').length, 1);
    const ended = f.audio[0].onended; ended(); await tick(); ended(); await tick();
    assert.equal(f.controller().state, 'listening'); assert.equal(f.microphones.length, 2);
  } finally { f.dispose(); }
});

for (const mode of ['hangup', 'chat', 'named', 'section']) {
  test(`candidate ${mode} cancels active audio, not only pending model replies`, async () => {
    const f = fixture();
    try {
      f.select('vabes', 'project-architect'); f.start(); f.controller().speak('Текущая речь'); await tick();
      const audio = f.audio[0], ended = audio.onended;
      if (mode === 'hangup') f.stop();
      if (mode === 'chat') f.select('other', 'project-architect');
      if (mode === 'named') f.named(999);
      if (mode === 'section') { f.context.SEC = 'project'; f.sync(); }
      await tick(); ended(); await tick();
      assert.equal(audio.paused, true); assert.equal(f.controller().state, 'idle');
      assert.equal(f.microphones.length, 1);
    } finally { f.dispose(); }
  });
}

test('candidate late model reply after hangup and new call remains saved but silent', async () => {
  const f = fixture();
  try {
    f.start(); f.microphones[0].final('Вопрос'); await tick(); f.stop(); f.start();
    f.requests[0].resolve({ ok: true, reply: 'Запоздало', source: 'codex' }); await tick();
    assert.ok(f.saved.some(r => r.text === 'Запоздало')); assert.equal(f.ttsRequests.length, 0);
    assert.equal(f.controller().state, 'listening');
  } finally { f.dispose(); }
});

test('async passport hydration cannot give an earlier typed message the rights of a newly started call', async () => {
  const f = fixture(); let ready;
  try {
    f.context.ensurePlanningChatBackup = () => new Promise(resolve => { ready = resolve; });
    const done = f.send('vabes', 'До звонка'); f.start(); ready(); await tick();
    f.requests[0].resolve({ ok: true, reply: 'Поздний ответ', source: 'codex' }); await done; await tick();
    assert.equal(f.ttsRequests.length, 0); assert.equal(f.controller().state, 'listening');
  } finally { f.dispose(); }
});

test('candidate message listen button shares playback and stops on second click or chat change', async () => {
  const f = fixture(), states = [];
  const button = { setAttribute: (name, value) => states.push(value) };
  try {
    f.select('vabes', 'project-architect'); f.listen('Прочитать', button); await tick();
    assert.equal(f.audio.length, 1); const ended = f.audio[0].onended;
    f.listen('Прочитать', button); await tick(); ended(); await tick();
    assert.equal(states.at(-1), 'false'); assert.equal(f.audio[0].paused, true);
    f.listen('Ещё', button); await tick(); f.select('other', 'project-architect'); await tick();
    assert.equal(states.at(-1), 'false'); assert.equal(f.audio[1].paused, true);
  } finally { f.dispose(); }
});

test('candidate mic toggle during speech cannot rearm recognition; mute + interrupt has explicit state', async () => {
  const f = fixture();
  try {
    f.start(); f.controller().speak('Речь'); await tick();
    f.controller().setMicMuted(true); f.controller().setMicMuted(false);
    assert.equal(f.microphones.length, 1); assert.equal(f.controller().state, 'speaking');
    f.controller().setMicMuted(true); assert.equal(f.controller().interrupt().ok, true);
    assert.equal(f.controller().state, 'mic-off'); assert.equal(f.microphones.length, 1);
    f.controller().setMicMuted(false); assert.equal(f.microphones.length, 2);
  } finally { f.dispose(); }
});

test('candidate quota failure is retained for UI and has no browser fallback', async () => {
  const f = fixture({ failure: 'daily-limit' });
  try {
    f.start(); f.controller().speak('Речь'); await tick();
    assert.equal(f.error(), 'daily-limit'); assert.match(f.toasts.at(-1), /Лимит/);
    assert.equal(f.controller().state, 'error'); assert.equal(f.audio.length, 0);
  } finally { f.dispose(); }
});
