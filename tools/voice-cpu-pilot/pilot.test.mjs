import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import vm from 'node:vm';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { createLocalPlayback, createLocalTransport, splitLocalText, createMessagePlaybackRouter } from './client.mjs';
import { createCpuEngine } from './engine.mjs';
import { createPilotServer } from './server.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const audioBlob = () => new Blob([new Uint8Array(100)], { type: 'audio/wav' });
test('ElevenLabs reserve requires explicit selection and configured flag; no local fallback', async () => {
  let paid = 0, local = 0;
  const router = createMessagePlaybackRouter({ local: { speak() { local++; throw Error('local-failed'); }, cancel() {} },
    elevenlabs: { speak() { paid++; return { status: 'completed' }; }, cancel() {} }, elevenConfigured: () => true });
  await assert.rejects(router.speak('Текст.')); assert.equal(paid, 0); assert.equal(local, 1);
  await router.speak('Текст.', { provider: 'elevenlabs' }); assert.equal(paid, 1);
  await assert.rejects(router.speak('Текст.', { provider: 'auto' }));
  await assert.rejects(router.speak('Текст.', { provider: 'browser' })); assert.equal(paid, 1);
  const noKey = createMessagePlaybackRouter({ elevenlabs: { speak() { paid++; } } });
  await assert.rejects(noKey.speak('Текст.', { provider: 'elevenlabs' }), { code: 'local-reserve-unconfigured' }); assert.equal(paid, 1);
});
function player(synthesize, extra = {}) {
  const audios = [], revoked = [], events = [];
  class Audio {
    constructor() { audios.push(this); }
    play() { this.onplaying?.(); return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute() {} load() {}
  }
  const client = createLocalPlayback({ synthesize, Audio, URL: { createObjectURL: () => 'blob:local', revokeObjectURL: url => revoked.push(url) }, onPlayback: e => events.push(e), ...extra });
  return { client, audios, revoked, events };
}

test('local failure and missing engine never invoke browser or paid fallback', async () => {
  let external = 0;
  const oldFetch = globalThis.fetch, oldSpeech = globalThis.speechSynthesis;
  globalThis.fetch = () => { external++; throw Error('external'); };
  globalThis.speechSynthesis = { speak() { external++; } };
  try {
    for (const synthesize of [undefined, async () => { throw Error('private path / token'); }]) {
      const p = player(synthesize);
      await assert.rejects(p.client.speak('Проверка.'), { code: 'local-unavailable' });
      assert.equal(p.audios.length, 0); assert.equal(p.events.at(-1).state, 'error');
    }
    assert.equal(external, 0);
  } finally { globalThis.fetch = oldFetch; globalThis.speechSynthesis = oldSpeech; }
});
test('cancel during generation resolves promptly and discards late audio', async () => {
  const late = deferred(); let signal;
  const p = player((_, options) => { signal = options.signal; return late.promise; });
  const result = p.client.speak('Первое предложение. Второе предложение.');
  await tick(); p.client.cancel();
  assert.equal((await result).status, 'canceled'); assert.equal(signal.aborted, true);
  late.resolve(audioBlob()); await tick(); assert.equal(p.audios.length, 0);
});
test('cancel playing pauses audio, revokes URL and suppresses next chunks', async () => {
  let calls = 0;
  const p = player(async () => { calls++; return audioBlob(); });
  const result = p.client.speak('Первое. Второе.'); await tick();
  assert.equal(p.audios.length, 1);
  const lateEnd = p.audios[0].onended;
  p.client.cancel(); lateEnd();
  assert.equal((await result).status, 'canceled'); await tick();
  assert.equal(p.audios[0].paused, true); assert.equal(p.revoked.length, 1); assert.equal(calls, 1);
});
test('replacement request owns playback even when old synthesis resolves last', async () => {
  const late = deferred(); let calls = 0;
  const p = player(() => ++calls === 1 ? late.promise : Promise.resolve(audioBlob()));
  const first = p.client.speak('Первый.'); await tick();
  const second = p.client.speak('Второй.'); await tick();
  late.resolve(audioBlob()); await tick(); assert.equal(p.audios.length, 1);
  p.audios[0].onended(); assert.equal((await second).status, 'completed'); assert.equal((await first).status, 'canceled');
});
test('timeout aborts transport and late data cannot play', async () => {
  const late = deferred(); const p = player(() => late.promise, { timeoutMs: 15 });
  await assert.rejects(p.client.speak('Текст.'), { code: 'local-timeout' });
  late.resolve(audioBlob()); await tick(); assert.equal(p.audios.length, 0);
});
test('dispose, language and text limits fail without synthesis', async () => {
  let calls = 0; const p = player(() => { calls++; });
  await assert.rejects(p.client.speak('hello', { language: 'en' }), { code: 'local-language' });
  await assert.rejects(p.client.speak('я'.repeat(12001)), { code: 'local-invalid-text' });
  p.client.dispose(); await assert.rejects(p.client.speak('Текст.'), { code: 'disposed' }); assert.equal(calls, 0);
  assert.deepEqual(splitLocalText('   '), []);
  assert.equal(splitLocalText('я'.repeat(501)).join(''), 'я'.repeat(501));
});
test('reentrant cancellation in playback observer prevents generation', async () => {
  let calls = 0, client;
  client = player(() => { calls++; }, { onPlayback: e => { if (e.state === 'preparing') client.cancel(); } }).client;
  assert.equal((await client.speak('Текст.')).status, 'canceled'); assert.equal(calls, 0);
});
test('transport stays local, bounds bytes and rejects wrong audio', async () => {
  assert.throws(() => createLocalTransport({ endpoint: 'https://example.com/tts' }));
  for (const response of [new Response('oops', { headers: { 'content-type': 'text/html' } }), new Response(new Uint8Array(8 * 1024 * 1024 + 1), { headers: { 'content-type': 'audio/wav' } })]) {
    const fn = createLocalTransport({ fetch: async (url, request) => {
      assert.equal(url, '/api/tts'); assert.equal(JSON.parse(request.body).text, 'Текст.'); return response;
    } });
    await assert.rejects(fn('Текст.', { signal: new AbortController().signal }), { code: 'local-invalid-audio' });
  }
});

function fakeEngine({ delay = 10, timeoutMs = 2000, readyDelay = 0, malformed = false } = {}) {
  const children = [];
  const code = `import readline from 'node:readline';
    setTimeout(()=>console.log(JSON.stringify({type:'ready'})),${readyDelay});
    readline.createInterface({input:process.stdin}).on('line',line=>{
      const req=JSON.parse(line); const wav=Buffer.alloc(80); wav.write('RIFF');wav.write('WAVE',8);
      setTimeout(()=>console.log(${malformed ? "'invalid-json'" : "JSON.stringify({type:'audio',id:req.id,wav:wav.toString('base64')})"}),${delay});
    });`;
  const engine = createCpuEngine({ python: 'fake', model: 'fake', timeoutMs, spawnImpl: (_, __, options) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], options); children.push(child); return child;
  } });
  return { engine, children };
}
test('resident manager reuses CPU worker and rejects overlapping work', async t => {
  const { engine, children } = fakeEngine(); t.after(() => engine.close());
  const first = engine.synthesize('Текст.');
  await assert.rejects(engine.synthesize('Другой.'), { code: 'local-busy' });
  assert.equal((await first).toString('ascii', 0, 4), 'RIFF');
  await engine.synthesize('Ещё.'); assert.equal(children.length, 1);
});
test('process cancellation kills exact child; next request gets fresh worker', async t => {
  const { engine, children } = fakeEngine({ delay: 100 }); t.after(() => engine.close());
  const abort = new AbortController(); const first = engine.synthesize('Текст.', { signal: abort.signal });
  const rejected = assert.rejects(first, { code: 'local-canceled' });
  await tick(); abort.abort(); await rejected;
  assert.equal(children.length, 1); assert.ok(children[0].exitCode !== null || children[0].signalCode !== null);
  await engine.synthesize('После отмены.'); assert.equal(children.length, 2);
});
test('immediate abort does not spawn worker after awaiting close', async () => {
  const { engine, children } = fakeEngine();
  const abort = new AbortController(); const run = engine.synthesize('Текст.', { signal: abort.signal });
  abort.abort(); await assert.rejects(run, { code: 'local-canceled' }); await tick();
  assert.equal(children.length, 0); await engine.close();
});
test('startup timeout and malformed worker fail closed', async () => {
  for (const params of [{ readyDelay: 2000, timeoutMs: 40 }, { malformed: true }]) {
    const { engine, children } = fakeEngine(params);
    await assert.rejects(engine.synthesize('Текст.'), { code: params.malformed ? 'local-protocol' : 'local-timeout' });
    await engine.close(); assert.ok(children[0].exitCode !== null || children[0].signalCode !== null);
  }
  const missing = createCpuEngine(); await assert.rejects(missing.synthesize('Текст.'), { code: 'local-unavailable' }); await missing.close();
});
test('close during startup settles the caller without waiting for the generation timeout', async () => {
  const { engine, children } = fakeEngine({ readyDelay: 2000 });
  const result = engine.synthesize('Текст.');
  const rejected = assert.rejects(result, { code: 'local-canceled' });
  await tick(); await engine.close(); await rejected;
  assert.equal(children.length, 1); assert.ok(children[0].exitCode !== null || children[0].signalCode !== null);
});

