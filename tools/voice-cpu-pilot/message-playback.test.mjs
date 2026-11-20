import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createMessagePlayback, messagePlaybackErrorText } from './message-playback.mjs';
import { createMessagePlaybackHandler } from './message-playback-api.mjs';
import { prepareMessagePage, prepareMessageMonitor, messageFixtureSource } from './prepare-message-playback.mjs';
import { createChatsVoiceIntegration } from '../../app/lib/chats-voice-integration.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const sourceRoot = process.env.VABES_MESSAGE_SOURCE || new URL('../../', import.meta.url);
const sourceFile = file => typeof sourceRoot === 'string' ? `${sourceRoot}/${file}` : new URL(file, sourceRoot);
const pageSource = await readFile(sourceFile('app/index.html'), 'utf8');
const monitorSource = await readFile(sourceFile('app/monitor.mjs'), 'utf8');
const preparedPage = prepareMessagePage(pageSource);
const fixtureSource = messageFixtureSource(preparedPage);

function wav() {
  const result = Buffer.alloc(44 + 22050 * 2 * 3);
  result.write('RIFF'); result.writeUInt32LE(result.length - 8, 4); result.write('WAVEfmt ', 8);
  result.writeUInt32LE(16, 16); result.writeUInt16LE(1, 20); result.writeUInt16LE(1, 22);
  result.writeUInt32LE(22050, 24); result.writeUInt32LE(44100, 28);
  result.writeUInt16LE(2, 32); result.writeUInt16LE(16, 34); result.write('data', 36); result.writeUInt32LE(result.length - 44, 40);
  return result;
}
const audioResponse = () => new Response(wav(), { headers: { 'content-type': 'audio/wav' } });
const statusResponse = (configured = true, provider = 'auto') => Response.json({ ok: true, owl: { voice: { provider, speakReplies: false }, eleven: { configured } } });
function fixture(request = async () => audioResponse()) {
  const audios = [], revoked = [], calls = [], events = [];
  let factories = 0;
  class Audio {
    constructor(url) { this.url = url; audios.push(this); }
    play() { this.onplaying?.(); return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute() {} load() {}
  }
  const options = { Audio, URL: { createObjectURL: () => `blob:fixture-${audios.length}`, revokeObjectURL: value => revoked.push(value) },
    getToken: () => 'fixture-token', onPlayback: event => events.push(event),
    fetch: (path, init) => { calls.push({ path, body: JSON.parse(init.body), signal: init.signal }); return request(path, init); },
    createElevenClient: opts => { factories++; return createChatsVoiceIntegration(opts); } };
  const client = createMessagePlayback(options);
  return { client, options, audios, revoked, calls, events, get factories() { return factories; } };
}

test('local default uses only /api/tts; explicit detail overrides cannot select a paid engine', async t => {
  const f = fixture(); t.after(() => f.client.dispose());
  const result = f.client.speak('Проверка.', { provider: 'elevenlabs', getSettings: () => statusResponse() });
  await tick(); assert.equal(f.audios.length, 1); f.audios[0].onended();
  assert.equal((await result).engine, 'local');
  assert.deepEqual(f.calls.map(c => c.path), ['/api/tts']);
  assert.deepEqual(f.calls[0].body, { text: 'Проверка.' }); assert.equal(f.factories, 0);
});

test('unavailable local is reported truthfully with no paid/browser fallback', async t => {
  const f = fixture(async () => new Response('', { status: 503 })); t.after(() => f.client.dispose());
  await assert.rejects(f.client.speak('Сообщение.'), { code: 'local-unavailable' });
  assert.equal(f.client.provider, 'local'); assert.equal(f.factories, 0); assert.equal(f.audios.length, 0);
  assert.deepEqual(f.calls.map(c => c.path), ['/api/tts']);
  assert.match(messagePlaybackErrorText('local-unavailable'), /Локальная озвучка недоступна/);
  assert.doesNotMatch(messagePlaybackErrorText('private-token-path'), /private-token-path/);
});

test('switching messages aborts generation and discards transport output that ignores abort', async t => {
  const late = deferred(); const f = fixture(async (_, init) => JSON.parse(init.body).text === 'Первое.' ? late.promise : audioResponse());
  t.after(() => f.client.dispose());
  const first = f.client.speak('Первое.'); await tick();
  const second = f.client.speak('Второе.'); await tick();
  assert.equal((await first).status, 'canceled'); assert.equal(f.calls[0].signal.aborted, true);
  late.resolve(audioResponse()); await tick(); assert.equal(f.audios.length, 1);
  f.audios[0].onended(); assert.equal((await second).status, 'completed'); assert.equal(f.factories, 0);
});

test('provider changes cancel audible playback, revoke its URL and preserve the next session', async t => {
  const f = fixture(); t.after(() => f.client.dispose());
  const first = f.client.speak('Первое. Второе.'); await tick(); const ended = f.audios[0].onended;
  f.client.selectProvider('off'); assert.equal((await first).status, 'canceled');
  assert.equal(f.audios[0].paused, true); assert.equal(f.revoked.length, 1); ended();
  assert.equal((await f.client.speak('Третье.')).status, 'silent'); assert.equal(f.calls.length, 1);
  for (const value of ['auto', 'browser', '', undefined]) assert.throws(() => f.client.selectProvider(value), { code: 'message-invalid-provider' });
  assert.equal(f.client.provider, 'off'); assert.equal(f.factories, 0);
});

test('explicit ElevenLabs uses the existing client with forced paid provider and separate settings read', async t => {
  const f = fixture(async (_, init) => JSON.parse(init.body).op === 'status' ? statusResponse() : new Response('fixture-mp3', { headers: { 'content-type': 'audio/mpeg' } }));
  t.after(() => f.client.dispose());
  f.client.selectProvider('elevenlabs'); assert.equal(f.calls.length, 0); assert.equal(f.factories, 0);
  const result = f.client.speak('Явный выбор.'); await tick(); assert.equal(f.audios.length, 1);
  f.audios[0].onended(); assert.equal((await result).engine, 'elevenlabs'); assert.equal(f.factories, 1);
  assert.deepEqual(f.calls.map(c => [c.path, c.body.op]), [['/api/owl', 'status'], ['/api/owl', 'tts']]);
});

test('reserve requires configuration and honors the server off/browser gate', async t => {
  for (const [configured, provider, code] of [[false, 'elevenlabs', 'no-key'], [true, 'browser', 'provider-browser'], [true, 'off', 'provider-browser']]) {
    const f = fixture(async () => statusResponse(configured, provider)); t.after(() => f.client.dispose());
    f.client.selectProvider('elevenlabs'); await assert.rejects(f.client.speak('Проверка.'), { code });
    assert.deepEqual(f.calls.map(c => c.body.op), ['status']); assert.equal(f.audios.length, 0);
  }
});

test('explicit reserve error never retries on local or browser', async t => {
  const f = fixture(async (_, init) => JSON.parse(init.body).op === 'status' ? statusResponse() : Response.json({ error: 'eleven-down' }, { status: 502 }));
  t.after(() => f.client.dispose()); f.client.selectProvider('elevenlabs');
  await assert.rejects(f.client.speak('Проверка.'), { code: 'eleven-down' });
  assert.equal(f.client.provider, 'elevenlabs'); assert.deepEqual(f.calls.map(c => c.body.op), ['status', 'tts']);
});

test('changing to local during pending reserve status suppresses the later paid request', async t => {
  const late = deferred(); const f = fixture(async path => path === '/api/owl' ? late.promise : audioResponse());
  t.after(() => f.client.dispose()); f.client.selectProvider('elevenlabs');
  const first = f.client.speak('Первое.'); await tick(); f.client.selectProvider('local');
  assert.equal((await first).status, 'canceled'); assert.equal(f.calls[0].signal.aborted, true);
  const second = f.client.speak('Второе.'); await tick(); late.resolve(statusResponse()); await tick();
  assert.deepEqual(f.calls.map(c => c.body.op || 'local'), ['status', 'local']);
  f.audios[0].onended(); assert.equal((await second).engine, 'local');
});

test('source transforms are exact, idempotent, and reject old, partial or duplicate wiring', () => {
  assert.equal(prepareMessagePage(preparedPage), preparedPage);
  const preparedMonitor = prepareMessageMonitor(monitorSource);
  assert.equal(prepareMessageMonitor(preparedMonitor), preparedMonitor);
  assert.throws(() => prepareMessagePage(preparedPage.replace('globalThis.VabesMessagePlayback = messagePlayback;', '')), /partial/);
  assert.throws(() => prepareMessagePage(`${preparedPage}\n let CHAT_MESSAGE_SPEECH=null;`), /duplicate/);
  assert.throws(() => prepareMessagePage(`${pageSource}VabesLocalMessagePlayback`), /prior pilot/);
  assert.throws(() => prepareMessageMonitor(preparedMonitor.replace('else if (!res.writableEnded) res.end();', '')), /partial/);
  assert.throws(() => prepareMessageMonitor(`${monitorSource}\nmessageCpuEngine`), /prior pilot/);
  assert.throws(() => prepareMessagePage(`${pageSource}\rbroken`), /line endings/);
  const crlf = prepareMessagePage(pageSource.replaceAll('\r\n', '\n').replaceAll('\n', '\r\n'));
  assert.equal(/(?<!\r)\n/.test(crlf), false);
  const region = source => source.slice(source.indexOf('function getChatsTtsBridge(){'), source.indexOf('let CHATS_CALL_AT=0;'));
  assert.equal(region(preparedPage), region(pageSource));
  assert.equal(fixtureSource.includes("else if(act==='listen')playChatMessageText(text,btn);"), true);
  let scripts = 0;
  for (const match of preparedPage.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\b(?:src|type)\s*=/.test(match[1])) continue;
    new vm.Script(match[2]); scripts++;
  }
  assert.ok(scripts >= 1);
});

