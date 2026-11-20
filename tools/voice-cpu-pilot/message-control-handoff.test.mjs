import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { prepareMessagePage, messageFixtureSource } from './prepare-message-playback.mjs';
import { prepareMessageControlPage, extractFunction, controlStyle } from './message-control-handoff.mjs';

const sourceRoot = process.env.VABES_MESSAGE_SOURCE || new URL('../../', import.meta.url);
const sourcePath = typeof sourceRoot === 'string' ? `${sourceRoot}/app/index.html` : new URL('app/index.html', sourceRoot);
const source = await readFile(sourcePath, 'utf8');
const candidate = prepareMessageControlPage(source);
const lf = text => text.replaceAll('\r\n', '\n');
const sha = text => createHash('sha256').update(text).digest('hex');
const part = (name, next) => extractFunction(candidate, name, next);
const secStart = candidate.indexOf('function setSec(v){');
const setSec = candidate.slice(secStart, candidate.indexOf('\nconst fmtTok=', secStart));
const openProject = part('openProjectWorkspace', 'projectListDescription');
const header = part('renderChatsVscChatHead', 'renderChatsVscThreadDockRowHTML');
const glue = messageFixtureSource(candidate);
const identity = part('chatsVoiceChatIdentity', 'syncChatsVoiceTurn');
const openMeta = part('openChatsWithMetaArchitect', 'loadPlanningThreadsMeta');
const report = { sourceSha256: sha(source), candidateSha256: sha(candidate), cases: [], browser: [] };

test('composed patch is exact/idempotent and preserves the project menu and shared call source', () => {
  assert.equal(prepareMessageControlPage(candidate), candidate);
  assert.equal(prepareMessageControlPage(prepareMessagePage(source)), candidate);
  for (const [name, next] of [['openProjectWorkspace', 'projectListDescription'], ['openChatsProjectAppearanceMenu', 'openChatsProjectAppearanceDialog'], ['getChatsTtsBridge', 'chatsVoiceChatIdentity']]) {
    assert.equal(extractFunction(candidate, name, next), extractFunction(source, name, next));
  }
  const menuStart = source.indexOf("document.addEventListener('contextmenu',event=>{");
  const menuEnd = source.indexOf(" const treeToggle=", menuStart);
  assert.ok(menuStart > 0 && menuEnd > menuStart);
  assert.ok(candidate.includes(source.slice(menuStart, menuEnd)));
  assert.throws(() => prepareMessageControlPage(candidate.replace('select.disabled=typeof', 'select.disabled=!!typeof')), /Partial/);
  assert.throws(() => prepareMessageControlPage(candidate + '\n' + candidate), /duplicate/i);
  let scripts = 0;
  for (const [, attrs, code] of candidate.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\b(?:src|type)\s*=/.test(attrs)) continue;
    new vm.Script(code); scripts++;
  }
  assert.equal(scripts, 6); report.cases.push({ name: 'source, menu/call preservation, idempotence, six script parses', pass: true });
});

