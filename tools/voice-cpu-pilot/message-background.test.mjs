// GROK-PIPER-DEFAULT-1120: background message playback on the pinned composed page.
// Executes the page's own message glue and click listener in vm with fake Audio/fetch.
// No model, no network, no paid provider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createMessagePlayback, messagePlaybackErrorText } from './message-playback.mjs';
import { messageFixtureSource } from './prepare-message-playback.mjs';
import { prepareMessageBackgroundPage, backgroundMarker, liveTeardownAnchors } from './message-background-handoff.mjs';

export const PREIMAGE_SHA256 = '8a5b413b8d8c5d2620e367e9caf81e76eb129f744d2cb8fa18f4b0c6959d13b6';
const preimagePath = process.env.VABES_BG_PREIMAGE || fileURLToPath(new URL(
  '../../../codex-project-interior-1119/.tmp/project-composition-1120/release-preflight/preimage.html', import.meta.url));
const available = existsSync(preimagePath);
const bytes = available ? await readFile(preimagePath) : Buffer.alloc(0);
const pinned = available && createHash('sha256').update(bytes).digest('hex') === PREIMAGE_SHA256;
const skip = pinned ? false : `pinned preimage ${PREIMAGE_SHA256} not found at ${preimagePath}`;
const before = pinned ? bytes.toString('utf8') : '';
const after = pinned ? prepareMessageBackgroundPage(before) : '';

const tick = () => new Promise(resolve => setImmediate(resolve));
const settle = async (n = 6) => { for (let i = 0; i < n; i++) await tick(); };
const wavResponse = () => new Response(new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 65, 86, 69]), { headers: { 'content-type': 'audio/wav' } });

function fixture({ hold = false, status = 200 } = {}) {
  const audios = [], revoked = [], calls = [], gates = [];
  let factories = 0, paidSpeaks = 0;
  class Audio {
    constructor(url) { this.url = url; this.paused = true; this.currentTime = 0; audios.push(this); }
    play() { this.paused = false; this.playedHidden = doc.hidden; this.onplaying?.(); return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute(name) { if (name === 'src') this.url = ''; }
    load() {}
    finish() { this.currentTime = 3; this.paused = true; this.onended?.(); }
  }
  const fetch = async (path, init) => {
    calls.push({ path, body: init?.body ? JSON.parse(init.body) : null, hidden: doc.hidden });
    if (path !== '/api/tts') throw Error(`unexpected request ${path}`);
    if (status !== 200) return new Response('', { status });
    if (hold) { await new Promise((resolve, reject) => { gates.push(resolve); init.signal.addEventListener('abort', () => reject(Object.assign(Error('aborted'), { name: 'AbortError' }))); }); }
    return wavResponse();
  };
  const reserve = { speak: async () => { paidSpeaks++; return { status: 'completed', engine: 'elevenlabs' }; }, cancel() {}, dispose() {} };
  const options = { Audio, fetch, URL: { createObjectURL: () => `blob:bg-${audios.length}`, revokeObjectURL: url => revoked.push(url) },
    createElevenClient: () => { factories++; return reserve; } };
  const listeners = {}, toasts = [];
  const doc = { hidden: false, visibilityState: 'visible',
    addEventListener(name, fn) { (listeners[name] ||= []).push(fn); }, removeEventListener() {} };
  const win = { addEventListener(name, fn) { (listeners[`window:${name}`] ||= []).push(fn); } };
  const live = { stops: 0, releases: 0, ttsCancels: 0 };
  const messages = [{ id: 'a', text: 'Первое предложение. Второе предложение. Третье предложение.' }, { id: 'b', text: 'Другое сообщение.' }];
  const context = vm.createContext({ document: doc, window: win, console,
    VabesMessagePlayback: { createMessagePlayback: o => createMessagePlayback({ ...o, ...options }), messagePlaybackErrorText },
    TOKEN: 'fixture-token', LANG: 'ru', SEC: 'chats', CHATS_VOICE_ERROR: '',
    CHATS_VOICE: { active: false, stop() { live.stops++; } }, CHATS_TTS_BRIDGE: { cancel() { live.ttsCancels++; } },
    chatsVoiceChatIdentity: () => 'chat-a', syncChatsVoiceUi() {}, toast: text => toasts.push(text),
    resolvePlanningProjectKey: key => key, chatsHubProjectKey: () => 'fixture-project', planningMessagesThreadId: () => 'fixture-thread',
    loadProjectPlanningMessages: () => messages });
  vm.runInContext(messageFixtureSource(after), context);
  const button = id => {
    const card = { dataset: { chatMsgId: id }, closest: () => card };
    return { dataset: { chatAct: 'listen', chatMsgId: id }, attributes: { 'aria-pressed': 'false' },
      closest(selector) { return selector === '[data-chat-act]' ? this : selector === '[data-chat-more-menu]' ? null : card; },
      setAttribute(name, value) { this.attributes[name] = value; } };
  };
  const fire = name => { for (const fn of listeners[name] || []) fn({ type: name }); };
  return { context, doc, listeners, toasts, audios, revoked, calls, gates, live, button,
    get factories() { return factories; }, get paidSpeaks() { return paidSpeaks; },
    async click(b) { await listeners.click[0]({ target: b }); await settle(); },
    async hide(kind = 'tab') { doc.hidden = true; doc.visibilityState = 'hidden'; fire('window:blur'); fire('visibilitychange'); if (kind === 'minimize') fire('window:resize'); await settle(); },
    async show() { doc.hidden = false; doc.visibilityState = 'visible'; fire('visibilitychange'); fire('window:focus'); await settle(); },
    dispose() { vm.runInContext('stopChatMessageSpeech()', context); } };
}

test('transform: one exact line, idempotent, CRLF-safe, refuses missing overlay or partial handoff', { skip }, () => {
  assert.equal(prepareMessageBackgroundPage(after), after);
  const removed = " document.addEventListener('visibilitychange',()=>{if(document.hidden)stopChatMessageSpeech();});\n";
  assert.equal(after, before.replace(removed, backgroundMarker));
  assert.equal(after.includes(removed), false);
  assert.equal(after.split(" window.addEventListener('pagehide',stopChatMessageSpeech);").length - 1, 1);
  for (const anchor of liveTeardownAnchors) assert.equal(after.split(anchor).length, before.split(anchor).length, anchor);
  const crlf = before.replaceAll('\n', '\r\n');
  assert.equal(prepareMessageBackgroundPage(crlf), after.replaceAll('\n', '\r\n'));
  assert.throws(() => prepareMessageBackgroundPage(before.replace('data-message-playback="1119"', '')), /overlay missing/);
  assert.throws(() => prepareMessageBackgroundPage(before.replace(removed, '')), /missing, partial/);
  assert.throws(() => prepareMessageBackgroundPage(before.replace(liveTeardownAnchors[0], '')), /live microphone/);
  assert.throws(() => prepareMessageBackgroundPage(`${before}\rx`), /line endings/);
  for (const [, attributes, code] of after.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))
    if (!/\b(?:src|type)\s*=/.test(attributes)) new vm.Script(code);
});