function pageFixture(f) {
  const listeners = {}, messages = [{ id: 'a', text: 'Первое.' }, { id: 'b', text: 'Второе.' }], toasts = [];
  const document = { hidden: false, addEventListener(name, fn) { (listeners[name] ||= []).push(fn); } };
  const context = vm.createContext({ document, window: { addEventListener: document.addEventListener },
    VabesMessagePlayback: { createMessagePlayback: options => createMessagePlayback({ ...options, ...f.options }), messagePlaybackErrorText },
    TOKEN: 'fixture-token', LANG: 'ru', SEC: 'chats', CHATS_VOICE: { active: false }, CHATS_VOICE_ERROR: '',
    chatsVoiceChatIdentity: () => 'chat-a', syncChatsVoiceUi() {}, toast: text => toasts.push(text),
    resolvePlanningProjectKey: key => key, chatsHubProjectKey: () => 'fixture-project', planningMessagesThreadId: () => 'fixture-thread',
    loadProjectPlanningMessages: () => messages });
  vm.runInContext(fixtureSource, context);
  function button(id) {
    const card = { dataset: { chatMsgId: id }, closest: () => card };
    return { dataset: { chatAct: 'listen', chatMsgId: id }, attributes: { 'aria-pressed': 'false' },
      closest(selector) { return selector === '[data-chat-act]' ? this : selector === '[data-chat-more-menu]' ? null : card; },
      setAttribute(name, value) { this.attributes[name] = value; } };
  }
  return { context, listeners, document, toasts, button,
    async click(button) { await listeners.click[0]({ target: button }); await tick(); },
    stop() { vm.runInContext('stopChatMessageSpeech()', context); } };
}

