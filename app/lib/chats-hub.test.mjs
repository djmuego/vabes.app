import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CHATS_PROJECT_COLORS,
  CHATS_CLI_AGENTS,
  chatsContextWindowPercent,
  renderChatsAgentTerminalDockHTML,
  renderChatsCliSphereHTML,
  renderChatsContextMeterHTML,
  renderChatsContextRingHTML,
  renderChatsHubPage,
  renderChatsClaudeExternalOpenMenu,
  renderChatsClaudeExternalOpenBanner,
  renderChatsProjectPickerHTML,
  loadChatsProjectAppearance,
  saveChatsProjectAppearance,
} from './chats-hub.mjs';

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

test('chatsContextWindowPercent grows with message volume', () => {
  const empty = chatsContextWindowPercent([]);
  const full = chatsContextWindowPercent(Array.from({ length: 200 }, () => ({ text: 'x'.repeat(600) })));
  assert.ok(full > empty);
  assert.equal(chatsContextWindowPercent([], 200, 120_000), 0);
});

test('renderChatsProjectPickerHTML marks selection', () => {
  const html = renderChatsProjectPickerHTML(esc, 'ru', [{ key: 'a', name: 'Alpha' }, { key: 'b', name: 'Beta' }], 'b');
  assert.match(html, /data-chats-project-select/);
  assert.match(html, /value="b" selected/);
});

test('renderChatsProjectPickerHTML shows overlay display name from registry', () => {
  const html = renderChatsProjectPickerHTML(esc, 'ru', [
    { key: 'pulsatoria', name: 'Катюша Help (edited)' },
    { key: 'vabes', name: 'Vabes' },
  ], 'pulsatoria');
  assert.match(html, />Катюша Help \(edited\)</);
  assert.match(html, /value="pulsatoria" selected/);
});

test('CLI sphere highlights active channel', () => {
  const html = renderChatsCliSphereHTML(esc, 'ru', 'codex');
  assert.match(html, /data-chats-cli-channel="codex"/);
  assert.match(html, /chats-hub-sphere-pill--on/);
  assert.equal(CHATS_CLI_AGENTS.length, 3);
});

test('Claude external-open chrome reflects route and outside state', () => {
  const ready = renderChatsClaudeExternalOpenMenu(esc, 'ru', 'claude', false);
  assert.match(ready, /data-chats-external-open-terminal/);
  assert.match(ready, /remote-control/);
  const wrong = renderChatsClaudeExternalOpenMenu(esc, 'en', 'cursor');
  assert.match(wrong, /data-chats-external-state="wrong-route"/);
  assert.match(wrong, /Claude route only/);
  const outside = renderChatsClaudeExternalOpenMenu(esc, 'ru', 'claude', true);
  assert.match(outside, /data-chats-external-open-terminal disabled/);
  const banner = renderChatsClaudeExternalOpenBanner(esc, 'ru', true);
  assert.match(banner, /data-chats-external-reclaim/);
});

test('terminal dock exposes per-agent slots for backend', () => {
  const html = renderChatsAgentTerminalDockHTML(esc, 'ru', 'claude');
  assert.match(html, /data-chats-terminal-slot="cursor"/);
  assert.match(html, /data-chats-terminal-slot="claude"/);
  assert.match(html, /data-chats-terminal-stub/);
});

test('renderChatsHubPage includes in-call lobby shell', () => {
  const html = renderChatsHubPage({
    esc: (s) => String(s),
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    messages: [],
    planningPanelHtml: '<div data-planning-chat></div>',
    planningComposeHtml: '<form data-planning-form></form>',
  });
  assert.match(html, /data-chats-call-lobby/);
});

