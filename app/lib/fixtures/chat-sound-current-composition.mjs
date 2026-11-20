import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { stagedIntegration, tick } from './chat-sound-staged-integration.mjs';
import { section, deferred } from './chat-sound-hook-proof.mjs';
import { eventSoundFixture, soundEvent } from './chat-event-sound-adapter.fixture.mjs';
import { CHAT_SOUND_SNAPSHOT_EVENT } from '../chat-event-sound-adapter.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
export const compositionPins = Object.freeze([
  { name: 'accepted cold-feed UI4efa379', file: '../codex-project-interior-1119/.tmp/project-composition-1120/cold-feed/verified/index.html',
    sha256: '6862c5d05ff89c33e98cdfe5f2250d6eb6bbbc630bf2b17a31f991c503fdc251' },
  { name: 'voice542b06f on UI4efa379', file: '../codex-voice-cpu-playback-1/.tmp/voice-overlay-composition-1120/ready-stage/candidate.voice.html',
    sha256: 'e08757b617b9356e12b70882f4d515104d292bbfd80eb8586c3b6326d65915e3' },
  { name: 'navigation-context UI5522d023', file: '../codex-project-interior-1119/.tmp/project-composition-1120/nav-context/verified/index.html',
    sha256: '2a1b9df97aeb15623d58bd9cdde027f1faaefeca0690b3ea3e3f648389c0a0cf' },
  { name: 'voice overlay on UI5522d023', file: '../codex-project-interior-1119/.tmp/project-composition-1120/nav-context/voice/index.html',
    sha256: '844e8921c340a5ef5bfef63e30fac7d45b533065d4224d9b0de4f739aa6e501c' },
]);

export function pinnedPage(pin) {
  const bytes = readFileSync(resolve(root, pin.file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), pin.sha256, `${pin.name} drifted`);
  return bytes.toString('utf8').replaceAll('\r\n', '\n');
}

function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, `Action hook anchor missing or duplicated: ${before.slice(0, 70)}`);
  return source.replace(before, after);
}