test('actual message listener switches buttons, ignores stale end, toggles stop and stops on pagehide', async t => {
  const f = fixture(), page = pageFixture(f), a = page.button('a'), b = page.button('b');
  t.after(() => { page.stop(); f.client.dispose(); });
  await page.click(a); const ended = f.audios[0].onended;
  await page.click(b); assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(b.attributes['aria-pressed'], 'true');
  assert.equal(f.audios[0].paused, true); ended(); await tick(); assert.equal(b.attributes['aria-pressed'], 'true');
  await page.click(b); assert.equal(b.attributes['aria-pressed'], 'false'); assert.equal(f.audios[1].paused, true);
  await page.click(a); page.listeners.pagehide[0](); assert.equal(a.attributes['aria-pressed'], 'false');
  assert.equal(f.audios.at(-1).paused, true); assert.equal(f.factories, 0);
});

test('actual listener shows local unavailable, clears pressed state, and handles unloaded module', async t => {
  const f = fixture(async () => new Response('', { status: 503 })), page = pageFixture(f), a = page.button('a');
  t.after(() => { page.stop(); f.client.dispose(); });
  await page.click(a); assert.equal(a.attributes['aria-pressed'], 'false'); assert.match(page.toasts.at(-1), /Локальная озвучка недоступна/);
  assert.equal(f.factories, 0); assert.equal(page.context.CHATS_VOICE_ERROR, '');
  const unloaded = pageFixture(f); unloaded.context.VabesMessagePlayback = undefined;
  await unloaded.click(unloaded.button('a')); assert.match(unloaded.toasts.at(-1), /Локальная озвучка недоступна/);
});

