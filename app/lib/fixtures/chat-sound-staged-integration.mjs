import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { createOrdinaryReleaseSoundSource } from '../chat-release-sound-source.mjs';
import { createSoundEventState, applySoundEvent } from '../sound-events.mjs';
import { audioSink, section, tick } from './chat-sound-hook-proof.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
export const navigationPin = Object.freeze({
  revision: '980d439a0749b6a5ae2d672b42440e50ead28a7f',
  file: resolve(root, '../codex-project-interior-1119/.tmp/project-nav-1120/verified/combined.html'),
  sha256: '45efa97110b7e59bd84216abf621d51d8bf4c58db0de412883e22b16769a1b09',
});
const navBytes = readFileSync(navigationPin.file);
assert.equal(createHash('sha256').update(navBytes).digest('hex'), navigationPin.sha256, 'Staged navigation drifted');
export const stagedPage = navBytes.toString('utf8').replaceAll('\r\n', '\n');
const speechRoot = resolve(root, '../codex-voice-cpu-playback-1');
export const speechRevision = 'e5cd78972930be46c07aaec8d75b1fe79ba6d70c';
const speechSha256 = Object.freeze({
  'tools/voice-cpu-pilot/message-playback.mjs': '1194df632cb4b76ae047f446f5b65eaa2c49b37dea38a887e457b623054398d9',
  'tools/voice-cpu-pilot/client.mjs': '4c473a8ba25caf792a59090a726c683b4bb1beb89012522e1cd43badcc3b5eb5',
  'tools/voice-cpu-pilot/prepare-message-playback.mjs': '68f4f175d6aa63d758df1dbe1e5a0b153bed152407e9ca0cc5704fd569a56f62',
});
const controlHandoffPin = Object.freeze({
  file: resolve(root, 'docs/audit-2026-11-11/evidence/pins/chat-sound-staged-e5cd789-message-control-handoff.mjs'),
  sha256: '57afc65174bc6925ec53948de0814382de5eaa39db476592d3109803a732676d',
});
function assertPinnedBytes(file, sha256, label) {
  const bytes = readFileSync(file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, label);
  return bytes;
}
for (const [relative, sha256] of Object.entries(speechSha256)) {
  assertPinnedBytes(resolve(speechRoot, relative), sha256, `Speech source drifted: ${relative}`);
}
const { createMessagePlayback } = await import(pathToFileURL(resolve(speechRoot, 'tools/voice-cpu-pilot/message-playback.mjs')));
const { messageGlue } = await import(pathToFileURL(resolve(speechRoot, 'tools/voice-cpu-pilot/prepare-message-playback.mjs')));
// The control owner is revising navigation concurrently. Execute the pinned historical text.
const controlSource = assertPinnedBytes(controlHandoffPin.file, controlHandoffPin.sha256, 'Historical speech control drifted').toString('utf8').replace("'./prepare-message-playback.mjs'",
    JSON.stringify(pathToFileURL(resolve(speechRoot, 'tools/voice-cpu-pilot/prepare-message-playback.mjs')).href));
const { prepareMessageControlPage } = await import(`data:text/javascript;base64,${Buffer.from(controlSource).toString('base64')}`);
export { prepareMessageControlPage, tick };

// Proposed owner contract. This name is absent from the pinned staged page.
export const SNAPSHOT_EVENT = 'vabes-status-snapshot';
const listenerKey = Symbol.for('vabes.chat-sounds.listener.fixture-1120');
export class FixtureEvent extends Event {
  constructor(type, options) { super(type); this.detail = options?.detail; }
}

export class TrackedTarget extends EventTarget {
  handlers = new Map();
  hidden = false;
  visibilityState = 'visible';
  addEventListener(type, callback, options) {
    super.addEventListener(type, callback, options);
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(callback);
  }
  removeEventListener(type, callback, options) {
    super.removeEventListener(type, callback, options);
    this.handlers.get(type)?.delete(callback);
  }
  count(type) { return this.handlers.get(type)?.size || 0; }
}

