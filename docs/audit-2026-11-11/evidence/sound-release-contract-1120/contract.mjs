import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

export const root = fileURLToPath(new URL('../../../../', import.meta.url));
export const canonical = resolve(root, '../..');
export const stage = resolve(canonical, '.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/release-preflight');
export const out = resolve(root, '.tmp/sound-release-contract-1120');
export const pins = Object.freeze({ html: 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad',
  assets: 'e3773f5511a588b9a48cc39ff60cebca922ff0901ec9f68d1f6ae6a488081e5a',
  handler: '35b7749f320c7eb026cb3496737ce34863840457f1f08f708d27f4e0c00effc5' });
const expectedCues = [
  ['mic-ready', 'mic-ready-soft.wav', 'b9816e5f619b6168459c5158920df827680c292369820f03c65a431a638bf5e4'],
  ['message-sent', 'message-sent-soft.wav', 'a5573cb22392fdecb8f5aaa6943e8c02c279a2dd99fb164e32247503be149668'],
  ['notification', 'notification-soft.wav', '97bf9354c54093fd71e64d04a2679040ea52e1bd0727b5c60057851d0632789d'],
];
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const tick = () => new Promise(resolve => setImmediate(resolve));
function slice(source, start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, `Missing actual source section: ${start}`);
  return source.slice(first, last);
}
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

export function inspectWave(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF'); assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
  let fmt, data;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const id = bytes.toString('ascii', offset, offset + 4), size = bytes.readUInt32LE(offset + 4), begin = offset + 8;
    assert.ok(begin + size <= bytes.length);
    if (id === 'fmt ') fmt = { format: bytes.readUInt16LE(begin), channels: bytes.readUInt16LE(begin + 2),
      sampleRate: bytes.readUInt32LE(begin + 4), blockAlign: bytes.readUInt16LE(begin + 12), bits: bytes.readUInt16LE(begin + 14) };
    if (id === 'data') data = bytes.subarray(begin, begin + size);
    offset = begin + size + (size % 2);
  }
  assert.ok(fmt && data); assert.equal(fmt.format, 1); assert.equal(fmt.channels, 1); assert.equal(fmt.bits, 16);
  assert.equal(fmt.sampleRate, 48000); assert.equal(data.length % fmt.blockAlign, 0);
  let peak = 0; for (let at = 0; at < data.length; at += 2) peak = Math.max(peak, Math.abs(data.readInt16LE(at)));
  assert.ok(peak > 0); return { ...fmt, frames: data.length / fmt.blockAlign, durationMs: data.length / fmt.blockAlign / fmt.sampleRate * 1000, peak };
}