test('actual page selection hook cancels audio and hidden document stops the next message', async t => {
  const f = fixture(), page = pageFixture(f), a = page.button('a'); t.after(() => { page.stop(); f.client.dispose(); });
  await page.click(a); assert.equal(vm.runInContext("selectChatMessageSpeechProvider('off')", page.context), 'off');
  assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(f.audios[0].paused, true);
  vm.runInContext("selectChatMessageSpeechProvider('local')", page.context); await page.click(a);
  page.document.hidden = true; page.listeners.visibilitychange[0]();
  assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(f.audios[1].paused, true);
});

test('unchanged chat/section lifecycle cancels the new adapter without owning the call bridge', async t => {
  const f = fixture(), page = pageFixture(f), a = page.button('a'); t.after(() => { page.stop(); f.client.dispose(); });
  const begin = preparedPage.indexOf('function syncChatsVoiceTurn(){');
  const end = preparedPage.indexOf('function captureChatsVoiceTurn(', begin);
  page.context.CHATS_VOICE_TURN = null;
  page.context.CHATS_TTS_BRIDGE = { cancel() { throw Error('message adapter touched call bridge'); } };
  vm.runInContext(preparedPage.slice(begin, end), page.context);
  await page.click(a); page.context.chatsVoiceChatIdentity = () => 'chat-b';
  vm.runInContext('syncChatsVoiceTurn()', page.context);
  assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(f.audios[0].paused, true);
  await page.click(a); page.context.SEC = 'project'; vm.runInContext('syncChatsVoiceTurn()', page.context);
  assert.equal(a.attributes['aria-pressed'], 'false'); assert.equal(f.audios[1].paused, true);
});

async function serverFixture(engine) {
  let server;
  const handler = createMessagePlaybackHandler({ engine, token: 'fixture-token', getPort: () => server.address().port });
  server = http.createServer((req, res) => void handler(req, res).catch(() => { res.statusCode = 500; res.end(); }));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  return { server, origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }) };
}

