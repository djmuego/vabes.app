// GROK-PIPER-DEFAULT-1120: real Edge + real Piper CPU worker, background playback evidence.
// Usage: node message-background-browser.mjs <preimage.html> <sha256> <out.json>
// Env: VABES_PILOT_PYTHON, VABES_PILOT_MODEL, optional VABES_EDGE.
// Each scenario launches a fresh, muted, headed Edge profile whose startup tab is the fixture (Edge does not
// hide DevTools-created tabs on this PC, so those cannot prove anything). Raw CDP only for trusted clicks and
// reading state; no Playwright focus/visibility emulation, no anti-backgrounding flags. The test window is kept
// topmost via Win32 so only the tested action (tab switch, OS minimize, second window) hides it.
// The fixture runs the page's own message glue from the pinned composed page under a self-only CSP; every
// request reaches only the loopback server, which counts /api/tts and refuses /api/owl (paid settings).
import http from 'node:http';
import { once } from 'node:events';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createCpuEngine } from './engine.mjs';
import { createMessagePlaybackHandler } from './message-playback-api.mjs';
import { messageFixtureSource } from './prepare-message-playback.mjs';
import { prepareMessageBackgroundPage } from './message-background-handoff.mjs';

const [preimage, expected, outFile] = process.argv.slice(2);
setTimeout(() => { console.log('RESULT FAIL global-timeout'); process.exit(2); }, 420000).unref();
if (!preimage || !/^[a-f0-9]{64}$/.test(expected || '') || !outFile) throw Error('usage: <preimage.html> <sha256> <out.json>');
const bytes = await readFile(preimage);
if (createHash('sha256').update(bytes).digest('hex') !== expected) throw Error('preimage SHA256 mismatch');
const before = bytes.toString('utf8'), after = prepareMessageBackgroundPage(before);
const sleep = ms => new Promise(r => setTimeout(r, ms));
// VABES_BG_MODE=desktop (default): real headed window, real tab switch / OS minimize / second window.
// VABES_BG_MODE=emulated: headless Edge (unaffected by the owner's display/occlusion state); the page's
// document.hidden/visibilityState are overridden and visibilitychange/blur dispatched. Real Piper, real Audio.
const emulated = process.env.VABES_BG_MODE === 'emulated';

const sentence = n => `Это предложение номер ${n} для проверки фонового воспроизведения, оно должно звучать несколько секунд подряд.`;
const messages = [{ id: 'a', text: [1, 2, 3].map(sentence).join(' ') }, { id: 'b', text: 'Другое сообщение заменяет предыдущее и звучит сразу.' }];
const html = page => `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'; img-src 'self' data:"><title>bg</title><button id="open-tab" onclick="window.open('/blank','_blank')">other tab</button><div data-chats-hub>${messages.map(m => `<div data-chat-msg-id="${m.id}"><button data-chat-act="listen" data-chat-msg-id="${m.id}">${m.id}</button></div>`).join('')}</div><script type="module">
import * as module from '/voice-cpu-pilot/message-playback.mjs';
globalThis.VabesMessagePlayback=module;
globalThis.browserCalls=0; speechSynthesis.speak=()=>{globalThis.browserCalls++;};
const TOKEN='fixture-token',LANG='ru',SEC='chats',CHATS_VOICE={active:false,stop(){globalThis.liveStops++;}};globalThis.liveStops=0; let CHATS_VOICE_ERROR='';
const CHATS_TTS_BRIDGE={cancel(){globalThis.bridgeCancels++;}};globalThis.bridgeCancels=0;
const chatsVoiceChatIdentity=()=> 'chat-a',syncChatsVoiceUi=()=>{},toast=text=>(globalThis.lastToast=text);
const resolvePlanningProjectKey=key=>key,chatsHubProjectKey=()=> 'project',planningMessagesThreadId=()=> 'thread';
const loadProjectPlanningMessages=()=>${JSON.stringify(messages)};
globalThis.log=[];const mark=(type,extra={})=>log.push({type,vis:document.visibilityState,focus:document.hasFocus(),t:performance.now(),...extra});
document.addEventListener('visibilitychange',()=>mark('visibility'));
globalThis.audioInstances=[];const NativeAudio=globalThis.Audio;
globalThis.Audio=class extends NativeAudio{constructor(...args){super(...args);const i=audioInstances.push(this)-1;for(const e of ['playing','ended','pause'])this.addEventListener(e,()=>mark(e,{i,cur:this.currentTime}));}};
${messageFixtureSource(page)}
globalThis.fixtureReady=true;
</script>`;