async function serve(engine) {
  const token = 'synthetic-test-token'; const server = createPilotServer({ engine, token });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { server, origin, headers: { origin, 'x-loops-token': token, 'content-type': 'application/json' }, async close() { server.closeAllConnections(); await new Promise(r => server.close(r)); await engine.close?.(); } };
}
test('HTTP enforces token/origin/host, rejects invalid input and has no provider route', async t => {
  let calls = 0; const s = await serve({ synthesize: async () => { calls++; return Buffer.alloc(50); } }); t.after(s.close);
  for (const headers of [{}, { ...s.headers, origin: 'https://remote.invalid' }, { ...s.headers, 'x-loops-token': 'wrong' }]) {
    assert.equal((await fetch(s.origin + '/api/tts', { method: 'POST', headers, body: '{"text":"Текст."}' })).status, 403);
  }
  assert.equal(s.headers['x-loops-token'].length, 'synthetic-test-wrong'.length);
  assert.equal((await fetch(s.origin + '/api/tts', { method: 'POST', headers: { ...s.headers, 'x-loops-token': 'synthetic-test-wrong' }, body: '{"text":"Текст."}' })).status, 403);
  const badHost = await new Promise((resolve, reject) => {
    const req = http.request(s.origin + '/api/tts', { method: 'POST', headers: { ...s.headers, host: 'remote.invalid' } }, res => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject); req.end('{"text":"Текст."}');
  });
  assert.equal(badHost, 403);
  for (const body of ['{', '{"text":""}', JSON.stringify({ text: 'я'.repeat(421) }), '{"text":"текст","model":"arbitrary"}']) {
    assert.equal((await fetch(s.origin + '/api/tts', { method: 'POST', headers: s.headers, body })).status, 400);
  }
  assert.equal((await fetch(s.origin + '/api/owl', { method: 'POST', headers: s.headers, body: '{}' })).status, 404);
  assert.equal(calls, 0);
  const response = await fetch(s.origin + '/api/tts', { method: 'POST', headers: s.headers, body: '{"text":"Текст."}' });
  assert.equal(response.status, 200); assert.equal(response.headers.get('content-type'), 'audio/wav'); assert.equal(calls, 1);
});
test('HTTP client disconnect aborts synthesis', async t => {
  const started = deferred(), aborted = deferred();
  const s = await serve({ synthesize: (_, { signal }) => {
    signal.addEventListener('abort', () => aborted.resolve()); started.resolve();
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error('canceled'))));
  } }); t.after(s.close);
  const abort = new AbortController();
  const response = fetch(s.origin + '/api/tts', { method: 'POST', headers: s.headers, signal: abort.signal, body: '{"text":"Текст."}' }).catch(() => {});
  await started.promise; abort.abort(); await response;
  await Promise.race([aborted.promise, new Promise((_, reject) => setTimeout(() => reject(Error('abort not propagated')), 1000).unref())]);
});

