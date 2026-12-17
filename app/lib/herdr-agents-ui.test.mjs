import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(here, '..', 'herdr-agents-ui.js'), 'utf8'), ctx);
const UI = ctx.VabesHerdrAgents;
const characters = [{ id: '09-adam', nameRu: 'Адам', nameEn: 'Adam' }, { id: '03-ada', nameRu: 'Ada', nameEn: 'Ada' }];
const heroFor = (key) => ({ vabes: '09-adam', webmoon: '03-ada' }[key]);
const status = (agents, write = false) => ({
  lanes: [{ n: 1012, key: 'vabes', lane: 'Night · Claude' }, { n: 2001, key: 'webmoon', lane: 'Codex' }],
  herdr: { state: 'connected', write, agents },
});
const three = [
  { pane: 'w1:p1', agent: 'claude', state: 'working', lane: 1012 },
  { pane: 'w1:p2', agent: 'codex', state: 'idle', lane: 2001 },
  { pane: 'w2:p1', agent: 'cursor', state: 'blocked', lane: null },
];

test('three agents: the project character leads, the real agent is the second label, state chips in Russian (HERDR-CHAT-1)', () => {
  const rows = UI.agentRows(status(three), heroFor, characters);
  assert.deepEqual(rows.map((r) => [r.heroName, r.agent, r.lane]), [['Адам', 'Claude Code', 1012], ['Ada', 'Codex', 2001], ['', 'Cursor', null]]);
  const html = UI.listHTML(rows, 'w1:p2', 'ru');
  assert.equal((html.match(/data-herdr-agent=/g) || []).length, 3);
  assert.match(html, /data-hero-id="09-adam".*Адам<\/span><span class="chats-vsc-ws-state chats-vsc-ws-state--working">работает<\/span>.*>Claude Code · №1012 Night · Claude · w1:p1</);
  assert.match(html, /aria-pressed="true"><span class="ppl-session-avatar" data-hero-id="03-ada"/);
  assert.match(html, /herdr-agents-neutral" aria-hidden="true">C<\/span>.*Cursor<\/span><span class="chats-vsc-ws-state chats-vsc-ws-state--blocked">ждёт ответа.*>вне циклов · w2:p1</, 'an agent without a project gets the neutral avatar');
  assert.match(UI.listHTML(rows, '', 'en'), /Adam.*working/);
});

test('zero agents render an empty list; an unknown Herdr state never leaks raw into the chip', () => {
  assert.equal(UI.listHTML(UI.agentRows(status([]), heroFor, characters), '', 'ru'), '');
  assert.equal(UI.agentRows({ lanes: [] }, heroFor, characters).length, 0, 'no herdr block at all');
  const odd = UI.agentRows(status([{ pane: 'p', agent: 'x', state: '<b>' }]), heroFor, characters);
  assert.match(UI.listHTML(odd, '', 'ru'), />не определено</);
});

test('composer: disabled with a Russian reason while herdr.write is off or for an agent outside cycles', () => {
  const [cycle, , free] = UI.agentRows(status(three), heroFor, characters);
  assert.match(UI.composeBlock(status(three, false), cycle, 'ru'), /^Отправка в Herdr выключена/);
  assert.equal(UI.composeBlock(status(three, true), cycle, 'ru'), '');
  assert.match(UI.composeBlock(status(three, true), free, 'ru'), /только агентам циклов/);
  assert.match(UI.composeBlock(status(three, true), undefined, 'ru'), /Выбери агента/);
});

test('transcript: prompt turns are the owner side, output turns the agent side; markup is escaped', () => {
  const html = UI.transcriptHTML(['> fix the <board>', '', 'Reading files…', 'Done.', '', '', '❯ next', 'ok']);
  const rows = [...html.matchAll(/ppl-planning-msg-row--(\w+)"><div class="ppl-planning-msg"><pre class="herdr-agents-text">([^<]*)</g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(rows, [['user', '&gt; fix the &lt;board&gt;'], ['assistant', 'Reading files…\nDone.'], ['user', '❯ next\nok']]);
  assert.equal(UI.transcriptHTML([]), '');
});

test('page wiring: Agents tab in both hub copies, a token-gated pane read, sends only through herdr-prompt', () => {
  const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
  const hub = fs.readFileSync(path.join(here, 'chats-hub.mjs'), 'utf8');
  for (const src of [html, hub]) {
    assert.match(src, /\['agents', 'Агенты', 'Agents'\]\]\.map/);
    assert.match(src, /data-chats-workspace-view="agents" \$\{workspaceTab !== 'agents' \? 'hidden' : ''\}>\n {6}<section data-chats-agents><\/section>/);
  }
  assert.match(html, /<script defer src="\/chat-workspace\/agents\.js"><\/script>/);
  assert.match(html, /\['project','browser','files','terminal','agents'\]\.includes\(selected\)/);
  assert.match(html, /syncChatsSidebarSensors\(\); syncChatsAgents\(\);/, 'every status tick refreshes the agent states');
  assert.match(html, /send:\(lane,text\)=>api\(\{action:'herdr-prompt',lane,text\}\)/);
  assert.match(html, /openTerminal:\(pane\)=>.*chats\.herdr\.terminal\.pane/);
  assert.match(html, /syncTerminal\(surface,\{pane:herdrPane/);
  const js = fs.readFileSync(path.join(here, '..', 'herdr-agents-ui.js'), 'utf8');
  assert.match(js, /fetch\('\/api\/herdr\/pane\?pane=' \+ encodeURIComponent\(pane\), \{ cache: 'no-store', headers: \{ 'x-loops-token': v\.ctx\.token \} \}\)/);
  assert.match(js, /openTerminal\?\.\(state\.pane\)/);
  assert.match(js, /syncTerminal/);
  assert.doesNotMatch(js, /\/api\/control|method: 'POST'/, 'the view itself never writes');
});

// Fake DOM just big enough for sync/poll/submit (HERDR-CHAT-1 pre-review: stale feed, refused sends, pane switch).
function fakePage({ paneText, send }) {
  const el = (extra = {}) => ({ innerHTML: '', textContent: '', value: '', hidden: false, disabled: false, dataset: {}, scrollHeight: 0, scrollTop: 0, clientHeight: 0, listeners: {},
    addEventListener(t, f) { this.listeners[t] = f; }, setAttribute() {}, querySelectorAll: () => [], classList: { toggle() {} }, ...extra });
  const textarea = el(), button = el(), form = el({ querySelector: (s) => (s === 'button' ? button : textarea) });
  const parts = { '.herdr-agents': el(), '[data-herdr-list]': el(), textarea, '[data-herdr-compose]': form, '[data-herdr-feed]': el(), '[data-herdr-note]': el(), '[data-herdr-compose] button': button, '[data-herdr-reason]': el() };
  const host = el({ isConnected: true, offsetParent: {}, closest: () => null, querySelector: (s) => parts[s] });
  let interval = null;
  const page = vm.createContext({ document: { activeElement: null, hidden: false, getElementById: () => ({}), createElement: () => ({}), head: { append() {} } },
    setInterval: (f) => { interval = f; return 1; }, clearInterval() {}, fetch: async (url) => ({ json: async () => ({ ok: true, lines: paneText(decodeURIComponent(url.split('pane=')[1])) }) }) });
  vm.runInContext(fs.readFileSync(path.join(here, '..', 'herdr-agents-ui.js'), 'utf8'), page);
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const base = { token: 't', language: 'ru', heroFor: () => null, hydrate() {}, openTerminal() {} };
  return { parts, textarea, form, host, settle, tick: async () => { interval(); await settle(); },
    sync: (ctx) => page.VabesHerdrAgents.sync(host, { ...base, ...ctx, status: ctx.status || ctx, send: (lane, text) => send(lane, text) }) };
}
const live = (agents, state = 'connected') => ({ lanes: [{ n: 1, key: 'vabes', lane: 'L1' }, { n: 2, key: 'vabes', lane: 'L2' }], herdr: { state, write: true, agents } });
const A = { pane: 'p1', agent: 'claude', state: 'blocked', lane: 1 }, B = { pane: 'p2', agent: 'codex', state: 'idle', lane: 2 };

test('a short Herdr outage does not leave the thread blank when the agent output did not change', async () => {
  const p = fakePage({ paneText: () => ['> question from the agent?', 'waiting for you'], send: async () => '' });
  p.sync(live([A, B])); await p.settle();
  assert.match(p.parts['[data-herdr-feed]'].innerHTML, /waiting for you/, 'first mount shows the feed at once');
  p.sync(live([], 'unavailable')); assert.equal(p.parts['[data-herdr-note]'].textContent, 'Нет связи с Herdr — агенты не видны.');
  p.sync(live([A, B])); await p.tick();
  assert.match(p.parts['[data-herdr-feed]'].innerHTML, /waiting for you/);
});

test('a refused send keeps the text; switching agents during a send never clears the other draft', async () => {
  let release, sent = [];
  const p = fakePage({ paneText: () => ['ok'], send: (lane, text) => { sent.push([lane, text]); return new Promise((r) => { release = r; }); } });
  p.sync(live([A, B])); await p.settle();
  p.textarea.value = 'apply the migration'; p.textarea.listeners.input({ target: p.textarea });
  const busy = p.form.listeners.submit({ preventDefault() {}, target: p.form }); release('Агент занят — дождись, пока он закончит'); await busy;
  assert.equal(p.textarea.value, 'apply the migration', 'HERDR-2 refusal comes back as HTTP 200 text');
  const delivered = p.form.listeners.submit({ preventDefault() {}, target: p.form });
  p.host.listeners.click({ target: { closest: (s) => (s === '[data-herdr-agent]' ? { dataset: { herdrAgent: 'p2' } } : null) } });
  p.textarea.value = 'draft for codex'; p.textarea.listeners.input({ target: p.textarea });
  release('Доставлено, агент работает'); await delivered;
  assert.equal(p.textarea.value, 'draft for codex');
  assert.deepEqual(sent, [[1, 'apply the migration'], [1, 'apply the migration']]);
  assert.equal(UI.sentOk('Отправлено, но агент не начал работу — проверь вкладку'), true);
  assert.equal(UI.sentOk('ошибка: internal'), false);
});

test('open terminal passes the selected pane id to the page hook', async () => {
  let opened = null;
  const p = fakePage({ paneText: () => ['line'], send: async () => 'Доставлено' });
  p.sync({ status: live([A, B]), openTerminal: (pane) => { opened = pane; } });
  await p.settle();
  p.host.listeners.click({ target: { closest: (s) => (s === '[data-herdr-terminal]' ? {} : null) } });
  assert.equal(opened, 'p1');
});

test('syncTerminal is exported for the Herdr pane workspace', () => {
  assert.equal(typeof UI.syncTerminal, 'function');
});

test('every Herdr-provided string is escaped in the agent list', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const rows = UI.agentRows({ lanes: [{ n: 1, key: 'vabes', lane: evil }], herdr: { agents: [{ pane: evil, agent: evil, state: 'idle', lane: 1 }, { pane: 'p"x', agent: 'a', state: 'done', lane: null }] } }, () => null, []);
  const html = UI.listHTML(rows, '', 'ru');
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /data-herdr-agent="p&quot;x"/);
});
