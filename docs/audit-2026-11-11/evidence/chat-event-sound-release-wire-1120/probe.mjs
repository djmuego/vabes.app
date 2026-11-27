import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { root, wireBase, prepareReleaseWire, preparePage, scratch, digest, once } from '../../../../tools/prepare-chat-event-sound-release-wire-1120.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const manifest = prepareReleaseWire();
const html = readFileSync(resolve(root, scratch, 'applied/app/index.html'), 'utf8');
const base = readFileSync(resolve(root, wireBase.source));
const assetsPath = resolve(root, wireBase.assets), assets = JSON.parse(readFileSync(assetsPath));
const origin = 'http://127.0.0.1:47694';
const allResults = [];
let browser;
before(async () => { browser = await chromium.launch({ channel: 'msedge', headless: true }); });
after(async () => {
  await browser?.close();
  writeFileSync(resolve(root, scratch, 'browser-results.json'), JSON.stringify({ manifest, browser: browser?.version(), cases: allResults }, null, 2) + '\n');
});

async function fixture({ navV2 = false, pageHtml = html } = {}) {
  const result = { navV2, pageSha256: digest(pageHtml), requests: [], blocked: [], errors: [], checks: [] };
  allResults.push(result);
  const context = await browser.newContext({ viewport: { width: 820, height: 960 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addInitScript(({ navV2 }) => {
    if (window !== window.top) return;
    localStorage.setItem('tb6.ui.projectNavV2', navV2 ? '1' : '0');
    localStorage.setItem('tb6.bell', '1'); localStorage.setItem('vabes.owl.volume', '0.4');
    localStorage.setItem('vabes.owl.presenceMode', 'on');
    window.__fixture = { sources: [], decoded: [], recognitions: [], utterances: [], confirmed: [], legacy: [], contexts: 0 };
    const f = window.__fixture;
    class StubContext {
      constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.sampleRate = 16000; f.contexts++; }
      async resume() { this.state = 'running'; } async close() { this.state = 'closed'; }
      async decodeAudioData(bytes) {
        const cue = ({ 12716: 'mic-ready', 9260: 'message-sent', 21548: 'notification' })[bytes.byteLength] || 'legacy';
        f.decoded.push(cue); return { cue, duration: 0.1 };
      }
      createGain() { return { gain: { value: 0, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }; }
      createBufferSource() { return { connect() {}, disconnect() {}, playbackRate: { value: 1 },
        start() { this.cue = this.buffer?.cue || 'legacy'; this.active = true; f.sources.push(this); },
        stop() { this.active = false; this.onended?.(); } }; }
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createScriptProcessor() { return { connect() {}, disconnect() {} }; }
    }
    window.AudioContext = window.webkitAudioContext = StubContext;
    class StubAudio {
      constructor() { this.paused = true; }
      play() { this.paused = false; this.onplaying?.(); return Promise.resolve(); }
      pause() { this.paused = true; } removeAttribute() {} load() {}
    }
    window.Audio = StubAudio;
    class Recognition {
      constructor() { f.recognitions.push(this); }
      start() {} abort() { this.aborted = true; }
    }
    window.SpeechRecognition = window.webkitSpeechRecognition = Recognition;
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      speak(utterance) { utterance.active = true; f.utterances.push(utterance); utterance.onstart?.(); },
      cancel() { for (const utterance of f.utterances) utterance.active = false; }, getVoices: () => [],
    } });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    let legacySounds;
    Object.defineProperty(window, 'VabesSounds', { configurable: true, get: () => legacySounds, set(value) {
      legacySounds = { ...value, play(...args) { f.legacy.push(args[0]); return value.play(...args); } };
    } });
  }, { navV2 });
  const page = await context.newPage(); page.setDefaultTimeout(7000);
  page.on('pageerror', error => result.errors.push(error.message));
  const projects = [['vabes', 'Vabes'], ['luna', 'Luna']].map(([key, name]) => ({ key, name, folder: 'D:/fixture/' + key, cycles: [] }));
  const status = { now: new Date(2026, 10, 20, 12).getTime(), version: 'offline-sound-fixture',
    projectRegistry: { projects, providers: [], capabilities: {} },
    projects: projects.map(project => ({ key: project.key, name: project.name, ageMin: 2, status: { goal: 'Fixture' } })),
    lanes: [], summary: { working: 0, unitsToday: 0, releasesToday: 0, blockedToday: 0 },
    decisions: [], attention: [], feed: [], power: [], machine: { cpu: 9, ramFreeGB: 10, ramTotalGB: 32, slots: [] } };
  const sends = [], microphones = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin) { result.blocked.push(url.origin + url.pathname); return route.abort(); }
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageHtml.replace('__TOKEN__', 'fixture-token') });
    const asset = assets.assets.find(entry => entry.url === url.pathname);
    if (asset) return route.fulfill({ path: resolve(dirname(assetsPath), asset.relativePath), contentType: url.pathname.endsWith('.wav') ? 'audio/wav' : 'text/javascript' });
    if (url.pathname === '/api/status') return route.fulfill({ json: status });
    if (url.pathname === '/api/plan') return route.fulfill({ json: { state: 'no-data', reason: 'fixture' } });
    if (url.pathname === '/api/tts') return route.fulfill({ contentType: 'audio/wav', body: Buffer.from([1, 2, 3]) });
    if (url.pathname === '/api/voice-local-stt') {
      const body = request.postDataJSON(); result.requests.push({ path: url.pathname, op: body.op });
      if (body.op === 'start') { microphones.push(route); return; }
      return route.fulfill({ json: { ok: true } });
    }
    if (url.pathname === '/api/owl' && request.method() === 'POST') {
      const body = request.postDataJSON(); result.requests.push({ path: url.pathname, op: body.op });
      if (body.op === 'chat') { sends.push({ route, body }); return; }
      if (body.op === 'status') return route.fulfill({ json: { ok: true, owl: { voice: { provider: 'browser', speakReplies: true, volume: 0.4 },
        eleven: { configured: false }, workspace: { projectsRoot: 'D:/fixture', available: true } } } });
      return route.fulfill({ status: 403, json: { ok: false } });
    }
    if (url.pathname === '/api/planning-chat-state' && request.method() === 'POST') return route.fulfill({ json: {} });
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: request.method() === 'GET' ? 200 : 403, json: {} });
    // Unlisted scripts are refused. No fallback to mutable owner sources or a running server.
    return route.fulfill({ status: 404, body: '' });
  });
  await page.goto(origin + '/#chats:vabes', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => globalThis.VabesDashboard && typeof submitProjectPlanningMessage === 'function' && D?.projects?.length === 2);
  await page.evaluate(() => setSec('chats', 'vabes', 'project-architect'));
  await page.evaluate(() => {
    if (globalThis.VabesChatSounds) {
      const real = VabesChatSounds;
      globalThis.VabesChatSounds = { ...real,
        messageAccepted(input) { __fixture.confirmed.push({ type: 'send', input }); return real.messageAccepted(input); },
        microphoneReady(input) { __fixture.confirmed.push({ type: 'mic', input }); return real.microphoneReady(input); },
      };
    }
    const button = document.createElement('button'); button.id = 'fixture-unlock'; button.textContent = 'Unlock';
    button.style.cssText = 'position:fixed;right:0;top:0;z-index:2147483647'; document.body.append(button);
  });
  await page.locator('#fixture-unlock').click();
  if (pageHtml.includes('VABES_CHAT_EVENT_SOUND_RUNTIME_START')) await page.waitForFunction(() => ['mic-ready', 'message-sent', 'notification'].every(cue => __fixture.decoded.includes(cue)));
  return { page, result, context, status, sends, microphones,
    cues: () => page.evaluate(() => __fixture.sources.filter(source => source.cue !== 'legacy').map(source => source.cue)),
    finish: () => page.evaluate(() => { for (const source of __fixture.sources) if (source.active) { source.active = false; source.onended?.(); } }),
    async send(text, response = { ok: true, reply: 'Fixture accepted' }) {
      const index = sends.length;
      await page.evaluate(text => { window.__pendingSend = submitProjectPlanningMessage('vabes', text); }, text);
      await page.waitForFunction(() => isPlanningChatBusy('vabes', 'project-architect'));
      for (let n = 0; n < 70 && sends.length <= index; n++) await new Promise(resolve => setTimeout(resolve, 20));
      assert.equal(sends.length, index + 1);
      await sends[index].route.fulfill({ json: response });
      await page.evaluate(() => window.__pendingSend);
    },
    async snapshot(count, advance = 0) {
      status.now += advance; status.summary.releasesToday = count;
      await page.evaluate(data => VabesDashboard.update(data, 'en'), status);
    },
    async close() { await context.close(); assert.deepEqual(result.errors, [], 'Page errors'); },
  };
}