test('integration hunk preserves speaker/cancel interface and separates message playback from call bridge', async () => {
  const patch = (await readFile(new URL('../../docs/audit-2026-11-11/evidence/VOICE-CPU-PLAYBACK-1-integration.patch', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const original = (await readFile(new URL('../../app/index.html', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const section = patch.slice(patch.indexOf('--- a/app/index.html'));
  const sourceLines = original.split('\n'), output = []; let cursor = 0;
  const lines = section.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const match = /^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/.exec(lines[i]);
    if (!match) continue;
    const start = Number(match[1]) - 1;
    output.push(...sourceLines.slice(cursor, start)); cursor = start;
    while (++i < lines.length && !lines[i].startsWith('@@')) {
      const line = lines[i];
      if (line.startsWith(' ') || line.startsWith('-')) { assert.equal(sourceLines[cursor++], line.slice(1)); }
      if (line.startsWith(' ') || line.startsWith('+')) output.push(line.slice(1));
    }
    i--;
  }
  output.push(...sourceLines.slice(cursor)); const candidate = output.join('\n');
  const start = candidate.indexOf(' let CHAT_MESSAGE_SPEECH=null,');
  const end = candidate.indexOf(" document.addEventListener('visibilitychange'", start);
  let canceled = 0, speaks = 0, bridgeCalls = 0; const late = deferred();
  const button = { pressed: 'false', setAttribute(_, value) { this.pressed = value; } };
  const context = vm.createContext({ TOKEN: 'test', LANG: 'ru', SEC: 'chats', CHATS_VOICE: null, CHATS_VOICE_ERROR: '',
    VabesLocalMessagePlayback: { createLocalTransport: () => {}, createLocalPlayback: () => ({ speak() { speaks++; return late.promise; }, cancel() { canceled++; } }) },
    getChatsTtsBridge() { bridgeCalls++; throw Error('call bridge must not be used'); },
    chatsVoiceChatIdentity: () => 'test', syncChatsVoiceUi() {}, toast() {},
  });
  vm.runInContext(candidate.slice(start, end), context);
  context.playChatMessageText('Текст.', button); assert.equal(button.pressed, 'true');
  context.playChatMessageText('Текст.', button); assert.equal(button.pressed, 'false');
  late.resolve({ status: 'canceled' }); await tick();
  assert.equal(speaks, 1); assert.equal(canceled, 1); assert.equal(bridgeCalls, 0);
  // Validate the existing large non-module page script without executing it.
  for (const match of candidate.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc=|\btype=["'](?:module|application\/json)/i.test(match[1])) continue;
    new vm.Script(match[2]);
  }
});

test('real browser + CPU worker: first playback, cancel, offline request allowlist', { skip: process.env.VABES_PILOT_REAL !== '1', timeout: 90000 }, async t => {
  const { chromium } = await import('playwright');
  const engine = createCpuEngine({ python: process.env.VABES_PILOT_PYTHON, model: process.env.VABES_PILOT_MODEL });
  const s = await serve(engine); t.after(s.close);
  const browser = await chromium.launch({ headless: true, ...(process.env.VABES_PILOT_BROWSER_CHANNEL ? { channel: process.env.VABES_PILOT_BROWSER_CHANNEL } : {}) }); t.after(() => browser.close());
  const page = await browser.newPage(); const external = [], pageErrors = [];
  async function waitFor(check) {
    const deadline = Date.now() + 30000;
    while (!await check()) {
      if (Date.now() > deadline) throw Error('Browser condition timed out');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('**/*', route => {
    if (route.request().url().startsWith(s.origin + '/')) return route.continue();
    external.push(route.request().url()); return route.abort();
  });
  await page.addInitScript(() => {
    window.observations = { playing: [], audios: [], started: 0, browserSynthCalls: 0 };
    speechSynthesis.speak = () => { window.observations.browserSynthCalls++; throw Error('forbidden'); };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      window.observations.audios.push(this);
      this.addEventListener('playing', () => window.observations.playing.push(performance.now() - window.observations.started), { once: true });
      return play.call(this);
    };
  });
  await page.goto(s.origin);
  await page.evaluate(() => { window.observations.started = performance.now(); });
  await page.locator('#speak').click();
  await waitFor(() => page.evaluate(() => window.observations.playing.length > 0));
  let before = await page.evaluate(() => window.observations.playing.length);
  const stoppedAt = performance.now(); await page.locator('#stop').click();
  const paused = await page.evaluate(() => window.observations.audios.every(a => a.paused && !a.getAttribute('src')));
  const cancelObservedMs = performance.now() - stoppedAt;
  await page.waitForTimeout(1200);
  assert.equal(paused, true); assert.equal(await page.evaluate(() => window.observations.playing.length), before);
  await page.locator('#text').fill('Сегодня спокойный день.');
  await page.evaluate(() => { window.observations.started = performance.now(); });
  await page.locator('#speak').click();
  await waitFor(() => page.evaluate(n => window.observations.playing.length > n, before));
  await page.locator('#stop').click();
  before = await page.evaluate(() => window.observations.playing.length);
  // Cancel generation before any returned chunk and then verify warm/restarted recovery.
  await page.locator('#text').fill('Проверка отмены длинного сообщения. '.repeat(5));
  await page.locator('#speak').click(); await page.locator('#stop').click();
  await page.waitForTimeout(1200); assert.equal(await page.evaluate(() => window.observations.playing.length), before);
  await page.locator('#text').fill('Сегодня спокойный день.');
  await page.evaluate(() => { window.observations.started = performance.now(); });
  await page.locator('#speak').click(); await waitFor(() => page.evaluate(n => window.observations.playing.length > n, before));
  await page.locator('#stop').click();
  // Missing local engine must show an honest error, without another synthesis path.
  await engine.close(); await page.locator('#speak').click();
  await waitFor(() => page.evaluate(() => document.querySelector('#status').textContent.includes('недоступна')));
  const observed = await page.evaluate(() => ({ firstPlayingMs: window.observations.playing, browserSynthCalls: window.observations.browserSynthCalls }));
  assert.equal(observed.browserSynthCalls, 0); assert.deepEqual(external, []); assert.deepEqual(pageErrors, []);
  const report = { ...observed, cancelObservedMs, pausedAndDetached: paused, noLatePlayback: true, blockedExternalRequests: external.length, pageErrors };
  console.log('BROWSER_EVIDENCE', JSON.stringify(report));
  if (process.env.VABES_PILOT_BROWSER_REPORT) await writeFile(process.env.VABES_PILOT_BROWSER_REPORT, JSON.stringify(report, null, 2));
});