test('default is local Piper: only /api/tts, no settings read, no reserve client, select defaults to local', { skip }, async t => {
  const f = fixture(); t.after(() => f.dispose());
  assert.match(after, /select\.value=CHAT_MESSAGE_AUDIO\?\.provider\|\|'local';/);
  await f.click(f.button('a'));
  for (let i = 0; i < 3; i++) { assert.equal(f.audios.length, i + 1); f.audios[i].finish(); await settle(); }
  assert.deepEqual(f.calls.map(c => c.path), ['/api/tts', '/api/tts', '/api/tts']);
  assert.equal(f.factories, 0); assert.equal(f.paidSpeaks, 0);
  assert.equal(vm.runInContext('CHAT_MESSAGE_AUDIO.provider', f.context), 'local');
});

test('hidden while playing: audio is not paused and the next chunks synthesize and play while hidden', { skip }, async t => {
  const f = fixture(); t.after(() => f.dispose()); const a = f.button('a');
  await f.click(a); assert.equal(f.audios[0].paused, false);
  await f.hide('tab');
  assert.equal(f.audios[0].paused, false); assert.equal(a.attributes['aria-pressed'], 'true');
  f.audios[0].finish(); await settle();
  assert.equal(f.audios.length, 2); assert.equal(f.audios[1].playedHidden, true); assert.equal(f.calls[1].hidden, true);
  await f.hide('minimize'); f.audios[1].finish(); await settle();
  assert.equal(f.audios[2].playedHidden, true); f.audios[2].finish(); await settle();
  assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(f.revoked.length, 3);
});