function navigationContext(page = candidate) {
  const storage = new Map(), events = [], toasts = [];
  const no = () => {};
  const threads = new Map([['alpha', 'agent-1'], ['beta', 'project-architect']]);
  const projects = [{ key: 'alpha' }, { key: 'beta' }];
  storage.set('vabes.chats.active.v1.alpha.agent-1', JSON.stringify({ chatId: 'named-17', createdAt: 10 }));
  let pauses = 0;
  const c = vm.createContext({ SEC: 'chats', CHATS_NAV_FOCUS: 'project', CHATS_FOCUS_KEY: 'alpha', LANG: 'ru',
    PROJECT_FOCUS_KEY: '', PROJECT_SUB: 'plan', PROJECT_PLAN: null, D: null, CHATS_VOICE: null, ROUTE_HASH_SUPPRESS: 0,
    PAGE_SECS: ['chats', 'project'], CHATS_VOICE_ERROR: '', TOKEN: 'fixture',
    document: { body: { classList: { toggle: no, remove: no } }, querySelectorAll: () => [], addEventListener: no },
    window: { scrollTo: no, addEventListener: no }, localStorage: { getItem: key => storage.get(key) }, history: { replaceState: no }, queueMicrotask,
    $: () => null, toast: message => toasts.push(message), normalizeNavSec: v => v, normalizeProjectSubId: v => v, routeHashForSec: v => v,
    setMenuOpen: no, clearProjectDrilldownState: no, syncPrimaryNavActive: no, syncSideRecordsGroup: no, renderHome: no,
    closePlanningChatMenu: no, loadProjectPlan: no, renderProjectPage: () => events.push('project'),
    lsSet: (key, value) => storage.set(key, value), projectPowerList: () => projects,
    planningHistoryScope: (key, thread) => `${key}.${thread}`, planningMessagesThreadId: key => threads.get(key),
    getPlanningActiveThread: key => threads.get(key), setPlanningActiveThread: (key, thread) => threads.set(key, thread),
    loadPlanningThreadsMeta: () => [{ id: 'agent-1' }], ensureMetaArchitectChannel: no, ensureMetaArchitectWelcome: no,
    chatsHubProjectKey: () => c.CHATS_FOCUS_KEY, chatsWorkspaceProjectKey: () => c.CHATS_FOCUS_KEY,
    setChatsHubProjectKey: key => { c.CHATS_FOCUS_KEY = key; }, setChatsNavFocus: focus => { c.CHATS_NAV_FOCUS = focus; },
    renderChatsPage: () => events.push(`chat:${c.CHATS_FOCUS_KEY}:${threads.get(c.CHATS_FOCUS_KEY)}`), syncChatsVoiceUi: no,
  });
  const start = page.indexOf('function setSec(v){');
  vm.runInContext(identity + '\n' + openMeta + '\n' + messageFixtureSource(page) + '\n' + openProject + '\n' + page.slice(start, page.indexOf('\nconst fmtTok=', start)), c);
  c.fakeAudio = { cancel() { pauses++; } };
  vm.runInContext('CHAT_MESSAGE_AUDIO=fakeAudio;', c);
  return { c, storage, projects, threads, events, toasts, get pauses() { return pauses; } };
}

test('real navigation functions stop playback and return to exact project/thread/named-chat without history writes', () => {
  const f = navigationContext(); const before = [...f.storage];
  vm.runInContext("openProjectWorkspace('beta','planning');setSec('chats');", f.c);
  assert.equal(f.c.SEC, 'chats'); assert.equal(f.c.CHATS_FOCUS_KEY, 'alpha'); assert.equal(f.c.CHATS_NAV_FOCUS, 'project');
  assert.equal(f.threads.get('alpha'), 'agent-1'); assert.ok(f.pauses >= 1);
  assert.deepEqual([...f.storage].filter(([key]) => key.startsWith('vabes.chats.active')), before);
  assert.equal(f.events.at(-1), 'chat:alpha:agent-1'); assert.deepEqual(f.toasts, []);
  report.cases.push({ name: 'real setSec/openProjectWorkspace same named chat return and cancellation', pass: true });
});

test('deleted project, archived thread and changed named chat cannot restore a stale conversation', () => {
  for (const kind of ['project', 'thread', 'identity']) {
    const f = navigationContext(); vm.runInContext("openProjectWorkspace('beta','planning')", f.c);
    if (kind === 'project') f.projects.splice(0, 1);
    if (kind === 'thread') f.c.loadPlanningThreadsMeta = () => [{ id: 'agent-1', archived: true }];
    if (kind === 'identity') f.storage.set('vabes.chats.active.v1.alpha.agent-1', JSON.stringify({ chatId: 'new-chat', createdAt: 11 }));
    const snapshot = [...f.storage].filter(([key]) => key.startsWith('vabes.chats.active'));
    vm.runInContext("setSec('chats')", f.c);
    assert.equal(f.c.CHATS_NAV_FOCUS, 'orchestrator'); assert.match(f.toasts.at(-1), /Предыдущий диалог изменился/);
    assert.deepEqual([...f.storage].filter(([key]) => key.startsWith('vabes.chats.active')), snapshot);
  }
  report.cases.push({ name: 'removed/archived/changed identities refuse stale restore', pass: true });
});

test('baseline reset and removal of navigation cancellation are detected', () => {
  const reset = candidate.replace("if(!restoreChatMessageReturn())openChatsWithMetaArchitect();", 'openChatsWithMetaArchitect();');
  const f = navigationContext(reset); vm.runInContext("openProjectWorkspace('beta','planning');setSec('chats');", f.c);
  assert.notEqual(f.threads.get('alpha'), 'agent-1');
  const noCancel = candidate.replace('rememberChatMessageReturn();stopChatMessageSpeech();', 'rememberChatMessageReturn();');
  const g = navigationContext(noCancel); vm.runInContext("openProjectWorkspace('beta','planning')", g.c);
  assert.equal(g.pauses, 0); report.cases.push({ name: 'baseline reset and missing cancellation negative controls', pass: true });
});