/** Test-only owner proposal. No production listener is installed by importing this fixture. */
export function installProposedSoundListener(document, windowTarget, sink) {
  if (document[listenerKey]) return document[listenerKey];
  const source = createOrdinaryReleaseSoundSource();
  const policy = createSoundEventState({ quietHours: { enabled: false } });
  const master = { enabled: sink.settings.enabled, volume: sink.settings.volume };
  let speechBusy = false, snapshotCalls = 0, policyCalls = 0;
  const decisions = [];
  function sync() {
    sink.settings.enabled = master.enabled && !speechBusy;
    sink.settings.volume = master.volume;
    sink.setHidden(document.hidden);
  }
  function settings(event) {
    master.enabled = event.detail?.enabled === true;
    master.volume = event.detail?.volume;
    sync();
  }
  function snapshot(event) {
    snapshotCalls++;
    const detail = event.detail;
    const observed = source.observe(detail?.snapshot);
    if (!observed.isNew || detail?.ordinaryReleaseEligible !== true || detail.audioOwner !== 'browser') return;
    policy.settings.muted = !master.enabled;
    policyCalls++;
    const decision = applySoundEvent(policy, { verdict: 'GO', project: 'vabes' }, detail.snapshot.now);
    decisions.push(sink.sounds.notification({ eventId: observed.eventId, isNew: true, decision }));
  }
  function dispose() {
    document.removeEventListener(SNAPSHOT_EVENT, snapshot);
    document.removeEventListener('vabes-audio-setting', settings);
    document.removeEventListener('visibilitychange', sync);
    windowTarget.removeEventListener('pagehide', dispose);
    delete document[listenerKey];
    sink.dispose();
  }
  const api = Object.freeze({
    onSpeech(event) { speechBusy = ['preparing', 'playing'].includes(event?.state); sync(); },
    get snapshotCalls() { return snapshotCalls; }, get policyCalls() { return policyCalls; },
    decisions, dispose,
  });
  document[listenerKey] = api;
  document.addEventListener(SNAPSHOT_EVENT, snapshot);
  document.addEventListener('vabes-audio-setting', settings);
  document.addEventListener('visibilitychange', sync);
  windowTarget.addEventListener('pagehide', dispose);
  return api;
}

function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, `Staged source hook missing or duplicated: ${before.slice(0, 80)}`);
  return source.replace(before, after);
}