test('exact patch, deterministic result and wrong-preimage refusal', () => {
  assert.equal(digest(base), wireBase.sha256);
  assert.equal(digest(html), manifest.resultSha256);
  assert.equal(preparePage(base, assets).page, html);
  assert.throws(() => preparePage(Buffer.from('wrong source'), assets), /Wrong common preimage/);
  assert.deepEqual(manifest.targets, ['app/index.html']); assert.deepEqual(manifest.assetDeltas, []);
});

for (const navV2 of [false, true]) {
  test(`actual patched page navV2=${navV2}: committed send, readiness, status, mute, retry and both speech owners`, async () => {
    const f = await fixture({ navV2 });
    try {
      const { page } = f;
      assert.deepEqual(await f.cues(), []);
      const originalSends = f.sends.length;
      await page.evaluate(() => { window.__pendingSend = submitProjectPlanningMessage('vabes', 'Pending original'); });
      await page.waitForFunction(() => isPlanningChatBusy('vabes', 'project-architect'));
      assert.deepEqual(await f.cues(), []);
      assert.equal(await page.evaluate(() => submitProjectPlanningMessage('vabes', 'Busy retry')), false);
      for (let n = 0; n < 70 && f.sends.length === originalSends; n++) await new Promise(resolve => setTimeout(resolve, 20));
      assert.equal(f.sends.length, originalSends + 1);
      await f.sends.at(-1).route.fulfill({ json: { ok: true, reply: 'Committed' } }); await page.evaluate(() => __pendingSend);
      assert.deepEqual(await f.cues(), ['message-sent']); await f.finish();
      await page.evaluate(() => VabesChatSounds.messageAccepted(__fixture.confirmed.find(event => event.type === 'send').input));
      assert.equal((await f.cues()).length, 1); f.result.checks.push('confirmed-send-and-retry');
      await f.send('Failure', { ok: false, message: 'Fixture rejected' }); assert.equal((await f.cues()).length, 1);
      // Actual cached page factory, actual embedded local class, fake devices/transport.
      await page.evaluate(() => getChatsVoiceController().start());
      for (let n = 0; n < 70 && !f.microphones.length; n++) await new Promise(resolve => setTimeout(resolve, 20));
      assert.equal(f.microphones.length, 1); assert.equal((await f.cues()).length, 1);
      await f.microphones[0].fulfill({ json: { ok: true, sessionId: 'fixture-ready' } });
      await page.waitForFunction(() => __fixture.confirmed.some(event => event.type === 'mic'));
      assert.deepEqual(await f.cues(), ['message-sent', 'mic-ready']); await f.finish();
      await page.evaluate(() => { VabesChatSounds.microphoneReady(__fixture.confirmed.find(event => event.type === 'mic').input); CHATS_VOICE.stop(); });
      assert.equal((await f.cues()).length, 2); f.result.checks.push('actual-local-mic-after-ack');
      await f.snapshot(0); await f.snapshot(1, 11000); await f.finish(); await f.snapshot(1);
      assert.deepEqual(await f.cues(), ['message-sent', 'mic-ready', 'notification']);
      assert.equal(await page.evaluate(() => __fixture.legacy.filter(kind => kind === 'success').length), 0);
      await f.snapshot(2, 1000); assert.equal((await f.cues()).length, 3);
      await f.snapshot(3, 10000); assert.equal((await f.cues()).length, 4); await f.finish();
      f.result.checks.push('single-status-owner-existing-gap');
      await page.evaluate(() => VabesDashboard.setSoundOptions({ sound: false }));
      await f.send('Muted send'); await f.snapshot(4, 11000); assert.equal((await f.cues()).length, 4);
      await page.evaluate(() => VabesDashboard.setSoundOptions({ sound: true })); await f.snapshot(4);
      await page.evaluate(() => VabesChatSounds.messageAccepted(__fixture.confirmed.filter(event => event.type === 'send').at(-1).input));
      assert.equal((await f.cues()).length, 4); f.result.checks.push('mute-no-delayed-replay');
      await page.evaluate(() => localStorage.setItem('vabes.owl.presenceMode', 'off'));
      await f.snapshot(5, 11000); assert.equal((await f.cues()).length, 4);
      await page.evaluate(() => localStorage.setItem('vabes.owl.presenceMode', 'on')); await f.snapshot(5);
      assert.equal((await f.cues()).length, 4); f.result.checks.push('actual-presence-policy');
      for (const kind of ['message', 'call']) {
        await page.evaluate(kind => {
          const speech = kind === 'message' ? getChatMessageAudio() : getChatsTtsBridge();
          window.__speaking = speech.speak('Fixture speech has priority.');
        }, kind);
        await page.waitForFunction(kind => (kind === 'message' ? getChatMessageAudio() : getChatsTtsBridge()).playback.state === 'playing', kind);
        await f.send('During ' + kind + ' speech'); await f.snapshot(kind === 'message' ? 6 : 7, 11000);
        await page.evaluate(() => VabesChatSounds.onSpeech({ state: 'idle', engine: 'old-owner' }));
        assert.equal((await f.cues()).length, 4);
        await page.evaluate(kind => (kind === 'message' ? getChatMessageAudio() : getChatsTtsBridge()).cancel(), kind);
        await page.evaluate(() => __speaking);
        await page.evaluate(() => VabesChatSounds.messageAccepted(__fixture.confirmed.filter(event => event.type === 'send').at(-1).input));
        assert.equal((await f.cues()).length, 4);
      }
      await f.send('Future action'); assert.equal((await f.cues()).length, 5); await f.finish();
      f.result.checks.push('message-and-call-speech-current-owner');
      await page.evaluate(() => setSec('chats', 'luna')); await page.evaluate(() => setSec('chats', 'vabes'));
      await f.snapshot(7); assert.equal((await f.cues()).length, 5);
      f.result.checks.push('project-switch-no-replay');
    } finally { await f.close(); }
  });
}