test('records the existing hash-navigation bypass for the shared navigation owner', () => {
  const f = navigationContext(); let listener;
  f.c.window.addEventListener = (name, callback) => { if (name === 'hashchange') listener = callback; };
  f.c.location = { hash: '#project:beta' };
  const route = extractFunction(source, 'parseRouteHash', 'openProjectWorkspace');
  const line = source.split('\n').find(text => text.startsWith("window.addEventListener('hashchange',()=>{if(ROUTE_HASH_SUPPRESS"));
  assert.ok(line);
  vm.runInContext(route + '\n' + line, f.c);
  listener(); assert.equal(f.c.SEC, 'project'); assert.equal(f.pauses, 0);
  f.c.location.hash = '#chats'; listener();
  assert.equal(f.c.SEC, 'chats'); assert.deepEqual(f.events, ['project']);
  report.hashNavigationBlocker = 'Existing hashchange handler parses SEC before comparing h to SEC; direct hash project navigation bypasses setSec/cancellation, and hash return to Chats does not render it. Unchanged by this handoff; shared navigation owner must reconcile.';
});

test('visible control and navigation in Edge at desktop/tablet widths with mock-only audio/providers', { skip: !process.env.VABES_MESSAGE_BROWSER }, async t => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ channel: 'msedge', headless: true }); t.after(() => browser.close());
  const origin = 'http://127.0.0.1:43719';
  const modules = new Map();
  for (const [url, file] of [['message-playback.mjs', './message-playback.mjs'], ['client.mjs', './client.mjs'], ['chats-voice-integration.mjs', '../../app/lib/chats-voice-integration.mjs'], ['chats-tts-client.mjs', '../../app/lib/chats-tts-client.mjs']]) modules.set('/' + url, await readFile(new URL(file, import.meta.url), 'utf8'));
  const brand = await readFile(new URL('../../brand/tokens.css', import.meta.url), 'utf8');
  for (const width of [1440, 768]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } }); const unexpected = [], errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === origin && modules.has(url.pathname)) return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: modules.get(url.pathname) });
      if (url.origin !== origin || url.pathname !== '/fixture') { unexpected.push(url.href); return route.abort(); }
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><style>${brand}
:root{--line:var(--vabes-border);--fg:var(--vabes-text);--mut:var(--vabes-secondary);--card:var(--vabes-surface);--brand:var(--vabes-champagne)}
body{background:var(--vabes-background);color:var(--fg);font:14px 'Segoe UI',sans-serif;margin:0}nav{display:flex;gap:12px;padding:16px;border-bottom:1px solid var(--line)}button{background:var(--card);color:var(--fg);border:1px solid var(--line);padding:8px;border-radius:6px}main{max-width:900px;margin:24px auto;border:1px solid var(--line)}[data-chats-chat-head]{display:flex;align-items:center;gap:10px;padding:12px}.chats-vsc-chat-head-copy{display:flex;flex:1;flex-direction:column}.chats-vsc-chat-head-actions{display:flex;gap:6px}.chats-vsc-chat-head-name{font-size:12px;color:var(--mut)}.fixture-message{padding:20px}h1{font-size:16px;margin:16px}#fixtureStatus{padding:12px;color:var(--mut)}${controlStyle}</style>
<nav id="fixtureProjectMenu"><button id="goProject">Проект Бета</button><button id="goChat">Вернуться в чат</button></nav><main><h1>Проверка озвучки · макет интеграции</h1><div id="chatsHubHost"></div><div id="fixtureStatus" role="status"></div></main>
<script type="module">
import * as playback from '/message-playback.mjs';import {createChatsVoiceIntegration} from '/chats-voice-integration.mjs';
globalThis.VabesMessagePlayback=playback;globalThis.VabesChatsHub={createChatsVoiceIntegration};
globalThis.requests=[];globalThis.audios=[];globalThis.unavailable=false;globalThis.browserCalls=0;
speechSynthesis.speak=()=>{browserCalls++;};
globalThis.fetch=async(path,init)=>{const body=JSON.parse(init.body);requests.push({path,body});if(path==='/api/tts')return new Response(unavailable?'':new Uint8Array(100),{status:unavailable?503:200,headers:{'content-type':'audio/wav'}});if(path==='/api/owl'&&body.op==='status')return Response.json({ok:true,owl:{voice:{provider:'auto'},eleven:{configured:true}}});if(path==='/api/owl'&&body.op==='tts')return new Response('fixture-mp3',{headers:{'content-type':'audio/mpeg'}});throw Error('unexpected route');};
globalThis.Audio=class{constructor(){audios.push(this);this.paused=false;}play(){this.onplaying?.();return Promise.resolve();}pause(){this.paused=true;}removeAttribute(){}load(){}};
let SEC='chats',LANG='ru',CHATS_NAV_FOCUS='project',CHATS_FOCUS_KEY='alpha',PROJECT_FOCUS_KEY='',PROJECT_SUB='plan',PROJECT_PLAN=null,D=null,CHATS_VOICE=null,CHATS_VOICE_ERROR='',ROUTE_HASH_SUPPRESS=0;
const TOKEN='fixture-token',PAGE_SECS=['chats','project'],ORCHESTRATOR_THREAD_ID='architect',threads=new Map([['alpha','agent-1'],['beta','project-architect']]);
const no=()=>{},esc=value=>String(value),tr=(language,ru)=>ru,planningThreadListLabel=t=>t?.nickname,orchestratorDisplayName=()=>'',metaArchitectDisplayName=()=>'';
const lsSet=(key,value)=>localStorage.setItem(key,value),projectPowerList=()=>[{key:'alpha'},{key:'beta'}],getPlanningActiveThread=key=>threads.get(key),setPlanningActiveThread=(key,value)=>threads.set(key,value);
const planningHistoryScope=(key,thread)=>key+'.'+thread,planningMessagesThreadId=key=>threads.get(key),chatsHubProjectKey=()=>CHATS_FOCUS_KEY,chatsWorkspaceProjectKey=()=>CHATS_FOCUS_KEY;
const setChatsHubProjectKey=key=>{CHATS_FOCUS_KEY=key},setChatsNavFocus=focus=>{CHATS_NAV_FOCUS=focus},loadPlanningThreadsMeta=()=>[{id:'agent-1'}];
const ensureMetaArchitectChannel=no,ensureMetaArchitectWelcome=no,syncChatsVoiceUi=no,normalizeNavSec=v=>v,normalizeProjectSubId=v=>v,routeHashForSec=v=>v;
const setMenuOpen=no,clearProjectDrilldownState=no,syncPrimaryNavActive=no,syncSideRecordsGroup=no,renderHome=no,closePlanningChatMenu=no,loadProjectPlan=no,$=id=>document.getElementById(id),toast=text=>{document.getElementById('fixtureStatus').textContent=text;};
const resolvePlanningProjectKey=key=>key,loadProjectPlanningMessages=()=>[{id:'a',text:'Первое сообщение.'},{id:'b',text:'Второе сообщение.'}];
localStorage.setItem('vabes.chats.active.v1.alpha.agent-1',JSON.stringify({chatId:'named-17',createdAt:10}));
${header}\n${identity}\n${openMeta}\n${glue}\n${openProject}\n${setSec}
function renderChatsPage(){document.getElementById('chatsHubHost').innerHTML='<div data-chats-hub>'+renderChatsVscChatHead(esc,'ru',CHATS_FOCUS_KEY,'Альфа',[{id:'agent-1',nickname:'Архитектор проекта'}],getPlanningActiveThread(CHATS_FOCUS_KEY),'Диалог №17')+'<div class="fixture-message" data-chat-msg-id="a">Первое сообщение. <button data-chat-act="listen" data-chat-msg-id="a">Озвучить первое</button></div><div class="fixture-message" data-chat-msg-id="b">Второе сообщение. <button data-chat-act="listen" data-chat-msg-id="b">Озвучить второе</button></div></div>';syncChatMessageProviderControl();}
function renderProjectPage(){document.getElementById('chatsHubHost').innerHTML='<p class="fixture-message">Проект Бета · материалы проекта</p>';}
document.getElementById('goProject').onclick=()=>openProjectWorkspace('beta','planning');document.getElementById('goChat').onclick=()=>setSec('chats');
globalThis.syncControl=syncChatMessageProviderControl;
globalThis.fixtureState=()=>({section:SEC,project:CHATS_FOCUS_KEY,thread:getPlanningActiveThread(CHATS_FOCUS_KEY),identity:chatsVoiceChatIdentity(CHATS_FOCUS_KEY,getPlanningActiveThread(CHATS_FOCUS_KEY)),provider:CHAT_MESSAGE_AUDIO?.provider||'local'});
renderChatsPage();globalThis.fixtureReady=true;
</script>` });
    });
    await page.goto(origin + '/fixture');
    await page.waitForFunction(() => globalThis.fixtureReady);
    const select = page.locator('[data-message-provider]');
    assert.equal(await select.inputValue(), 'local');
    assert.deepEqual(await select.locator('option').allTextContents(), ['Локально (CPU)', 'ElevenLabs (платно)', 'Выключено']);
    const before = await page.evaluate(() => fixtureState());
    await page.getByRole('button', { name: 'Озвучить первое', exact: true }).click();
    await page.waitForFunction(() => audios.length === 1);
    await page.getByRole('button', { name: 'Озвучить второе', exact: true }).click();
    await page.waitForFunction(() => audios.length === 2);
    assert.equal(await page.evaluate(() => audios[0].paused), true);
    const menu = await page.locator('#fixtureProjectMenu').innerHTML();
    await page.locator('#goProject').click(); assert.equal(await page.evaluate(() => audios[1].paused), true);
    await page.locator('#goChat').click();
    assert.deepEqual(await page.evaluate(() => fixtureState()), before); assert.equal(await select.inputValue(), 'local');
    assert.equal(await page.locator('#fixtureProjectMenu').innerHTML(), menu);
    assert.deepEqual(await page.evaluate(() => requests.map(r=>r.path)), ['/api/tts','/api/tts']);
    await page.evaluate(() => { unavailable=true; });
    await page.getByRole('button', { name: 'Озвучить первое', exact: true }).click();
    await page.waitForFunction(() => document.getElementById('fixtureStatus').textContent.includes('Локальная озвучка недоступна'));
    assert.equal(await select.inputValue(), 'local');
    await select.focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Tab');
    assert.equal(await select.inputValue(), 'elevenlabs');
    assert.equal(await page.evaluate(() => requests.length), 3);
    await page.getByRole('button', { name: 'Озвучить первое', exact: true }).click();
    await page.waitForFunction(() => audios.length === 3);
    assert.deepEqual(await page.evaluate(() => requests.slice(3).map(r=>r.body.op)), ['status','tts']);
    await select.selectOption('off'); assert.equal(await page.evaluate(() => audios[2].paused), true);
    const count = await page.evaluate(() => requests.length);
    await page.getByRole('button', { name: 'Озвучить второе', exact: true }).click();
    assert.equal(await page.evaluate(() => requests.length), count);
    await select.selectOption('elevenlabs'); await page.locator('#goProject').click(); await page.locator('#goChat').click();
    assert.equal(await select.inputValue(), 'elevenlabs'); assert.equal(await page.evaluate(() => requests.length), count);
    await select.selectOption('local');
    const box = await select.boundingBox(), root = await page.locator('main').boundingBox();
    assert.ok(box.x >= root.x && box.x + box.width <= root.x + root.width); assert.ok(box.height >= 32);
    assert.equal(await page.locator('[data-message-provider-control]').count(), 1);
    assert.equal(await page.evaluate(() => browserCalls), 0); assert.deepEqual(unexpected, []); assert.deepEqual(errors, []);
    const output = new URL(`../../.tmp/voice-message-control-1120/`, import.meta.url); await mkdir(output, { recursive: true });
    await page.screenshot({ path: new URL(`control-${width}.png`, output).pathname.replace(/^\/(\w:)/, '$1'), fullPage: true });
    report.browser.push({ width, passed: true, mockRequests: count, externalRequests: unexpected.length, browserSpeechCalls: 0, audio: 'mock only', sameChat: before, selectBox: box });
    await page.evaluate(() => { globalThis.VabesMessagePlayback=null;syncControl(); });
    assert.equal(await select.isDisabled(), true); assert.equal(await page.locator('[data-message-provider-unavailable]').isVisible(), true);
    assert.equal(await page.evaluate(() => requests.length), count);
    await page.reload(); await page.waitForFunction(() => globalThis.fixtureReady);
    assert.equal(await select.inputValue(), 'local'); assert.equal(await page.evaluate(() => requests.length), 0);
    await page.close();
  }
});

test.after(async () => {
  if (process.env.VABES_MESSAGE_CONTROL_REPORT) await writeFile(process.env.VABES_MESSAGE_CONTROL_REPORT, JSON.stringify(report, null, 2) + '\n');
});