const results = { mode: emulated ? 'emulated-hidden-headless' : 'desktop', origin: 'loopback', startedAt: new Date().toISOString(), preimageSha256: expected, scenarios: {}, requests: {}, paid: [], pageErrors: [] };
const engine = createCpuEngine({ python: process.env.VABES_PILOT_PYTHON, model: process.env.VABES_PILOT_MODEL });
const tts = [];
let server;
const handler = createMessagePlaybackHandler({ engine, token: 'fixture-token', getPort: () => server.address().port });
server = http.createServer((req, res) => {
  const path = req.url.split('?')[0]; results.requests[path] = (results.requests[path] || 0) + 1;
  if (path === '/api/tts') tts.push({ at: Date.now() });
  if (path === '/api/owl') { results.paid.push(path); res.writeHead(500); return void res.end(); }
  if (req.method === 'GET' && path === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); return void res.end('<title>other</title>other tab'); }
  if (req.method === 'GET' && path === '/fixture') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return void res.end(html(req.url.endsWith('before') ? before : after));
  }
  void handler(req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
});
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const edge = process.env.VABES_EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const baseFlags = ['--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--disable-sync', '--window-position=40,40', '--window-size=640,480'];
results.flags = baseFlags;

async function launch(variant) {
  const profile = await mkdtemp(join(tmpdir(), 'grok-bg-edge-'));
  const proc = spawn(edge, ['--remote-debugging-port=0', `--user-data-dir=${profile}`, ...baseFlags, ...(emulated ? ['--headless=new'] : []), `${origin}/fixture?v=${variant}`], { stdio: 'ignore' });
  let port;
  for (let i = 0; i < 150 && !port; i++) { await sleep(100); port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').then(t => t.split('\n')[0].trim()).catch(() => null); }
  if (!port) throw Error('Edge DevTools port not available');
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); results.browser = version.Browser;
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0; const waiting = new Map();
  ws.onmessage = ({ data }) => { const m = JSON.parse(data);
    if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(Error(`${w.method}: ${m.error.message}`)) : w.resolve(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') results.pageErrors.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text)); };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++seq; waiting.set(id, { resolve, reject, method }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    setTimeout(() => { if (waiting.delete(id)) reject(Error(`${method}: CDP timeout`)); }, 15000); });
  let info;
  for (let i = 0; i < 100 && !info; i++) { await sleep(100); info = (await send('Target.getTargets')).targetInfos.find(t => t.type === 'page' && t.url.startsWith(`${origin}/fixture`)); }
  if (!info) throw Error('fixture tab missing');
  const { sessionId } = await send('Target.attachToTarget', { targetId: info.targetId, flatten: true });
  await send('Runtime.enable', {}, sessionId);
  const win32 = action => emulated ? 'n/a' : spawnSync('powershell', ['-NoProfile', '-Command', `Add-Type -Name W -Namespace U -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h,int c); [DllImport("user32.dll")] public static extern bool SetWindowPos(System.IntPtr h,System.IntPtr a,int x,int y,int cx,int cy,uint f);'; $h=(Get-Process -Id ${proc.pid}).MainWindowHandle; switch('${action}'){ 'top' {[U.W]::ShowWindow($h,9) | Out-Null; [U.W]::SetWindowPos($h,[System.IntPtr](-1),40,40,640,480,0x40)} 'untop' {[U.W]::SetWindowPos($h,[System.IntPtr](-2),40,40,640,480,0x40)} 'min' {[U.W]::ShowWindow($h,6)} 'restore' {[U.W]::ShowWindow($h,9)} }`], { encoding: 'utf8' }).stdout.trim();
  const evaluate = async (fn, arg) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(arg ?? null)})`, returnByValue: true, awaitPromise: true }, sessionId);
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || 'evaluate failed');
    return r.result.value;
  };
  const clickSelector = async selector => { // trusted input => real user activation, like the owner's click
    const box = await evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, selector);
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 }, sessionId);
  };
  const setHidden = hidden => evaluate(hidden => {
    for (const [key, value] of [['hidden', hidden], ['visibilityState', hidden ? 'hidden' : 'visible']]) Object.defineProperty(document, key, { configurable: true, get: () => value });
    if (hidden) window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); if (!hidden) window.dispatchEvent(new Event('focus'));
  }, hidden);
  const page = { targetId: info.targetId, evaluate, clickSelector, click: id => clickSelector(`[data-chat-msg-id="${id}"] button`),
    front: () => emulated ? setHidden(false) : send('Target.activateTarget', { targetId: info.targetId }), close: () => send('Target.closeTarget', { targetId: info.targetId }) };
  const topmost = win32('top'); await sleep(500);
  if (!await until(page, () => globalThis.fixtureReady === true, 15000)) throw Error('fixture not ready');
  return { page, send, win32, topmost, other: null,
    async otherTab() { // the browser itself opens and selects a new foreground tab
      if (emulated) { await setHidden(true); return null; }
      await clickSelector('#open-tab');
      for (let i = 0; i < 50 && !this.other; i++) { await sleep(100); const t = (await send('Target.getTargets')).targetInfos.find(t => t.type === 'page' && t.url.endsWith('/blank')); if (t) this.other = t; }
      await until(page, () => document.visibilityState === 'hidden', 3000);
      return this.other;
    },
    async closeAll() { try { ws.close(); } catch {} proc.kill(); await sleep(800); await rm(profile, { recursive: true, force: true }).catch(() => {}); } };
}
async function until(page, fn, ms = 45000, arg) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await sleep(100); }
  return false;
}
const state = page => page.evaluate(() => ({ vis: document.visibilityState, n: audioInstances.length,
  cur: audioInstances.at(-1)?.currentTime ?? 0, paused: audioInstances.at(-1)?.paused ?? true,
  pressed: document.querySelector('[data-chat-msg-id="a"] button').getAttribute('aria-pressed'),
  t: performance.now(), log, browserCalls, liveStops, bridgeCancels, toast: globalThis.lastToast || null }));
async function sample(page, ms) {
  const samples = []; const end = Date.now() + ms;
  while (Date.now() < end) { samples.push(await state(page)); await sleep(400); }
  let hiddenAdvance = 0, advance = 0;
  for (let i = 1; i < samples.length; i++) {
    const [p, q] = [samples[i - 1], samples[i]];
    const d = q.n === p.n ? Math.max(0, q.cur - p.cur) : q.cur;
    advance += d; if (p.vis === 'hidden' && q.vis === 'hidden') hiddenAdvance += d;
  }
  return { samples: samples.length, hiddenSamples: samples.filter(s => s.vis === 'hidden').length, hiddenAdvanceSec: +hiddenAdvance.toFixed(2),
    advanceSec: +advance.toFixed(2), wallSec: +((samples.at(-1).t - samples[0].t) / 1000).toFixed(2), chunksAtStart: samples[0].n, chunksAtEnd: samples.at(-1).n };
}
const events = log => ({ playingHidden: log.filter(e => e.type === 'playing' && e.vis === 'hidden').map(e => e.i),
  endedHidden: log.filter(e => e.type === 'ended' && e.vis === 'hidden').map(e => e.i),
  visibility: log.filter(e => e.type === 'visibility').map(e => e.vis) });
const playingA = page => until(page, () => audioInstances[0] && !audioInstances[0].paused && audioInstances[0].currentTime > 0.3);
const doneA = page => until(page, () => document.querySelector('[data-chat-msg-id="a"] button').getAttribute('aria-pressed') === 'false', 60000);

async function scenario(name, variant, fn) {
  const started = Date.now(); let w;
  try { w = await launch(variant); results.scenarios[name] = { topmost: w.topmost, ...(await fn(w, w.page)), ms: Date.now() - started }; }
  catch (error) { results.scenarios[name] = { pass: false, error: String(error?.stack || error), ms: Date.now() - started }; }
  finally { await w?.closeAll(); }
  console.log(name, JSON.stringify(results.scenarios[name]).slice(0, 600));
}

// Control: the unpatched pinned page stops message audio as soon as another tab is selected.
await scenario('control-before-tab', 'before', async (w, page) => {
  await page.click('a'); const playing = await playingA(page);
  await w.otherTab(); await sleep(2500);
  const s = await state(page);
  return { playing, vis: s.vis, chunks: s.n, paused: s.paused, pressed: s.pressed, ...events(s.log),
    pass: playing && s.vis === 'hidden' && s.paused && s.pressed === 'false' && s.n === 1 };
});

await scenario('tab-switch-full-playback', 'after', async (w, page) => {
  await page.click('a'); const playing = await playingA(page);
  await w.otherTab(); const hidden = await sample(page, 4000);
  const done = await doneA(page); const s = await state(page); const ev = events(s.log);
  return { playing, hidden, done, vis: s.vis, chunks: s.n, toast: s.toast, ...ev, browserCalls: s.browserCalls,
    pass: playing && done && hidden.hiddenSamples >= hidden.samples - 1 && hidden.hiddenAdvanceSec >= 2.5 && s.n === 3 && ev.endedHidden.includes(2) && s.vis === 'hidden' };
});

await scenario('switch-away-while-synthesis-pending', 'after', async (w, page) => {
  await page.click('a'); const ttsAtClick = tts.length; await w.otherTab();
  const ttsAtHide = tts.length; const s0 = await state(page);
  const hidden = await sample(page, 3000); const done = await doneA(page); const s = await state(page); const ev = events(s.log);
  const first = s.log.find(e => e.type === 'playing' && e.i === 0);
  // chunks 2..3 are requested, synthesized and started entirely while hidden; chunk 1 too if Piper was slower than the switch
  return { toast: s.toast, chunksWhenHidden: s0.n, firstPlayingVis: first?.vis, ttsAtClick, ttsAtHide, hidden, done, chunks: s.n, ...ev,
    pass: done && s.n === 3 && ev.playingHidden.includes(1) && ev.playingHidden.includes(2) && hidden.hiddenAdvanceSec >= 1.5 };
});

if (!emulated) await scenario('os-minimize', 'after', async (w, page) => {
  await page.click('a'); const playing = await playingA(page);
  const { windowId } = await w.send('Browser.getWindowForTarget', { targetId: page.targetId });
  const call = w.win32('min'); await sleep(600);
  const bounds = (await w.send('Browser.getWindowBounds', { windowId })).bounds;
  const hidden = await sample(page, 4000); const done = await doneA(page); const s = await state(page); const ev = events(s.log);
  w.win32('top');
  return { playing, win32Minimize: call, windowState: bounds.windowState, hidden, done, visAtEnd: s.vis, chunks: s.n, ...ev,
    pass: playing && done && bounds.windowState === 'minimized' && hidden.advanceSec >= 2.5 && s.n === 3 };
});

if (!emulated) await scenario('other-window-focused', 'after', async (w, page) => {
  await page.click('a'); const playing = await playingA(page);
  w.win32('untop'); await w.send('Target.createTarget', { url: `${origin}/blank`, newWindow: true }); await sleep(800);
  const focusLost = !(await page.evaluate(() => document.hasFocus()));
  const during = await sample(page, 3000); const done = await doneA(page); const s = await state(page);
  return { playing, focusLost, during, done, chunks: s.n, ...events(s.log),
    pass: playing && focusLost && during.advanceSec >= 2 && done && s.n === 3 };
});

await scenario('manual-stop', 'after', async (w, page) => {
  await page.click('a'); const playing = await playingA(page);
  await w.otherTab(); await sleep(1000); const hiddenBeforeStop = (await state(page)).vis;
  await page.front(); await until(page, () => document.visibilityState === 'visible', 3000);
  const ttsBefore = tts.length, t0 = Date.now();
  await page.click('a');
  const stopped = await until(page, () => audioInstances.every(a => a.paused), 2000); const stopMs = Date.now() - t0;
  await sleep(3000); const s = await state(page);
  return { playing, hiddenBeforeStop, stopped, stopMs, pressed: s.pressed, chunksAfter: s.n, newTtsAfterStop: tts.length - ttsBefore, liveStops: s.liveStops, bridgeCancels: s.bridgeCancels,
    pass: playing && stopped && s.pressed === 'false' && tts.length - ttsBefore <= 1 && s.n <= 2 && s.liveStops === 0 && s.bridgeCancels === 0 };
});

await scenario('supersede-then-page-close', 'after', async (w, page) => {
  await page.click('a'); await playingA(page);
  await page.click('b');
  const superseded = await until(page, () => audioInstances[0].paused && audioInstances.length === 2 && !audioInstances[1].paused && audioInstances[1].currentTime > 0.2);
  const pressedA = await page.evaluate(() => document.querySelector('[data-chat-msg-id="a"] button').getAttribute('aria-pressed'));
  await page.click('a'); await until(page, () => audioInstances.length === 3 && !audioInstances[2].paused);
  const ttsBefore = tts.length; await page.close(); await sleep(2500);
  return { superseded, pressedA, newTtsAfterClose: tts.length - ttsBefore, pass: superseded && pressedA === 'false' && tts.length - ttsBefore <= 1 };
});

await engine.close(); server.closeAllConnections(); server.close();
results.finishedAt = new Date().toISOString(); results.ttsRequests = tts.length;
const allowed = new Set(['/fixture', '/blank', '/api/tts', '/voice-cpu-pilot/message-playback.mjs', '/voice-cpu-pilot/client.mjs', '/favicon.ico']);
results.unexpectedPaths = Object.keys(results.requests).filter(p => !allowed.has(p));
results.pass = Object.values(results.scenarios).every(s => s.pass) && !results.paid.length && !results.pageErrors.length && !results.unexpectedPaths.length;
await writeFile(outFile, JSON.stringify(results, null, 2) + '\n');
console.log('RESULT', results.pass ? 'PASS' : 'FAIL', Object.entries(results.scenarios).map(([k, v]) => `${k}=${v.pass ? 'PASS' : 'FAIL'}`).join(' '),
  `paid=${results.paid.length} pageErrors=${results.pageErrors.length} unexpectedPaths=${results.unexpectedPaths.join(',') || 0} tts=${tts.length}`);
process.exit(results.pass ? 0 : 1);