test('negative control: unchanged common preimage has no sound adapter hooks', async () => {
  const f = await fixture({ pageHtml: base.toString('utf8') });
  try { await f.send('No wire'); assert.equal(await f.page.evaluate(() => typeof VabesChatSounds), 'undefined'); assert.deepEqual(await f.cues(), []); }
  finally { await f.close(); }
});
test('negative control: absent publisher loses the fresh status cue', async () => {
  const broken = html.replace(/^    document.dispatchEvent\(new CustomEvent\('vabes-status-snapshot',[^\n]+\n/m, '');
  assert.notEqual(broken, html);
  const f = await fixture({ pageHtml: broken });
  try { await f.snapshot(0); await f.snapshot(1, 11000); assert.deepEqual(await f.cues(), []); }
  finally { await f.close(); }
});
test('negative control: message-only getter allows a cue over the actual conversation bridge', async () => {
  const broken = once(html, '[CHAT_MESSAGE_AUDIO?.playback,CHATS_TTS_BRIDGE?.playback]', '[CHAT_MESSAGE_AUDIO?.playback]');
  const f = await fixture({ pageHtml: broken });
  try {
    await f.page.evaluate(() => { window.__speaking = getChatsTtsBridge().speak('Actual call bridge.'); });
    await f.page.waitForFunction(() => getChatsTtsBridge().playback.state === 'playing');
    await f.send('Bad wire overlaps speech'); assert.deepEqual(await f.cues(), ['message-sent']);
    await f.page.evaluate(() => getChatsTtsBridge().cancel()); await f.page.evaluate(() => __speaking);
  } finally { await f.close(); }
});
test('negative control: keeping old ordinary playback produces a second owner request', async () => {
  const broken = once(html, '/* Ordinary release audio belongs to the single page adapter. */', "if(!nativeAvailable())void audio.play('success',{eventId});");
  const f = await fixture({ pageHtml: broken });
  try {
    await f.snapshot(0); await f.snapshot(1, 11000);
    assert.deepEqual(await f.cues(), ['notification']);
    assert.equal(await f.page.evaluate(() => __fixture.legacy.filter(kind => kind === 'success').length), 1);
  } finally { await f.close(); }
});

test('current dashboard policy refuses absent, failed, malformed and rejected asynchronous policy', async () => {
  const f = await fixture();
  try {
    await f.snapshot(0);
    await f.page.evaluate(() => { window.__originalPresence = VabesOwlAudio; });
    let count = 0;
    for (const kind of ['absent', 'failed', 'malformed', 'async']) {
      await f.page.evaluate(kind => {
        globalThis.VabesOwlAudio = kind === 'absent' ? null : { ...__originalPresence,
          composeNotificationSound() {
            if (kind === 'failed') throw new Error('Fixture policy failure');
            if (kind === 'async') return Promise.reject(new Error('Fixture async refusal'));
            return { play: 'ambiguous' };
          } };
      }, kind);
      await f.snapshot(++count, 11000);
      await f.page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      assert.deepEqual(await f.cues(), []);
    }
    assert.deepEqual(await f.page.evaluate(() => VabesDashboard.decideOrdinaryRelease(NaN)), { play: null });
    await f.page.evaluate(() => { globalThis.VabesOwlAudio = __originalPresence; });
    await f.snapshot(count); assert.deepEqual(await f.cues(), []);
    await f.snapshot(count + 1, 11000); assert.deepEqual(await f.cues(), ['notification']);
  } finally { await f.close(); }
});