test('switching away while local synthesis is pending still starts playback when the WAV arrives', { skip }, async t => {
  const f = fixture({ hold: true }); t.after(() => f.dispose()); const a = f.button('a');
  await f.click(a); assert.equal(f.audios.length, 0); assert.equal(f.gates.length, 1);
  await f.hide('tab'); f.gates[0](); await settle();
  assert.equal(f.audios.length, 1); assert.equal(f.audios[0].paused, false); assert.equal(f.audios[0].playedHidden, true);
  assert.equal(a.attributes['aria-pressed'], 'true');
});

test('manual Stop cancels current audio, drops queued chunks and ignores late Piper output', { skip }, async t => {
  const f = fixture({ hold: true }); t.after(() => f.dispose()); const a = f.button('a');
  await f.click(a); f.gates[0](); await settle(); await f.hide();
  await f.show(); await f.click(a); // the user's explicit second press is Stop
  assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(f.audios[0].paused, true); assert.equal(f.audios[0].url, '');
  f.audios[0].onended?.(); await settle();
  assert.equal(f.calls.length, 1); assert.equal(f.audios.length, 1);
  await f.click(a); await f.click(a); // Stop while synthesis is pending
  const late = f.gates.at(-1); late?.(); await settle();
  assert.equal(f.audios.length, 1, 'late WAV after Stop never plays');
  assert.equal(f.live.stops, 0); assert.equal(f.live.ttsCancels, 0);
});

test('another message supersedes; pagehide cancels; navigation hook still cancels', { skip }, async t => {
  const f = fixture(); t.after(() => f.dispose()); const a = f.button('a'), b = f.button('b');
  await f.click(a); await f.hide(); await f.show(); await f.click(b);
  assert.equal(f.audios[0].paused, true); assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(b.attributes['aria-pressed'], 'true');
  for (const fn of f.listeners['window:pagehide']) fn();
  assert.equal(f.audios[1].paused, true); assert.equal(b.attributes['aria-pressed'], 'false');
  await f.click(a); f.context.chatsVoiceChatIdentity = () => 'chat-b';
  vm.runInContext("if(CHAT_MESSAGE_SPEECH&&(CHAT_MESSAGE_SPEECH.section!==SEC||CHAT_MESSAGE_SPEECH.chat!==chatsVoiceChatIdentity()))stopChatMessageSpeech();", f.context);
  assert.equal(f.audios[2].paused, true);
  assert.ok(after.includes("if(CHAT_MESSAGE_SPEECH&&(CHAT_MESSAGE_SPEECH.section!==SEC||CHAT_MESSAGE_SPEECH.chat!==chatsVoiceChatIdentity()))stopChatMessageSpeech();"));
});

test('ElevenLabs is an explicit backup only: local 503 never falls back; explicit select routes to reserve', { skip }, async t => {
  const f = fixture({ status: 503 }); t.after(() => f.dispose()); const a = f.button('a');
  await f.click(a);
  assert.match(f.toasts.at(-1), /Локальная озвучка недоступна/); assert.equal(f.factories, 0); assert.equal(f.paidSpeaks, 0);
  assert.equal(vm.runInContext("selectChatMessageSpeechProvider('elevenlabs')", f.context), 'elevenlabs');
  await f.click(a); assert.equal(f.factories, 1); assert.equal(f.paidSpeaks, 1);
  assert.equal(f.calls.length, 1, 'reserve path makes no local request');
  vm.runInContext("selectChatMessageSpeechProvider('local')", f.context);
  assert.equal(vm.runInContext('CHAT_MESSAGE_AUDIO.provider', f.context), 'local');
});

test('live call/mic teardown stays separate: hidden releases the live session, message audio continues; Stop never touches the call', { skip }, async t => {
  const f = fixture(); t.after(() => f.dispose()); const a = f.button('a');
  const start = after.indexOf('function attachOwlChatVoiceLiveDocumentLifecycle(bridge, doc) {');
  const end = after.indexOf('\n}\n', start) + 3;
  vm.runInContext(after.slice(start, end), f.context);
  const bridge = { releases: 0, ctrl: { state: 'listening' }, isLiveSession: () => true, releaseLiveSession() { this.releases++; } };
  vm.runInContext('attachOwlChatVoiceLiveDocumentLifecycle', f.context)(bridge, f.doc);
  await f.click(a); await f.hide();
  assert.equal(bridge.releases, 1, 'hidden still tears down the live call/mic session');
  assert.equal(f.audios[0].paused, false, 'message audio is not part of live teardown');
  await f.show(); await f.click(a);
  assert.equal(bridge.releases, 1); assert.equal(f.live.stops, 0); assert.equal(f.live.ttsCancels, 0);
});
