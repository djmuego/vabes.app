import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createChatInteractionSounds } from '../chat-interaction-sounds.mjs';
import { createSoundEventState, applySoundEvent } from '../sound-events.mjs';

export const sourceRoot = process.env.CHAT_SOUND_PROOF_SOURCE_ROOT || fileURLToPath(new URL('../../../', import.meta.url));
export const originals = Object.fromEntries([
  'app/lib/chats-voice-controller.mjs', 'app/lib/chats-local-recognition.mjs', 'app/index.html', 'app/owl-dashboard.js',
].map(file => [file, readFileSync(resolve(sourceRoot, file), 'utf8').replace(/\r\n/g, '\n')]));

function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, `Hook anchor drifted: ${before.slice(0, 80)}`);
  return source.replace(before, after);
}

export const sendHook = "  if(r?.ok===true&&messageId)try{globalThis.VabesChatSounds?.messageAccepted({messageId:chatIdentity.chatId+':'+messageId,accepted:true});}catch{}\n";
export const nativeHook = `    rec.onstart = () => {
      if (!active || disposed || epoch !== generation || recognition !== rec || micMuted || document?.hidden) return;
      try { options.onMicrophoneReady?.({ generation: epoch }); } catch {}
    };
`;

/** Proposed owner hunks only. This function never writes a shared file. */
export function proposedSources() {
  let voice = originals['app/lib/chats-voice-controller.mjs'];
  voice = replaceOnce(voice, ' *   onState?: (state: string, detail?: string) => void,',
    ' *   onState?: (state: string, detail?: string) => void,\n *   onMicrophoneReady?: (event: { generation: number }) => void,');
  voice = replaceOnce(voice, '    current.onresult = null;', '    current.onstart = null;\n    current.onresult = null;');
  voice = replaceOnce(voice, '    rec.onresult = (event) => {', nativeHook + '    rec.onresult = (event) => {');
  let local = originals['app/lib/chats-local-recognition.mjs'];
  local = replaceOnce(local, '    onresult = null;', '    onstart = null;\n    onresult = null;');
  local = replaceOnce(local, '      this.sessionId = result.sessionId;', `      this.sessionId = result.sessionId;
      if (this.context?.state === 'running' && typeof this.sessionId === 'string' && this.sessionId) {
        try { this.onstart?.(); } catch {}
      }`);
  local = replaceOnce(local, '        native.onresult = (event) => this.onresult?.(event);', `        native.onstart = () => {
          if (this.active && this.native === native) try { this.onstart?.(); } catch {}
        };
        native.onresult = (event) => this.onresult?.(event);`);
  let html = originals['app/index.html'];
  const catchLine = "  catch{r={ok:false,message:LANG==='en'?'The architect request failed. Try again.':'Запрос к архитектору прервался. Повтори отправку.'};}\n";
  html = replaceOnce(html, catchLine, catchLine + sendHook);
  html = replaceOnce(html, ' const audio=getChatsTtsBridge();if(!audio)return null;\n',
    ' const audio=getChatsTtsBridge();if(!audio)return null;\n const soundScope=globalThis.crypto?.randomUUID?.();\n');
  const controllerStart = html.indexOf('function getChatsVoiceController(){');
  const controllerEnd = html.indexOf('function endChatsCall(){', controllerStart);
  const controller = html.slice(controllerStart, controllerEnd);
  html = html.slice(0, controllerStart) + replaceOnce(controller, '  onTranscript:async spoken=>{',
    "  onMicrophoneReady:({generation})=>{if(soundScope)globalThis.VabesChatSounds?.microphoneReady({sessionId:soundScope+':'+generation,ready:true});},\n  onTranscript:async spoken=>{") + html.slice(controllerEnd);
  return { 'app/lib/chats-voice-controller.mjs': voice, 'app/lib/chats-local-recognition.mjs': local, 'app/index.html': html };
}