export function readContract() {
  const htmlBytes = readFileSync(resolve(stage, 'candidate/index.html')), assetBytes = readFileSync(resolve(stage, 'assets.json'));
  assert.equal(sha(htmlBytes), pins.html); assert.equal(sha(assetBytes), pins.assets);
  const html = htmlBytes.toString('utf8'), manifest = JSON.parse(assetBytes);
  const cues = expectedCues.map(([role, name, hash]) => {
    const url = '/brand/agents/chat-sounds-1119/' + name;
    const entry = manifest.assets.find(asset => asset.url === url); assert.ok(entry);
    assert.equal(entry.sha256, hash); assert.equal(entry.sourcePath, 'brand/agents/chat-sounds-1119/' + name);
    const bytes = readFileSync(resolve(stage, entry.relativePath)); assert.equal(sha(bytes), hash); assert.equal(bytes.length, entry.bytes);
    return { role, url, sourcePath: entry.sourcePath, stagePath: entry.relativePath, packagePath: 'app' + url,
      revision: entry.revision, blob: entry.blob, sha256: hash, bytes: bytes.length, wave: inspectWave(bytes), body: bytes };
  });
  const closure = ['sound-events.mjs', 'chat-interaction-sounds.mjs', 'chat-release-sound-source.mjs', 'chat-event-sound-adapter.mjs'];
  const modules = closure.map(name => {
    const entry = manifest.assets.find(asset => asset.sourcePath === 'app/lib/' + name); assert.ok(entry);
    const bytes = readFileSync(resolve(stage, entry.relativePath)); assert.equal(sha(bytes), entry.sha256);
    let source = bytes.toString('utf8').replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '');
    if (name === 'chat-interaction-sounds.mjs') source = source.replace(
      "const defaultAssetBase = new URL('../../brand/agents/chat-sounds-1119/', import.meta.url);",
      "const defaultAssetBase = new URL('/brand/agents/chat-sounds-1119/', document.baseURI);");
    return { entry, source };
  });
  const runtime = slice(html, '<!-- VABES_CHAT_EVENT_SOUND_RUNTIME_START -->', '<!-- VABES_CHAT_EVENT_SOUND_RUNTIME_END -->');
  const script = runtime.match(/<script>\n([\s\S]+)\n<\/script>/)?.[1]; assert.ok(script);
  const bundle = `/* Generated by tools/prepare-chat-event-sound-release-wire-1120.mjs from ${manifest.soundAssetRevision}. */\n(() => {\n${modules.map(module => module.source).join('\n')}\nglobalThis.VabesChatEventSoundRuntime=Object.freeze({mount:mountChatEventSounds});\n})();`;
  assert.equal(script, bundle, 'Embedded approved module closure differs');
  const handlerPath = resolve(canonical, 'docs/audit-2026-11-11/evidence/release-static-candidate-1120/dashboard-browser-modules.candidate.mjs');
  assert.equal(sha(readFileSync(handlerPath)), pins.handler);
  return { html, htmlBytes, manifest, cues, modules, script, handlerPath };
}

export function createPackage(contract, directory = resolve(out, 'package')) {
  mkdirSync(resolve(directory, 'app'), { recursive: true }); writeFileSync(resolve(directory, 'app/index.html'), contract.htmlBytes);
  for (const cue of contract.cues) {
    assert.equal(sha(cue.body), cue.sha256, 'Package cue checksum refused');
    const destination = resolve(directory, cue.packagePath); mkdirSync(dirname(destination), { recursive: true }); writeFileSync(destination, cue.body);
  }
  return directory;
}
export async function packagedHandler(contract) {
  return (await import(pathToFileURL(contract.handlerPath))).serveDashboardBrowserModule;
}
export function requestAsset(handler, appDir, url, method = 'GET') {
  const response = { code: null, headers: {}, body: Buffer.alloc(0), writeHead(code, headers = {}) { this.code = code; this.headers = headers; },
    end(body) { this.body = Buffer.isBuffer(body) ? body : Buffer.from(body || ''); } };
  return { handled: handler({ method, url }, response, appDir), response };
}

class FixtureDocument extends EventTarget {
  hidden = false;
  baseURI = 'http://offline.invalid/';
  querySelector() { return null; }
}