test('HTTP handoff serves exact modules, enforces origin/token and reports unavailable without starting an engine', async t => {
  let calls = 0;
  const f = await serverFixture({ async synthesize() { calls++; throw Error('unavailable'); } }); t.after(f.close);
  for (const path of ['message-playback.mjs', 'client.mjs']) {
    const res = await fetch(`${f.origin}/voice-cpu-pilot/${path}`); assert.equal(res.status, 200); assert.match(res.headers.get('content-type'), /javascript/);
  }
  assert.equal((await fetch(`${f.origin}/voice-cpu-pilot/worker.py`)).status, 404);
  assert.equal((await fetch(`${f.origin}/api/tts`, { method: 'POST' })).status, 403);
  assert.equal((await fetch(`${f.origin}/api/tts`, { method: 'POST', headers: { origin: f.origin, 'x-loops-token': 'fixture-token', 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Проверка.' }) })).status, 503);
  assert.equal(calls, 1);
});

test('Edge fixture: actual listener, native Audio, module route and no paid/browser/external calls', { skip: !process.env.VABES_MESSAGE_BROWSER }, async t => {
  const { chromium } = await import('playwright');
  let unavailable = false; const texts = [];
  const f = await serverFixture({ async synthesize(text) { texts.push(text); if (unavailable) throw Error('unavailable'); return wav(); } }); t.after(f.close);
  const browser = await chromium.launch({ channel: 'msedge', headless: true }); t.after(() => browser.close());
  const page = await browser.newPage(); const external = [], paid = [], pageErrors = [];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== f.origin) { external.push(url.origin); return route.abort(); }
    if (url.pathname === '/api/owl') { paid.push(url.pathname); return route.fulfill({ status: 500 }); }
    if (url.pathname !== '/fixture') return route.continue();
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<meta charset="utf-8"><div data-chats-hub><div data-chat-msg-id="a"><button data-chat-act="listen" data-chat-msg-id="a">Первое</button></div><div data-chat-msg-id="b"><button data-chat-act="listen" data-chat-msg-id="b">Второе</button></div></div><script type="module">
import * as module from '/voice-cpu-pilot/message-playback.mjs';
globalThis.VabesMessagePlayback=module;
globalThis.browserCalls=0; speechSynthesis.speak=()=>{globalThis.browserCalls++;};
const TOKEN='fixture-token',LANG='ru',SEC='chats',CHATS_VOICE={active:false}; let CHATS_VOICE_ERROR='';
const chatsVoiceChatIdentity=()=> 'chat-a',syncChatsVoiceUi=()=>{},toast=text=>(globalThis.lastToast=text);
const resolvePlanningProjectKey=key=>key,chatsHubProjectKey=()=> 'project',planningMessagesThreadId=()=> 'thread';
const loadProjectPlanningMessages=()=>[{id:'a',text:'Первое.'},{id:'b',text:'Второе.'}];
globalThis.audioInstances=[];const NativeAudio=globalThis.Audio;
globalThis.Audio=class extends NativeAudio{constructor(...args){super(...args);audioInstances.push(this);}};
${fixtureSource}
globalThis.fixtureReady=true;
</script>` });
  });
  page.on('pageerror', err => pageErrors.push(err.message));
  await page.goto(`${f.origin}/fixture`);
  async function until(fn) { for (let i = 0; i < 100; i++) { if (await page.evaluate(fn)) return; await new Promise(resolve => setTimeout(resolve, 30)); } throw Error('browser fixture deadline'); }
  await until(() => globalThis.fixtureReady);
  await page.locator('[data-chat-msg-id="a"] button').click();
  await until(() => audioInstances.length === 1 && !audioInstances[0].paused && audioInstances[0].currentTime > 0);
  await page.locator('[data-chat-msg-id="b"] button').click();
  await until(() => audioInstances.length === 2 && !audioInstances[1].paused && audioInstances[1].currentTime > 0);
  assert.equal(await page.evaluate(() => audioInstances[0].paused), true);
  assert.equal(await page.locator('[data-chat-msg-id="a"] button').getAttribute('aria-pressed'), 'false');
  await page.locator('[data-chat-msg-id="b"] button').click();
  assert.equal(await page.evaluate(() => audioInstances[1].paused), true);
  unavailable = true; await page.locator('[data-chat-msg-id="a"] button').click();
  await until(() => /Локальная озвучка недоступна/.test(globalThis.lastToast));
  assert.equal(await page.locator('[data-chat-msg-id="a"] button').getAttribute('aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => browserCalls), 0);
  assert.deepEqual(texts, ['Первое.', 'Второе.', 'Первое.']); assert.deepEqual(paid, []); assert.deepEqual(external, []); assert.deepEqual(pageErrors, []);
});