export function section(source, begin, end) {
  const start = source.indexOf(begin);
  const stop = source.indexOf(end, start + begin.length);
  assert.ok(start >= 0 && stop > start, `Source section missing: ${begin}`);
  return source.slice(start, stop);
}

export const importSource = source => import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
export const tick = () => new Promise(resolve => setImmediate(resolve));
export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

/** Fake device sink, real cue adapter. No browser, WAV decoding or audio output. */
export async function audioSink() {
  const settings = { enabled: true, volume: 0.5 };
  const starts = [];
  let hidden = false;
  const context = {
    state: 'running', currentTime: 0, destination: {}, async close() {},
    createGain() { return { gain: { value: 0, setValueAtTime(value) { this.value = value; } }, connect() {}, disconnect() {} }; },
    createBufferSource() { return {
      connect(gain) { this.gain = gain; }, disconnect() {},
      start() { starts.push(this); }, stop() { this.stopped = true; this.onended?.(); },
    }; },
  };
  const sounds = createChatInteractionSounds({ getSettings: () => settings, createContext: () => context,
    loadBuffer: async url => url.pathname.split('/').at(-1), isHidden: () => hidden, userActivation: () => ({ isActive: true }) });
  await sounds.unlockFromGesture({ type: 'pointerdown', isTrusted: true });
  return { settings, starts, sounds, finish() { starts.at(-1)?.onended?.(); },
    setHidden(value) { hidden = value; sounds.syncSettings(); }, dispose() { sounds.dispose(); } };
}

let controllerNumber = 0;
export async function voiceFixture(sink, { source = proposedSources()['app/lib/chats-voice-controller.mjs'],
  html = proposedSources()['app/index.html'], Recognition } = {}) {
  const { createChatsVoiceController } = await importSource(source);
  const recognitions = [], states = [], timers = [];
  class NativeRecognition {
    constructor() { recognitions.push(this); }
    start() {}
    abort() { this.aborted = true; }
    ready() { this.onstart?.(); }
    final(text) { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] }); }
  }
  const context = vm.createContext({
    LANG: 'en', TOKEN: 'disposable-fixture', CHATS_VOICE: null, CHATS_VOICE_MODE: 'dictate',
    CHATS_VOICE_CALL: null, CHATS_VOICE_TURN: null, CHATS_VOICE_CHAT: null, CHATS_VOICE_ERROR: '',
    crypto: { randomUUID: () => `proof-controller-${++controllerNumber}` },
    VabesChatSounds: sink.sounds, SpeechRecognition: Recognition || NativeRecognition,
    VabesChatsHub: { createChatsVoiceController(options) {
      return createChatsVoiceController({ ...options,
        setTimer(fn) { timers.push(fn); return fn; }, clearTimer() {},
      });
    } },
    getChatsTtsBridge: () => ({ synthesis: { speak() {}, cancel() {} }, Utterance: class {} }),
    document: { hidden: false, addEventListener() {}, removeEventListener() {}, querySelector: () => null },
    chatsHubProjectKey: () => 'vabes', toast() {},
    syncChatsVoiceUi() { states.push(context.CHATS_VOICE?.state); },
  });
  const controller = vm.runInContext(section(html, 'function getChatsVoiceController(){', 'function endChatsCall(){') + '\ngetChatsVoiceController();', context);
  return { controller, recognitions, states, timers };
}

