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
  const js = fs.readFileSync(path.join(here, '..', 'herdr-agents-ui.js'), 'utf8');
  assert.match(js, /fetch\('\/api\/herdr\/pane\?pane=' \+ encodeURIComponent\(pane\), \{ cache: 'no-store', headers: \{ 'x-loops-token': v\.ctx\.token \} \}\)/);
  assert.doesNotMatch(js, /\/api\/control|method: 'POST'/, 'the view itself never writes');
});