/** Real staged nav/update + real speech client; all DOM, transport and devices are disposable. */
export async function stagedIntegration({ publisher = false, delegateOrdinary = false, speechBridge = false,
  initialHash = '#chats:vabes', page = stagedPage,
  createSink = () => audioSink(), createListener = installProposedSoundListener,
  navV2 = true } = {}) {
  const document = new TrackedTarget(), windowEvents = new TrackedTarget();
  let context;
  const getSpeechState = () => context
    ? vm.runInContext("typeof CHAT_MESSAGE_AUDIO==='undefined'?{state:'idle'}:CHAT_MESSAGE_AUDIO?.playback||{state:'idle'}", context)
    : { state: 'idle' };
  const sink = await createSink({ document, window: windowEvents, getSpeechState });
  const listener = createListener(document, windowEvents, sink);
  const legacy = [], audios = [], speechCalls = [], speechEvents = [], rendered = [], historyEntries = [initialHash];
  let historyIndex = 0, now = new Date(2026, 10, 20, 12).getTime(), stops = 0, failSpeech = false, native = false;
  class FakeAudio {
    constructor(url) { this.url = url; this.paused = true; audios.push(this); }
    play() { this.paused = false; this.onplaying?.(); return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute() {} load() {}
    finish() { this.paused = true; this.onended?.(); }
  }
  const noOp = () => {};
  document.body = { classList: { toggle: noOp, remove: noOp } };
  document.querySelectorAll = () => [];
  const storage = new Map([['ui.projectNavV2', navV2 ? '1' : '0']]);
  const location = { hash: initialHash };
  context = vm.createContext({
    document, location, CustomEvent: FixtureEvent, console, queueMicrotask,
    SEC: 'chats', LANG: 'en', D: null, TOKEN: 'synthetic-token', ROUTE_HASH_SUPPRESS: 0,
    PAGE_SECS: ['project', 'chats', 'settings', 'archive', 'tokens', 'stack-library', 'decisions', 'overview', 'alerts', 'logs', 'lanes'],
    PROJECT_FOCUS_KEY: '', PROJECT_SUB: 'overview', PROJECT_PLAN: null, PROJECT_MODULE_ID: null,
    PROJECT_ARCHITECT_THREAD_ID: 'project-architect', CHATS_VOICE: null, CHATS_VOICE_MODE: null, CHATS_VOICE_ERROR: '',
    ls: (key, fallback) => storage.get(key) ?? fallback, lsSet: (key, value) => storage.set(key, value),
    normalizeNavSec: value => value, normalizeProjectSubId: value => value,
    VabesProjectPlanLaunch: { resolveLegacyProjectSub: value => ({ panelSub: value }) },
    clearProjectDrilldownState() { context.PROJECT_FOCUS_KEY = ''; context.PROJECT_PLAN = null; },
    restoreProjectFocusFromStore() { context.PROJECT_FOCUS_KEY = storage.get('project.key') || ''; },
    VabesMessagePlayback: { createMessagePlayback(options) {
      return createMessagePlayback({ ...options,
        fetch: async (url, init) => {
          assert.equal(url, '/api/tts'); speechCalls.push(JSON.parse(init.body));
          if (failSpeech) { failSpeech = false; throw new Error('Synthetic local failure'); }
          return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'audio/wav' } });
        },
        Audio: FakeAudio, URL: { createObjectURL: () => 'blob:synthetic', revokeObjectURL: noOp },
        createElevenClient() { throw new Error('Paid provider is forbidden in this fixture'); },
        onPlayback(event) { speechEvents.push(event); options.onPlayback?.(event); },
      });
    } },
    soundListener: listener, chatsVoiceChatIdentity: () => 'fixture-chat', syncChatsVoiceUi: noOp, toast: noOp,
    VabesDashboard: { setSection(value) { context.presentation.owner = value === 'home' ? 'home' : 'header'; } },
    $: () => null, setMenuOpen: noOp, syncPrimaryNavActive: noOp, syncSideRecordsGroup: noOp,
    renderSettings: noOp, loadHistory: noOp, loadTokens: noOp, renderKnowledgeLibraryPage: noOp,
    loadProjectPlan: noOp, renderProjectPage() { rendered.push(['project', context.PROJECT_FOCUS_KEY]); },
    renderChatsPage() { rendered.push(['chats', context.PROJECT_FOCUS_KEY]); },
    setChatsHubProjectKey: noOp, setChatsNavFocus: noOp, setPlanningActiveThread: noOp, openChatsWithMetaArchitect: noOp,
    renderOwn: noOp, renderAlerts: noOp, renderLogsBox: noOp, renderProjects: noOp, renderDock: noOp, renderHome: noOp,
    openSettingsPage: noOp, rememberChatMessageReturn: noOp, restoreChatMessageReturn: () => false, CHAT_MESSAGE_RETURN: null,
    history: { state: null, replaceState(_state, _title, hash) { location.hash = hash; historyEntries[historyIndex] = hash; } },
    addEventListener: windowEvents.addEventListener.bind(windowEvents), scrollTo: noOp,
    presentation: { owner: 'header' }, labels: noOp, cancelDashboardFlight: noOp, syncAttentionWaiting: noOp,
    applyNativeMood: noOp, owl: { setStatus: noOp, acknowledge: noOp, pulse: noOp },
    nativeAvailable: () => native, showComic: noOp, showImportantNotice: noOp, t: (_ru, en) => en,
    audio: { play: (...args) => legacy.push(args) },
  });
  vm.runInContext('window=globalThis;', context);
  const helpersStart = page.indexOf('  function normalized(');
  const freshStart = page.indexOf('  function freshIncidents(', helpersStart);
  const notificationHelpers = page.slice(helpersStart, page.indexOf('\n', freshStart));
  let update = section(page, '  function update(data,nextLang){', "  owl.addEventListener('vabes-hide'");
  if (publisher) update = replaceOnce(update, '    const state={connected:true,',
    `    document.dispatchEvent(new CustomEvent('${SNAPSHOT_EVENT}',{detail:{snapshot:data,ordinaryReleaseEligible:kind==='event',audioOwner:nativeAvailable()?'native':'browser'}}));\n    const state={connected:true,`);
  if (delegateOrdinary) update = replaceOnce(update, "if(!nativeAvailable())void audio.play('success',{eventId});", '/* Ordinary cue delegated to the page listener in this disposable proposal. */');
  const speechMarker = ' let CHAT_MESSAGE_SPEECH=null,CHAT_MESSAGE_AUDIO=null;';
  let speech = page.includes(speechMarker)
    ? section(page, speechMarker, '\n document.addEventListener(')
    : messageGlue.replaceAll('\r\n', '\n');
  if (speechBridge) speech = replaceOnce(speech, '   getToken:()=>TOKEN,', '   getToken:()=>TOKEN,\n   onPlayback:event=>soundListener.onSpeech(event),');
  const navigation = section(page, 'function loadUiProjectNavV2(){', 'function writeProjectNavHash(')
    + section(page, 'function writeProjectNavHash(', 'function navigateProjectPanel(')
    + section(page, 'function parseRouteHash(', 'function openProjectWorkspace(')
    + section(page, 'function setSec(', 'const fmtTok=');
  const hashStart = page.indexOf("window.addEventListener('hashchange',()=>{");
  const hashEnd = page.indexOf('</script>', hashStart);
  assert.ok(hashStart > 0 && hashEnd > hashStart);
  const hashListener = page.slice(hashStart, hashEnd);
  const notify = 'function notify(){window.VabesDashboard?.update(D,LANG);}';
  assert.equal(page.split(notify).length, 2);
  vm.runInContext(`let lang='en',baseline=false,lastReleases=0,lastData=null,hadDataConnection=false,lastNotice=null,occurrence=0;
    let knownAlerts=new Set(),knownDecisions=new Set(),behavior='calm',bridgeState=null,inAppFlight=null,comicSticky=false;
    const passiveIncidents=new Map(),importantIncidents=new Map(),decisionIncidents=new Map();
    ${notificationHelpers}\n${update}\nVabesDashboard.update=update;
    ${speech}\n${navigation}\n${hashListener}
    ${notify}
    parseRouteHash(location.hash);setSec(SEC,decodeWorkspaceHash(location.hash)[1]);`, context);
  const originalStop = context.stopChatMessageSpeech;
  context.stopChatMessageSpeech = () => { stops++; originalStop(); };
  await tick();
  return { document, windowEvents, listener, sink, legacy, audios, speechCalls, speechEvents, rendered,
    get stops() { return stops; }, get hash() { return location.hash; },
    installAgain: () => createListener(document, windowEvents, sink),
    status(count) {
      context.D = { now, summary: { releasesToday: count }, attention: [], decisions: [], lanes: [] };
      context.notify();
    },
    speech: () => context.getChatMessageAudio(),
    failNextSpeech() { failSpeech = true; },
    setNative(value) { native = value; },
    async navigate(hash) { historyEntries.splice(historyIndex + 1); historyEntries.push(hash); historyIndex++; location.hash = hash;
      windowEvents.dispatchEvent(new Event('hashchange')); await tick(); },
    async back() { assert.ok(historyIndex > 0); location.hash = historyEntries[--historyIndex]; windowEvents.dispatchEvent(new Event('hashchange')); await tick(); },
    advance(ms) { now += ms; },
    master(enabled, volume = 0.5) {
      sink.settings.enabled = enabled; sink.settings.volume = volume;
      document.dispatchEvent(new FixtureEvent('vabes-audio-setting', { detail: { enabled, volume } }));
    },
    activePipelines() { return audios.filter(audio => !audio.paused).length + sink.starts.filter(source => !source.stopped && !source.finished).length; },
    finishCue() { const source = sink.starts.at(-1); if (source) source.finished = true; sink.finish(); },
    close() { vm.runInContext('CHAT_MESSAGE_AUDIO?.dispose();', context); windowEvents.dispatchEvent(new Event('pagehide')); },
  };
}