export async function localFixture(sink, { mediaError, ackError, suspended = false, fallback = false } = {}) {
  const { createLocalRecognitionClass } = await importSource(proposedSources()['app/lib/chats-local-recognition.mjs']);
  const media = deferred(), ack = deferred(), calls = [], natives = [];
  const tracks = [{ stop() { this.stopped = true; } }];
  const graphs = [];
  class CaptureContext {
    constructor() { this.state = 'suspended'; this.destination = {}; this.sampleRate = 16_000; graphs.push(this); }
    async resume() { if (!suspended) this.state = 'running'; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createScriptProcessor() { return { connect() {}, disconnect() {} }; }
    async close() { this.state = 'closed'; }
  }
  class NativeRecognition {
    constructor() { natives.push(this); }
    start() {}
    abort() {}
  }
  const Recognition = createLocalRecognitionClass({ token: 'disposable-fixture',
    mediaDevices: { async getUserMedia() { if (mediaError) throw new Error(mediaError); return media.promise; } },
    AudioContextClass: CaptureContext, nativeRecognition: fallback ? NativeRecognition : undefined,
    fetchImpl: async (url, init) => {
      assert.equal(url, '/api/voice-local-stt');
      const body = JSON.parse(init.body); calls.push(body);
      return { json: async () => body.op !== 'start' ? { ok: true } : ackError ? { ok: false, error: ackError } : ack.promise };
    },
  });
  const voice = await voiceFixture(sink, { Recognition });
  return { ...voice, media, ack, calls, tracks, graphs, natives,
    releaseMedia() { media.resolve({ getTracks: () => tracks }); },
    acceptStart(sessionId = 'stt-proof') { ack.resolve({ ok: true, sessionId }); } };
}

/** Executes the actual full submit entry point, with storage/network/UI boundaries faked. */
export function submitFixture(sink, { html = proposedSources()['app/index.html'], stableId = false, storageFails = false,
  chatId = 'chat-proof', channel = 'codex' } = {}) {
  const pending = [], rows = [];
  let currentDialog = chatId, messageNumber = 0;
  let activeChannel = channel;
  const noOp = () => {};
  const context = vm.createContext({
    LANG: 'en', SEC: 'project', D: { projects: [{ key: 'vabes' }] },
    PLANNING_BUSY: false, PLANNING_BUSY_CHATS: new Map(), PLANNING_DICTATION: false,
    CHATS_VOICE_MODE: null, CHATS_VOICE: null, CHATS_VOICE_CALL: null,
    document: { querySelector: () => null }, localStorage: { getItem: () => null },
    resolvePlanningProjectKey: key => key, planningMessagesThreadId: () => 'project-architect',
    planningBusyChatKey: () => 'vabes|project-architect', planningHistoryScope: () => 'vabes|project-architect',
    activePlanningDraftScope: () => '', isPlanningChatVisible: () => false,
    isPlanningChatBusy: (key, id) => context.PLANNING_BUSY_CHATS.has(context.planningBusyChatKey(key, id)),
    refreshChatsTranscriptWhileTerminal: () => false, renderChatsPage: noOp,
    ensurePlanningChatBackup: async () => {}, flushPlanningChatBackup: async () => true,
    VabesChatsHub: { ensureActiveChatId: () => ({ ok: true, chatId }) },
    VabesChatSounds: sink.sounds, chatsVoiceChatIdentity: () => currentDialog,
    planningRouteToArchitectProvider: value => value, loadPlanningChannel: () => activeChannel,
    loadPlanningModel: noOp, loadPlanningExecutorPower: noOp, loadPlanningHero: noOp, loadPlanningArchitectMode: () => 'advice',
    syncChatsSidebarBusy: noOp, startPlanningBusyClock: noOp, stopPlanningBusyClock: noOp,
    renderProjectPage: noOp, speakChatsVoiceTurn: noOp, toast: noOp,
    scrollPlanningChatToEnd: noOp, scrollChatsHubToEnd: noOp,
    pushProjectPlanningMessage(_key, row) {
      if (storageFails) return null;
      rows.push({ ...row, id: stableId ? 'same-id' : `message-${++messageNumber}` });
      return rows;
    },
    loadProjectPlanningMessages: () => rows, planningOwlHistory: value => value,
    normalizePlanningAssistantReply: value => value, planningDuplicateAssistant: () => false,
    requestPlanningOwlChat(body) { const request = deferred(); pending.push({ body, ...request }); return request.promise; },
  });
  const send = vm.runInContext(section(html, 'async function submitProjectPlanningMessage(', 'function parseRouteHash(') + '\nsubmitProjectPlanningMessage;', context);
  return { send: text => send('vabes', text), pending, rows,
    switchDialog(value = 'other-dialog') { currentDialog = value; },
    switchChannel(value) { activeChannel = value; } };
}

/** Actual first-seen/update flow. Character/UI effects are inert, Cyber object is absent. */
export function notificationFixture(sink, { wired = true, repeatPollMutation = false, mutedPolicy = false,
  releaseSource } = {}) {
  const source = originals['app/owl-dashboard.js'];
  const helpersStart = source.indexOf('  function normalized(');
  const freshStart = source.indexOf('  function freshIncidents(', helpersStart);
  assert.ok(helpersStart >= 0 && freshStart > helpersStart);
  const helpers = source.slice(helpersStart, source.indexOf('\n', freshStart));
  let update = section(source, '  function update(data,nextLang){', "  owl.addEventListener('vabes-hide'");
  if (wired) update = replaceOnce(update, "if(!nativeAvailable())void audio.play('success',{eventId});", 'if(!nativeAvailable())confirmNotification({eventId,kind,data});');
  if (repeatPollMutation) update = replaceOnce(update, 'released=baseline&&releases>lastReleases', 'released=baseline');
  const noOp = () => {};
  const confirmations = [], legacy = [], important = [];
  const presentation = { owner: 'header' };
  let native = false;
  let sourceDecision = null;
  let now = new Date(2026, 10, 19, 12).getTime();
  class FixtureDate extends Date { static now() { return now; } }
  const policy = createSoundEventState({ muted: mutedPolicy, quietHours: { enabled: false } });
  const context = vm.createContext({
    Date: FixtureDate, labels: noOp, cancelDashboardFlight: noOp, syncAttentionWaiting: noOp, applyNativeMood: noOp,
    document: { visibilityState: 'visible', dispatchEvent: noOp }, presentation,
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options?.detail; } },
    owl: { setStatus: noOp, acknowledge: noOp, pulse: noOp }, nativeAvailable: () => native,
    showComic: noOp, showImportantNotice: (...args) => important.push(args), t: (_ru, en) => en,
    audio: { play: (...args) => legacy.push(args) },
    confirmNotification({ eventId, kind }) {
      assert.equal(kind, 'event');
      if (releaseSource && (!sourceDecision?.isNew || sourceDecision.eventId !== eventId)) {
        confirmations.push({ eventId, decision: { play: null }, result: { played: false, reason: sourceDecision?.reason } });
        return;
      }
      const decision = applySoundEvent(policy, { verdict: 'GO', project: 'vabes' }, now);
      const result = sink.sounds.notification({ eventId, isNew: true, decision });
      confirmations.push({ eventId, decision, result });
    },
  });
  vm.runInContext(`let lang='en',baseline=false,lastReleases=0,lastData=null,hadDataConnection=false,lastNotice=null,occurrence=0;
    let knownAlerts=new Set(),knownDecisions=new Set(),behavior='calm',bridgeState=null,inAppFlight=null,comicSticky=false;
    const passiveIncidents=new Map(),importantIncidents=new Map(),decisionIncidents=new Map();
    ${helpers}\n${update}\nglobalThis.update=update;`, context);
  return { confirmations, legacy, important,
    update(releases, extra = {}) {
      const snapshot = { now, summary: { releasesToday: releases }, attention: [], decisions: [], lanes: [], ...extra };
      sourceDecision = releaseSource?.observe(snapshot);
      context.update(snapshot, 'en');
    },
    offline() { context.update(null, 'en'); },
    setSection(value) { presentation.owner = value === 'home' ? 'home' : 'header'; },
    setNative(value) { native = value; },
    advance(ms) { now += ms; } };
}