/** Disposable proposals on the exact embedded modules, never writes owner sources. */
export function actionSources(page, wired) {
  let controller = section(page, '/** Browser voice conversation for Chats.', '/** Cancellable MAIN Chats speech playback.');
  const localStart = page.indexOf('/** Browser PCM capture adapter with the Web Speech Recognition event shape.');
  const localFactory = page.indexOf('function createLocalRecognitionClass({', localStart);
  const localEnd = page.indexOf('\n}\n', localFactory) + 3;
  assert.ok(localStart > 0 && localFactory > localStart && localEnd > localFactory);
  let local = page.slice(localStart, localEnd);
  let submit = section(page, 'async function submitProjectPlanningMessage(', 'function parseRouteHash(');
  let factory = section(page, 'function getChatsVoiceController(){', 'function endChatsCall(){');
  let bridgeFactory = section(page, 'function getChatsTtsBridge(){', '// A reply belongs to one call');
  if (wired) {
    const catchLine = submit.match(/^  catch\{r=\{ok:false,message:LANG==='en'\?'The architect request failed\. Try again\.'[^\n]+\n/m)?.[0];
    assert.ok(catchLine);
    submit = replaceOnce(submit, catchLine, catchLine + "  if(r?.ok===true&&messageId)try{globalThis.VabesChatSounds?.messageAccepted({messageId:chatIdentity.chatId+':'+messageId,accepted:true});}catch{}\n");
    controller = replaceOnce(controller, '    current.onresult = null;', '    current.onstart = null;\n    current.onresult = null;');
    controller = replaceOnce(controller, '    rec.onresult = (event) => {', `    rec.onstart = () => {
      if (!active || disposed || epoch !== generation || recognition !== rec || micMuted || document?.hidden) return;
      try { options.onMicrophoneReady?.({ generation: epoch }); } catch {}
    };
    rec.onresult = (event) => {`);
    local = replaceOnce(local, '    onresult = null;', '    onstart = null;\n    onresult = null;');
    local = replaceOnce(local, '      this.sessionId = result.sessionId;', `      this.sessionId = result.sessionId;
      if (this.context?.state === 'running' && typeof this.sessionId === 'string' && this.sessionId) {
        try { this.onstart?.(); } catch {}
      }`);
    local = replaceOnce(local, '        native.onresult = (event) => this.onresult?.(event);', `        native.onstart = () => {
          if (this.active && this.native === native) try { this.onstart?.(); } catch {}
        };
        native.onresult = (event) => this.onresult?.(event);`);
    factory = replaceOnce(factory, ' const audio=getChatsTtsBridge();if(!audio)return null;\n',
      ' const audio=getChatsTtsBridge();if(!audio)return null;\n const soundScope=globalThis.crypto?.randomUUID?.();\n');
    factory = replaceOnce(factory, '  onTranscript:async spoken=>{',
      "  onMicrophoneReady:({generation})=>{if(soundScope)globalThis.VabesChatSounds?.microphoneReady({sessionId:soundScope+':'+generation,ready:true});},\n  onTranscript:async spoken=>{");
    bridgeFactory = replaceOnce(bridgeFactory, '  onPlayback:event=>{', '  onPlayback:event=>{\n   soundListener.onSpeech(event);');
  }
  return { controller, local, submit, factory, bridgeFactory };
}

let factoryId = 0;

/** Actual current submit, embedded microphone/voice modules and staged navigation; all boundaries fake. */
export async function currentCompositionFixture({ page, navV2 = true, wired = true,
  publisher = wired, delegateOrdinary = wired, aggregateSpeech = true, localMic = false,
  duplicateConsumer = false, earlySend = false, earlyMic = false } = {}) {
  let actionContext;
  const currentCall = () => actionContext?.CHATS_TTS_BRIDGE?.playback || { state: 'idle' };
  const f = await stagedIntegration({ page, navV2, publisher, delegateOrdinary, speechBridge: wired,
    createSink(options) {
      return eventSoundFixture({ ...options, getSpeechState() {
        const message = options.getSpeechState();
        if (!aggregateSpeech) return message;
        const call = currentCall();
        return [message, call].find(state => ['preparing', 'playing'].includes(state?.state)) || { state: 'idle' };
      } });
    }, createListener: (_document, _window, sink) => sink.installAgain() });
  f.document.querySelector = () => null;
  const sources = actionSources(page, wired);
  if (earlySend) sources.submit = replaceOnce(sources.submit, '  saved=true;',
    "  VabesChatSounds.messageAccepted({messageId:chatIdentity.chatId+':'+savedMessages.at(-1)?.id,accepted:true});\n  saved=true;");
  if (earlyMic) sources.controller = replaceOnce(sources.controller, '      rec.start();',
    '      rec.start();\n      options.onMicrophoneReady?.({generation:epoch});');
  const pending = [], rows = [], recognitions = [], utterances = [], transports = [], timers = [];
  const media = deferred(), acknowledgement = deferred();
  const tracks = [{ stop() { this.stopped = true; } }];
  let currentProject = 'vabes', currentDialog = 'chat-current', stableId = null, storageFails = false, counter = 0;
  class NativeRecognition {
    constructor() { recognitions.push(this); }
    start() {} abort() { this.aborted = true; }
    ready() { this.onstart?.(); }
  }
  class CaptureContext {
    constructor() { this.state = 'suspended'; this.sampleRate = 16000; this.destination = {}; }
    async resume() { this.state = 'running'; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createScriptProcessor() { return { connect() {}, disconnect() {} }; }
    async close() { this.state = 'closed'; }
  }
  const noOp = () => {};
  const browserSynthesis = {
    speak(utterance) { utterance.paused = false; utterances.push(utterance); utterance.onstart?.(); },
    cancel() { for (const utterance of utterances) utterance.paused = true; }, getVoices: () => [],
  };
  actionContext = vm.createContext({
    document: f.document, console, URLSearchParams, AbortSignal, AbortController, Response, setTimeout, clearTimeout,
    btoa: value => Buffer.from(value, 'binary').toString('base64'),
    LANG: 'en', SEC: 'chats', PROJECT_SUB: 'planning', PROJECT_FOCUS_KEY: 'vabes', PROJECT_ARCHITECT_THREAD_ID: 'project-architect',
    D: { projects: [{ key: 'vabes' }, { key: 'pulsatoria' }] }, TOKEN: 'fixture-token',
    PLANNING_BUSY_CHATS: new Map(), PLANNING_DICTATION: false,
    CHATS_VOICE: null, CHATS_VOICE_MODE: 'dictate', CHATS_VOICE_CALL: null, CHATS_VOICE_TURN: null, CHATS_VOICE_CHAT: null,
    CHATS_VOICE_ERROR: '', CHATS_TTS_BRIDGE: null,
    crypto: { randomUUID: () => `current-mic-${++factoryId}` }, SpeechRecognition: NativeRecognition,
    speechSynthesis: browserSynthesis, SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    VabesChatSounds: f.listener, soundListener: f.listener,
    $: () => null, localStorage: { getItem: () => null },
    resolvePlanningProjectKey: value => value, planningMessagesThreadId: () => 'project-architect',
    planningBusyChatKey: (key, thread) => `${key}|${thread}`, planningHistoryScope: (key, thread) => `${key}|${thread}`,
    chatsHubProjectKey: () => currentProject, chatsVoiceChatIdentity: () => `${currentProject}|${currentDialog}`,
    ensurePlanningChatBackup: async () => {}, flushPlanningChatBackup: async () => true,
    planningRouteToArchitectProvider: value => value, loadPlanningChannel: () => 'codex',
    loadPlanningModel: noOp, loadPlanningExecutorPower: noOp, loadPlanningHero: noOp, loadPlanningArchitectMode: () => 'advice',
    syncChatsSidebarBusy: noOp, startPlanningBusyClock: noOp, stopPlanningBusyClock: noOp,
    renderProjectPage: noOp, renderChatsPage: noOp, speakChatsVoiceTurn: noOp, toast: noOp, syncChatsVoiceUi: noOp,
    scrollPlanningChatToEnd: noOp, scrollChatsHubToEnd: noOp,
    pushProjectPlanningMessage(key, row) {
      if (storageFails) return null;
      rows.push({ ...row, project: key, id: row.role === 'user' && stableId || `current-message-${++counter}` });
      return rows;
    },
    loadProjectPlanningMessages: () => rows, planningOwlHistory: value => value,
    normalizePlanningAssistantReply: value => value, planningDuplicateAssistant: () => false,
    requestPlanningOwlChat(body) { const request = deferred(); pending.push({ body, ...request }); return request.promise; },
    fetch: async () => { throw new Error('Unstubbed transport is forbidden'); },
  });
  const tts = section(page, '/** Cancellable MAIN Chats speech playback.', '/** Browser PCM capture adapter with the Web Speech Recognition event shape.');
  const busyHelpers = section(page, 'function isPlanningChatBusy(', 'function planningBusyChatStarts(');
  vm.runInContext(`${sources.controller}\n${tts}\n${sources.local}\n${busyHelpers}`, actionContext);
  const realController = actionContext.createChatsVoiceController;
  const realBridge = actionContext.createChatsVoiceIntegration;
  const realLocal = actionContext.createLocalRecognitionClass;
  actionContext.VabesChatsHub = {
    ensureActiveChatId: () => ({ ok: true, chatId: currentDialog }),
    createChatsVoiceController: options => realController({ ...options, setTimer(callback) { timers.push(callback); return callback; }, clearTimer: noOp }),
    createChatsVoiceIntegration: options => realBridge({ ...options,
      setTimer: callback => callback, clearTimer: noOp,
      fetch: async (url, init) => {
        assert.equal(url, '/api/owl'); assert.deepEqual(JSON.parse(init.body), { op: 'status' }); transports.push(url);
        return new Response(JSON.stringify({ ok: true, owl: { voice: { provider: 'browser', speakReplies: true, volume: 0.5 }, eleven: { configured: false } } }),
          { headers: { 'content-type': 'application/json' } });
      } }),
    ...(localMic && { createLocalRecognitionClass: options => realLocal({ ...options,
      mediaDevices: { getUserMedia: () => media.promise }, AudioContextClass: CaptureContext,
      fetchImpl: async (url, init) => {
        assert.equal(url, '/api/voice-local-stt'); const body = JSON.parse(init.body); transports.push(body.op);
        return { json: async () => body.op === 'start' ? acknowledgement.promise : { ok: true } };
      } }) }),
  };
  vm.runInContext(`${sources.bridgeFactory}\n${sources.factory}\n${sources.submit}`, actionContext);
  // Deliberate negative control: bypass singleton with a second independent consumer.
  let duplicate;
  if (duplicateConsumer) {
    duplicate = await eventSoundFixture();
    f.document.addEventListener(CHAT_SOUND_SNAPSHOT_EVENT, event => duplicate.adapter.observeStatus(event.detail));
  }
  return { ...f, pending, rows, recognitions, utterances, transports, timers,
    get duplicateStarts() { return duplicate?.starts.length || 0; },
    activePipelines: () => f.activePipelines() + utterances.filter(utterance => !utterance.paused).length,
    send: text => actionContext.submitProjectPlanningMessage(currentProject, text),
    setStableMessageId(value) { stableId = value; }, setStorageFailure(value) { storageFails = value; },
    async switchProject(key) { currentProject = key; await f.navigate(`#project:${key}:overview`); },
    switchDialog(value) { currentDialog = value; },
    microphone: () => actionContext.getChatsVoiceController(),
    newMicrophone() { actionContext.CHATS_VOICE?.dispose(); actionContext.CHATS_VOICE = null; return actionContext.getChatsVoiceController(); },
    callSpeech: () => actionContext.getChatsTtsBridge(),
    releaseMedia() { media.resolve({ getTracks: () => tracks }); },
    acceptMicrophone(sessionId = 'accepted-local-session') { acknowledgement.resolve({ ok: true, sessionId }); },
    suspend(persisted = true) { f.windowEvents.dispatchEvent(soundEvent('pagehide', undefined, persisted)); },
    restore() { f.windowEvents.dispatchEvent(soundEvent('pageshow', undefined, true)); },
    close() { actionContext.CHATS_VOICE?.dispose(); actionContext.CHATS_TTS_BRIDGE?.dispose(); duplicate?.dispose(); f.close(); },
  };
}

export { tick };