/** Actual accepted bundle + source functions. Device, storage, request and rendering boundaries are inert. */
export async function cueFixture(contract, { localMic = false, prepared = true } = {}) {
  const document = new FixtureDocument(), pending = [], rows = [], starts = [], recognitions = [], timers = [], loads = [];
  const media = deferred(), ack = deferred();
  let stableId = null, id = 0, hiddenDialog = false;
  const settings = { enabled: true, volume: 0.4, presentation: { audioOwner: 'browser' } };
  class AudioContext {
    state = 'suspended'; currentTime = 0; destination = {};
    async resume() { this.state = 'running'; } async close() { this.state = 'closed'; }
    async decodeAudioData(bytes) { const cue = contract.cues.find(cue => cue.bytes === bytes.byteLength); assert.ok(cue); return { role: cue.role }; }
    createGain() { return { gain: { setValueAtTime() {} }, connect() {}, disconnect() {} }; }
    createBufferSource() { return { connect() {}, disconnect() {}, start() { starts.push(this); }, stop() { this.onended?.(); } }; }
  }
  class CaptureContext {
    state = 'suspended'; sampleRate = 16000; destination = {};
    async resume() { this.state = 'running'; } async close() { this.state = 'closed'; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createScriptProcessor() { return { connect() {}, disconnect() {} }; }
  }
  class Recognition { constructor() { recognitions.push(this); } start() {} abort() {} }
  const noOp = () => {};
  const windowEvents = new EventTarget();
  const context = vm.createContext({ document, URL, AudioContext, console,
    addEventListener: windowEvents.addEventListener.bind(windowEvents), removeEventListener: windowEvents.removeEventListener.bind(windowEvents),
    navigator: { userActivation: { isActive: true } },
    fetch: async url => {
      const pathname = new URL(url, document.baseURI).pathname, cue = contract.cues.find(cue => cue.url === pathname);
      assert.ok(cue, `Unexpected cue transport: ${pathname}`); loads.push(pathname);
      return { ok: true, arrayBuffer: async () => cue.body.buffer.slice(cue.body.byteOffset, cue.body.byteOffset + cue.body.byteLength) };
    },
    LANG: 'en', SEC: 'chats', D: { projects: [{ key: 'vabes' }] }, TOKEN: 'fixture',
    PROJECT_SUB: 'planning', PROJECT_FOCUS_KEY: 'vabes', PROJECT_ARCHITECT_THREAD_ID: 'project-architect',
    PLANNING_BUSY_CHATS: new Map(), PLANNING_DICTATION: false,
    CHAT_MESSAGE_AUDIO: null, CHATS_TTS_BRIDGE: null, CHATS_VOICE_MODE: 'dictate', CHATS_VOICE: null,
    CHATS_VOICE_CALL: null, CHATS_VOICE_TURN: null, CHATS_VOICE_CHAT: null, CHATS_VOICE_ERROR: '',
    crypto: { randomUUID: () => 'package-contract-controller' }, SpeechRecognition: Recognition,
    $: () => null, localStorage: { getItem: () => null },
    resolvePlanningProjectKey: value => value, planningMessagesThreadId: () => 'project-architect',
    planningBusyChatKey: (key, thread) => `${key}|${thread}`, planningHistoryScope: () => 'vabes|project-architect',
    chatsHubProjectKey: () => 'vabes', chatsVoiceChatIdentity: () => hiddenDialog ? 'other-dialog' : 'original-dialog',
    ensurePlanningChatBackup: async () => {}, flushPlanningChatBackup: async () => true,
    planningRouteToArchitectProvider: value => value, loadPlanningChannel: () => 'codex', loadPlanningArchitectMode: () => 'advice',
    loadPlanningModel: noOp, loadPlanningExecutorPower: noOp, loadPlanningHero: noOp,
    syncChatsSidebarBusy: noOp, startPlanningBusyClock: noOp, stopPlanningBusyClock: noOp,
    renderChatsPage: noOp, renderProjectPage: noOp, scrollPlanningChatToEnd: noOp, scrollChatsHubToEnd: noOp,
    speakChatsVoiceTurn: noOp, toast: noOp, syncChatsVoiceUi: noOp,
    normalizePlanningAssistantReply: value => value, planningDuplicateAssistant: () => false,
    pushProjectPlanningMessage(_key, row) { rows.push({ ...row, id: row.role === 'user' && stableId || `message-${++id}` }); return rows; },
    loadProjectPlanningMessages: () => rows, planningOwlHistory: value => value,
    requestPlanningOwlChat(body) { const request = deferred(); pending.push({ ...request, body }); return request.promise; },
    getChatsTtsBridge: () => ({ synthesis: { speak: noOp, cancel: noOp }, Utterance: class {} }),
    VabesDashboard: { get status() { return settings; }, decideOrdinaryRelease: () => ({ play: 'done' }) },
  });
  vm.runInContext('window=globalThis;', context);
  vm.runInContext(contract.script, context);
  const mount = slice(contract.html, '// One page lifetime, outside route/report rendering', '\napplySidebar();');
  vm.runInContext(mount, context);
  const controller = slice(contract.html, '/** Browser voice conversation for Chats.', '/** Cancellable MAIN Chats speech playback.');
  const localStart = contract.html.indexOf('/** Browser PCM capture adapter with the Web Speech Recognition event shape.');
  const localFactory = contract.html.indexOf('function createLocalRecognitionClass({', localStart);
  const local = contract.html.slice(localStart, contract.html.indexOf('\n}\n', localFactory) + 3);
  vm.runInContext(controller + '\n' + local, context);
  context.VabesChatsHub = {
    ensureActiveChatId: () => ({ ok: true, chatId: 'accepted-package-chat' }),
    createChatsVoiceController: options => context.createChatsVoiceController({ ...options,
      setTimer(callback) { timers.push(callback); return callback; }, clearTimer: noOp }),
    ...(localMic && { createLocalRecognitionClass: options => context.createLocalRecognitionClass({ ...options,
      mediaDevices: { getUserMedia: () => media.promise }, AudioContextClass: CaptureContext,
      fetchImpl: async (url, init) => {
        assert.equal(url, '/api/voice-local-stt'); const body = JSON.parse(init.body);
        return { json: async () => body.op === 'start' ? ack.promise : { ok: true } };
      } }) }),
  };
  vm.runInContext(slice(contract.html, 'function isPlanningChatBusy(', 'function planningBusyChatStarts(')
    + slice(contract.html, 'function getChatsVoiceController(){', 'function endChatsCall(){')
    + slice(contract.html, 'async function submitProjectPlanningMessage(', 'function parseRouteHash('), context);
  const api = context.VabesChatSounds;
  const prepare = () => api.unlockFromGesture({ type: 'pointerdown', isTrusted: true });
  if (prepared) assert.equal(await prepare(), true);
  return { api, pending, rows, starts, recognitions, timers, loads, settings, document, prepare,
    roles: () => starts.map(source => source.buffer.role),
    send: text => context.submitProjectPlanningMessage('vabes', text),
    stable(value) { stableId = value; }, changedDialog() { hiddenDialog = true; },
    mic: () => context.getChatsVoiceController(),
    releaseMedia() { media.resolve({ getTracks: () => [{ stop() {} }] }); },
    acceptMic(sessionId = 'package-stt') { ack.resolve({ ok: true, sessionId }); },
    mute(value) { settings.enabled = !value; document.dispatchEvent(new Event('vabes-audio-setting')); },
    finish() { starts.at(-1)?.onended?.(); },
    close() { context.CHATS_VOICE?.dispose(); api.dispose(); },
  };
}

export function inventory(contract) {
  const normalized = source => source.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').replace(/^export /gm, '').trimEnd() + '\n';
  const embeddedController = slice(contract.html, '/** Browser voice conversation for Chats.', '/** Cancellable MAIN Chats speech playback.');
  const localStart = contract.html.indexOf('/** Browser PCM capture adapter with the Web Speech Recognition event shape.');
  const localFactory = contract.html.indexOf('function createLocalRecognitionClass({', localStart);
  const embeddedLocal = contract.html.slice(localStart, contract.html.indexOf('\n}\n', localFactory) + 3);
  const sourceTasks = [
    ['app/owl-dashboard.js', ['function decideOrdinaryRelease(now)', 'vabes-status-snapshot', 'Ordinary release audio belongs to the single page adapter.'], 'app/sync-owl-assets.ps1'],
    ['app/lib/chats-voice-controller.mjs', ['options.onMicrophoneReady?.({ generation: epoch })', 'current.onstart = null'], 'tools/build-chats-hub.mjs'],
    ['app/lib/chats-local-recognition.mjs', ['onstart = null', 'this.onstart?.()'], 'tools/build-chats-hub.mjs'],
  ].map(([file, hooks, rebuild]) => {
    const bytes = readFileSync(resolve(canonical, file)), source = bytes.toString('utf8');
    const embedded = file.endsWith('chats-voice-controller.mjs') ? embeddedController : file.endsWith('chats-local-recognition.mjs') ? embeddedLocal : null;
    return { file, sha256: sha(bytes), rebuild,
      normalizedSourceSha256: embedded ? sha(normalized(source)) : null, normalizedAcceptedSha256: embedded ? sha(normalized(embedded)) : null,
      hookChecks: hooks.map(hook => ({ hook, sourcePresent: source.includes(hook), acceptedPresent: contract.html.includes(hook) })),
      state: hooks.every(hook => source.includes(hook)) ? 'sound-hooks-present-full-parity-unverified' : 'source-reconciliation-required' };
  });
  return { task: 'SOUND-RELEASE-CONTRACT-1120', combinedHtmlSha256: pins.html, assetManifestSha256: pins.assets,
    composerRevision: '665f860e214fbfb646fa4467dd0e5f1dec0ed04d', soundWireRevision: '8be8dbe3a143d4e22aeff15e36dd11f57f4dd022',
    proposedAppRoot: '<installation>/app', runtimeAssets: contract.cues.map(({ body, ...cue }) => cue),
    bundle: { location: 'app/index.html VABES_CHAT_EVENT_SOUND_RUNTIME_START/END', bytes: Buffer.byteLength(contract.script), sha256: sha(contract.script),
      externalSoundModuleFetchesRequired: false,
      sourceModules: contract.modules.map(({ entry }) => {
        const file = resolve(canonical, entry.sourcePath), present = existsSync(file);
        return { sourcePath: entry.sourcePath, revision: entry.revision, sha256: entry.sha256,
          canonicalPresent: present, canonicalRawSha256: present ? sha(readFileSync(file)) : null,
          normalizedParity: present ? normalized(readFileSync(file, 'utf8')) === normalized(readFileSync(resolve(stage, entry.relativePath), 'utf8')) : false };
      }) },
    sourceTasks, ordinaryDashboardBaseline: { canonicalSource: 'app/owl-dashboard.js',
      currentHasIdleWalk: readFileSync(resolve(canonical, 'app/owl-dashboard.js'), 'utf8').includes('pendingWalk'),
      acceptedHasDesktopHero: contract.html.includes('pendingDesktopHero'),
      resolution: 'Reconcile minimal sound hunks on the owner-selected dashboard baseline; do not wholesale replace this broader-drift source from HTML.' },
    buildTools: ['app/sync-owl-assets.ps1', 'tools/build-chats-hub.mjs'].map(file => ({ file, sha256: sha(readFileSync(resolve(canonical, file))) })),
    releaseGenerator: { file: 'tools/prepare-chat-event-sound-release-wire-1120.mjs', revision: '8be8dbe3a143d4e22aeff15e36dd11f57f4dd022',
      sha256: sha(readFileSync(resolve(root, 'tools/prepare-chat-event-sound-release-wire-1120.mjs'))),
      canonicalPresent: existsSync(resolve(canonical, 'tools/prepare-chat-event-sound-release-wire-1120.mjs')),
      rebuildContract: 'Retain/promote the approved sound sources and generator; this historical generator requires the exact8a5b413b common preimage and manifest. Future changed bases require a newly reviewed composition.' },
    markerRetainedOutsideHub: contract.html.indexOf('VABES_CHAT_EVENT_SOUND_RUNTIME_START') > contract.html.indexOf('<!-- VABES_CHATS_HUB_END -->'),
    rebuildRisk: 'Hub/OWL replacements keep the separate runtime block but overwrite unreconciled microphone/dashboard source hooks.',
    staticHandler: { candidate: 'docs/audit-2026-11-11/evidence/release-static-candidate-1120/dashboard-browser-modules.candidate.mjs', sha256: pins.handler,
      deployment: 'not-promoted-by-this-task', cueDestinationRule: 'path.join(appDir, URL.pathname.slice(1))' },
    dependencies: ['authoritative installer/release target not established here', 'candidate dispatcher promotion plus exact app/brand file inclusion',
      'source hook reconciliation and generated-source parity before rebuild', 'retain approved sound modules and release generator in the release source/build contract',
      'installed route acceptance belongs to installer owner',
      'voice assets/CPU worker and voice/browser release reviews remain separate'],
    state: 'offline-package-contract-only', liveChecksPerformed: false };
}

export function writeJson(file, value) { const path = resolve(root, 'docs/audit-2026-11-11/evidence/sound-release-contract-1120', file); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(value, null, 2) + '\n'); }