test('renderChatsHubPage applies channel skin data', () => {
  const html = renderChatsHubPage({
    esc,
    language: 'ru',
    projects: [{ key: 'demo', name: 'Demo' }],
    projectKey: 'demo',
    messages: [],
    planningPanelHtml: '<section class="ppl-planning"></section>',
    activeChannel: 'claude',
  });
  assert.match(html, /data-chats-cli-channel="claude"/);
  assert.match(html, /data-chats-context-ring/);
  assert.match(html, /--vsc-accent:#d97757/);
});

test('renderChatsContextRingHTML exposes fill percent', () => {
  const html = renderChatsContextRingHTML(esc, 'en', 33, 'codex');
  assert.match(html, /--ctx-pct:33/);
  assert.match(html, /data-chats-channel-ring="codex"/);
});

test('renderChatsHubPage keeps a compact chat and project navigation', () => {
  const panel = '<section class="ppl-planning" data-planning-panel>panel</section>';
  const html = renderChatsHubPage({
    esc,
    language: 'ru',
    projects: [{ key: 'demo', name: 'Demo' }],
    projectKey: 'demo',
    messages: [{ text: 'hi', role: 'user' }],
    planningPanelHtml: panel,
    activeChannel: 'cursor',
    activeTerminalChannel: 'cursor',
    planningChatThreads: [{ id: 'architect', nickname: 'Мета-архитектор', heroId: '01-vabes' }],
    planningActiveThreadId: 'architect',
  });
  assert.match(html, /data-chats-vsc/);
  assert.match(html, /data-chats-orchestrator/);
  assert.match(html, /Vabes/);
  assert.match(html, /Метаархитектор/);
  assert.match(html, /chats-vsc-statusbar/);
  assert.doesNotMatch(html, /chats-vsc-activity/);
  assert.match(html, /data-chats-bottom-dock/);
  assert.doesNotMatch(html, /data-chats-cli-strip/);
  assert.match(html, /data-chats-project-toggle/);
  assert.match(html, /data-planning-panel/);
  assert.match(html, /data-chats-cli-channel/);
});

test('renderChatsContextMeterHTML exposes aria meter', () => {
  const html = renderChatsContextMeterHTML(esc, 'ru', 42);
  assert.match(html, /role="meter"/);
  assert.match(html, /aria-valuenow="42"/);
});

test('Vabes entry has no decorative pin and still opens the architect chat', () => {
  const html = renderChatsHubPage({
    esc,
    language: 'ru',
    projectKey: 'vabes',
    projectName: 'Vabes',
    projects: [{ key: 'vabes', name: 'Vabes' }],
    planningActiveThreadId: 'architect',
    planningPanelHtml: '<section data-planning-panel></section>',
  });
  const entry = html.match(/<section class="chats-vsc-orchestrator"[\s\S]*?<\/section>/)?.[0];
  assert.ok(entry);
  assert.match(entry, /<p class="chats-vsc-sidebar-cap" id="chats-vsc-orchestrator-heading">Мультиоркестратор<\/p>/);
  assert.ok(entry.indexOf('Мультиоркестратор') < entry.indexOf('data-orchestrator-rail'));
  assert.match(entry, /data-orchestrator-rail/);
  assert.match(entry, /data-planning-chat-id="architect"/);
  assert.match(entry, /class="chats-vsc-orchestrator-name">Vabes<\/span>/);
  assert.doesNotMatch(entry, /data-chats-orchestrator-clock|<time\b/);
  assert.doesNotMatch(entry, /chats-vsc-orchestrator-pin|ppl-planning-chat-item--pin|data-chats-global-pin/);
  assert.ok(html.indexOf('chats-vsc-orchestrator-heading') < html.indexOf('chats-vsc-sidebar-section--projects'));
  assert.match(html, /data-chats-project-toggle="vabes"/);
  const head = html.match(/<header class="chats-vsc-chat-head"[\s\S]*?<\/header>/)?.[0];
  assert.ok(head);
  assert.match(head, /data-chats-chat-head-actions>[\s\S]*?data-planning-voice-call[\s\S]*?data-chats-workspace-toggle/);
  assert.equal((html.match(/data-planning-voice-call/g) || []).length, 1);
  assert.doesNotMatch(html, /data-chats-sidebar-voice|data-chats-orchestrator-settings/);
  assert.deepEqual([...html.matchAll(/data-sidebar-sensor="([^"]+)"/g)].map(match => match[1]), ['cpu', 'ram', 'disk']);
  assert.equal((html.match(/data-sidebar-sensor-value>—/g) || []).length, 3);
});

test('busy chat state survives sidebar rendering without marking unrelated rows', () => {
  const html=renderChatsHubPage({esc,language:'ru',projectKey:'demo',projectName:'Demo',projects:[{key:'demo',name:'Demo'},{key:'other',name:'Other'}],projectChatThreadsByKey:{demo:[{id:'agent-work-1',nickname:'Worker'},{id:'lane-3',nickname:'Cycle 3'}],other:[{id:'agent-idle-2',nickname:'Idle'}]},planningActiveThreadId:'agent-work-1',navFocus:'project',busyChats:new Set(['meta-architect|architect','demo|agent-work-1','demo|lane-3']),planningPanelHtml:'<section data-planning-panel></section>'});
  assert.match(html,/data-orchestrator-rail[^>]*data-chat-busy="true"/);
  assert.match(html,/data-planning-chat-id="agent-work-1"[^>]*data-chat-busy="true"/);
  assert.match(html,/data-planning-chat-id="lane-3"[^>]*data-chat-busy="true"/);
  assert.match(html,/data-planning-chat-id="agent-idle-2"[^>]*data-chat-busy="false"/);
  assert.match(html,/chats-vsc-tree-item[^>]*data-chat-busy-child="true"/);
});

test('chat rows show only actual last-message times; the menu opens by right-click (owner 11.11: no «⋯»)', () => {
  const stamp = Date.UTC(2026, 10, 10, 3, 20);
  const html = renderChatsHubPage({
    esc, language: 'ru', projectKey: 'demo', projectName: 'Demo',
    projects: [{ key: 'demo', name: 'Demo' }],
    projectChatThreadsByKey: { demo: [
      { id: 'agent-work-1', nickname: 'Ada', lastMessageAt: stamp },
      { id: 'agent-idle-2', nickname: 'Bytey', lastMessageAt: 0 },
    ] },
    metaLastMessageAt: stamp,
    planningActiveThreadId: 'agent-work-1', navFocus: 'project',
    planningPanelHtml: '<section data-planning-panel></section>',
  });
  assert.equal((html.match(/data-chats-agent-more/g) || []).length, 0);
  assert.equal((html.match(/data-chats-last-message/g) || []).length, 2);
  assert.match(html, /data-planning-chat-id="agent-work-1"[^>]*data-chats-project-key="demo"/);
  assert.match(html, /data-planning-chat-id="architect" data-chats-project-key="meta-architect"/);
  assert.doesNotMatch(html, /datetime="1970-/);
});

test('project appearance persists by key and renders without changing another project', () => {
  const previousIcons = globalThis.VabesProjectIcons;
  const previousStorage = globalThis.localStorage;
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  globalThis.VabesProjectIcons = {
    entries: [{ id: 'app', ru: 'Приложение', en: 'App' }, { id: 'robot', ru: 'Робот', en: 'Robot' }],
    valid: (id) => ['app', 'robot'].includes(id),
    svg: (id) => `<svg data-test-icon="${id}"></svg>`,
  };
  globalThis.localStorage = storage;
  try {
    assert.equal(saveChatsProjectAppearance(storage, 'alpha', 'robot', 'violet'), true);
    assert.deepEqual(loadChatsProjectAppearance(storage, 'alpha', 'app'), { icon: 'robot', color: 'violet' });
    assert.deepEqual(loadChatsProjectAppearance(storage, 'beta', 'app'), { icon: 'app', color: 'default' });
    const html = renderChatsHubPage({
      esc, language: 'ru', projectKey: 'alpha', projectName: 'Alpha',
      projects: [{ key: 'alpha', name: 'Alpha', icon: 'app' }, { key: 'beta', name: 'Beta', icon: 'app' }],
      planningPanelHtml: '<section data-planning-panel></section>',
    });
    const alpha = html.match(/data-chats-project-row="alpha"[\s\S]*?<\/div>/)?.[0];
    const beta = html.match(/data-chats-project-row="beta"[\s\S]*?<\/div>/)?.[0];
    assert.match(alpha, /data-chats-project-icon="robot" style="color:#a78bfa"/);
    assert.match(beta, /data-chats-project-icon="app"/);
    assert.doesNotMatch(beta, /style="color:/);
    assert.match(alpha, /data-chats-project-more="alpha"/);
    assert.match(beta, /data-chats-project-more="beta"/);
  } finally {
    globalThis.VabesProjectIcons = previousIcons;
    globalThis.localStorage = previousStorage;
  }
});

test('project appearance rejects unknown icons and colors and tolerates corrupt storage', () => {
  const previousIcons = globalThis.VabesProjectIcons;
  globalThis.VabesProjectIcons = { valid: (id) => id === 'app' };
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  try {
    assert.equal(CHATS_PROJECT_COLORS.length, 6);
    assert.equal(saveChatsProjectAppearance(storage, 'a', 'unknown', 'blue'), false);
    assert.equal(saveChatsProjectAppearance(storage, 'a', 'app', 'neon'), false);
    assert.equal(values.size, 0);
    values.set('tb6.chats.project.appearance.v1.a', '{bad json');
    assert.deepEqual(loadChatsProjectAppearance(storage, 'a', 'app'), { icon: 'app', color: 'default' });
  } finally {
    globalThis.VabesProjectIcons = previousIcons;
  }
});

test('Chats project row right-click and keyboard menu route to that project only', () => {
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const contextBody = index.match(/document\.addEventListener\('contextmenu',event=>\{([\s\S]*?)\n\}\);/)?.[1];
  const keyBody = index.match(/document\.addEventListener\('keydown',event=>\{(\s*if\(event\.key==='Escape'&&document\.getElementById\('chatsProjectAppearanceMenu'\)[\s\S]*?)\s*\}\);/)?.[1];
  assert.ok(contextBody);
  assert.ok(keyBody);
  const calls = [];
  const row = {
    dataset: { chatsProjectRow: 'alpha' },
    querySelector: () => ({ id: 'more-alpha' }),
  };
  const rightClick = new Function('openChatsProjectAppearanceMenu', 'openPlanningChatMenu', `return event=>{${contextBody}\n}`)(
    (...args) => calls.push(args), () => assert.fail('agent menu must stay untouched'),
  );
  let prevented = 0;
  rightClick({ target: { closest: (selector) => selector.includes('[data-chats-project-row]') ? row : null }, clientX: 17, clientY: 23, preventDefault: () => prevented++ });
  assert.deepEqual(calls[0], ['alpha', 17, 23, { id: 'more-alpha' }]);
  assert.equal(prevented, 1);
  const keyHandler = new Function('document', 'closeChatsProjectAppearanceMenu', 'openChatsProjectAppearanceMenu', `return event=>{${keyBody}\n}`)(
    { getElementById: () => ({ hidden: false }) },
    (focus) => calls.push(['close', focus]),
    (...args) => calls.push(args),
  );
  keyHandler({ key: 'Escape', preventDefault: () => prevented++, target: { closest: () => null } });
  assert.deepEqual(calls[1], ['close', true]);
  const trigger = { getBoundingClientRect: () => ({ left: 11, bottom: 34 }), closest: () => row };
  keyHandler({ key: 'F10', shiftKey: true, preventDefault: () => prevented++, target: { closest: () => trigger } });
  assert.deepEqual(calls[2], ['alpha', 11, 38, trigger]);
  assert.equal(prevented, 3);
});
