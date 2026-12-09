import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

test('dashboard home stays on tablo — hub is explicit only', () => {
  assert.match(html, /function goDashboardHome\(\)/);
  assert.match(html, /function normalizeNavSec\(v\)/);
  assert.doesNotMatch(html, /if\(v==='home'\)\{openHubGalaxy\(\);return;\}/);
  assert.doesNotMatch(html, /if\(sec==='home'\)\{openHubGalaxy\(\);return;\}/);
  assert.match(html, /data-hub-link/);
  assert.match(html, /data-nav-aliases="home,project"/);
  assert.match(html, /href="#project"/);
  assert.match(html, /exitProjectToHome\(\)\{clearProjectDrilldownState\(\);goDashboardHome\(\);\}/);
  assert.match(html, /data-sec="home"[\s\S]*?aria-label="Проекты"/);
  assert.doesNotMatch(html, /data-sec="home"[\s\S]*?<span class="lb">Главная<\/span>/);
  assert.match(html, /nv--icon-only/);
  assert.match(html, /id="navHome"/);
  const sideStart = html.indexOf('id="sideMain"');
  const sideEnd = html.indexOf('</nav>', sideStart);
  assert.ok(sideStart >= 0 && sideEnd > sideStart, 'top nav block');
  const side = html.slice(sideStart, sideEnd);
  const homeAt = side.indexOf('id="navHome"');
  const hubAt = side.indexOf('id="navHub"');
  const chatsAt = side.indexOf('data-sec="chats"');
  const archiveAt = side.indexOf('data-sec="archive"');
  const reportAt = side.indexOf('id="repBtn"');
  assert.ok(homeAt >= 0 && chatsAt > homeAt && hubAt > chatsAt && archiveAt > hubAt && reportAt > archiveAt, 'Home, Chats, Hub, Archive, Reports order');
  assert.equal(side.includes('id="navProject"'), false, 'no duplicate Project item');
  assert.ok(side.indexOf('data-hub-link') > hubAt, 'hub uses explicit galaxy link only');
});

test('header has Vabes wordmark and call beside chat settings near workspace control', () => {
  assert.ok(html.includes('<title>Vabes.app</title>'));
  assert.ok(html.includes("document.title='Vabes.app'"));
  assert.ok(html.includes('id="conn" title="Связь с ядром" aria-label="Связь с ядром"'));
  assert.ok(!html.includes('id="conn" title="связь с табло"'));
  const brandStart = html.indexOf('id="brandHome"');
  const brandEnd = html.indexOf('</a>', brandStart);
  const brand = html.slice(brandStart, brandEnd);
  assert.match(brand, /class="brand-official-wordmark"/);
  assert.doesNotMatch(brand, /class="brand-owl-mark"|M8 8 L19 13/);
  assert.doesNotMatch(brand, /id="clock"|brand-wordmark/);
  assert.match(html, /class="conn" id="conn"/);
  const chiefStart = html.indexOf('<section class="chats-vsc-orchestrator"');
  const chief = html.slice(chiefStart, html.indexOf('</section>', chiefStart));
  assert.match(html, /const heading = esc\(tr\(language, 'Мультиоркестратор', 'Multi-orchestrator'\)\)/);
  assert.match(chief, /class="chats-vsc-sidebar-cap" id="chats-vsc-orchestrator-heading">\$\{heading\}<\/p>/);
  assert.doesNotMatch(chief, /data-chats-orchestrator-clock|<time\b/);
  assert.ok(html.includes('data-chats-chat-head-actions'));
  assert.ok(html.includes('headerActions.insertBefore(settingsOverflow'));
  assert.ok(html.includes('data-planning-voice-call'));
  assert.doesNotMatch(html, /data-chats-chat-head-actions>\s*<button[^>]*data-planning-voice-call/);
  assert.ok(html.includes('data-chats-sidebar-sensors'));
  assert.ok(!html.includes('data-chats-sidebar-voice'));
  const sidebar = html.indexOf('<div class="chats-vsc-sidebar-tools">');
  const tools = html.slice(sidebar, html.indexOf('renderChatsVscOrchestratorHTML', sidebar));
  assert.match(tools, /data-chats-sidebar-search.*chats-vsc-sidebar-archive/s);
  assert.match(html, /id="settingHeaderSensorPosition"/);
  for (const id of ["repBtn", "startAll", "stopAll"]) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1);
  }
  const asideStart = html.indexOf('class="topnav-aside"');
  const asideEnd = html.indexOf('</div>', asideStart);
  const aside = html.slice(asideStart, asideStart + 480);
  assert.match(aside, /id="headerSystemSensors"/);
  assert.doesNotMatch(aside, /id="clock"/);
  assert.match(aside, /role="group"/);
  assert.match(html, /data-sensor="\$\{key\}"/);
  assert.doesNotMatch(html, /header-sys-sensor-track|settingHeaderSensorNetwork/);
  assert.match(html, /id="settingHeaderSensors"/);
});

test('Chats header keeps sound, microphone, notifications and power in order', () => {
  const start = html.indexOf('<style id="vabes-chat-header-final-actions-1110">');
  const end = html.indexOf('</style>', start);
  assert.ok(start >= 0 && end > start);
  const style = html.slice(start, end);
  assert.match(style, /#headerWakeToggle\{display:grid!important;order:1\}/);
  for (const [selector, order] of [
    ['#headerSoundToggle', 0], ['.header-power-wrap', 2], ['#topSystemMetrics', 3], ['.header-notify-wrap', 4],
  ]) assert.ok(style.includes(`${selector}{order:${order}}`));
  assert.match(html, /data-chats-agent-more/);
  assert.match(html, /function planningSidebarLastMessageAt\(key,threadId\)/);
});

test('desktop rail toggle is first and expands labeled destinations', () => {
  const navStart = html.indexOf('<nav class="side side--top" id="side"');
  const navEnd = html.indexOf('</nav>', navStart);
  const nav = html.slice(navStart, navEnd);
  assert.ok(navStart >= 0 && navEnd > navStart);
  const brand = html.slice(html.indexOf('<div class="brand">'), html.indexOf('<div class="top-actions">'));
  assert.match(brand, /id="brandHome"/);
  assert.doesNotMatch(brand, /id="desktopRailToggle"/);
  assert.equal((html.match(/id="desktopRailToggle"/g) || []).length, 1);
  assert.match(nav, /^<nav[^>]*>\s*<button[^>]*id="desktopRailToggle"[^>]*aria-controls="side"[^>]*aria-expanded="false"/);
  assert.match(nav, /id="headerSettingsToggle"[^>]*data-sec="settings"[^>]*>.*?<span class="key">6<\/span><\/button>\s*<button[^>]*id="repBtn"/s);
  assert.match(html, /\.side--top #desktopRailToggle\{order:-1;[^}]*margin:0 0 10px/);
  assert.match(nav, /id="desktopRailToggle"[^>]*>.*?<span class="rail-toggle-label">Свернуть меню<\/span>/);
  assert.match(html, /\.rail-expanded \.side--top #desktopRailToggle\{[^}]*width:100%/);
  assert.match(html, /\.rail-expand-toggle \.rail-toggle-label\{display:none\}/);
  assert.ok(nav.indexOf('id="stopAll"') < nav.indexOf('id="startAll"'));
  assert.ok(nav.indexOf('id="startAll"') < nav.indexOf('id="navHome"'));
  for (const label of ['Проекты', 'Чат и работы', 'Хаб', 'Библиотека', 'Тревоги', 'Архив', 'Отчёты']) {
    assert.match(nav, new RegExp('<span class="lb">' + label + '</span>'));
  }
  const topActions=html.slice(html.indexOf('<div class="top-actions">'),html.indexOf('<div class="topnav-aside"'));
  assert.doesNotMatch(topActions,/id="(?:startAll|stopAll|repBtn)"/);
  assert.match(html,/BATCH_UI\.open\(\{action:t\.closest\('#stopAll'\)\?'stop':'start'\}\)/);
  assert.match(html,/scope\.action==='stop'\)\{selected\.clear\(\);for\(const lane of visible\(\)\.filter\(safeStop\)\)/);
  assert.ok(html.includes("if(t.closest('#desktopRailToggle')){setDesktopRailExpanded"));
  assert.ok(html.includes('setDesktopRailExpanded(false);'));
  assert.ok(html.includes("event.target.closest?.('.side--top,#headerProfilePop,#headerPowerPop,#headerNotifyPop')"));
  assert.ok(html.includes("event.key==='Escape'&&document.body.classList.contains('rail-expanded')"));
  assert.ok(html.includes("if(nb.closest('.side--top'))setDesktopRailExpanded(false)"));
  assert.ok(html.includes('body.nav-top.rail-expanded{--desktop-rail-width:52px}'));
  assert.ok(html.includes('body.nav-top.rail-expanded .row1 #brandHome{visibility:visible}'));
  assert.ok(html.includes('body.nav-top.rail-expanded .top .row1{padding-left:232px!important}'));
  assert.ok(html.includes('body.nav-top.rail-expanded .side--top .nv .lb'));
});

test('busy registry clears after both requests', () => {
  assert.ok(html.includes('const PLANNING_BUSY_CHATS=new Map()'));
  assert.match(html, /PLANNING_BUSY_CHATS\.set\(busyChatKey,Date\.now\(\)\)[\s\S]*?syncChatsSidebarBusy\(\)/);
  assert.equal((html.match(/PLANNING_BUSY_CHATS\.delete\(busyChatKey\);\s*syncChatsSidebarBusy\(\)/g) || []).length, 2);
});

test('system usage shows only CPU, RAM and disk in Chats and Power', () => {
  const source = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
  const runtime = new Function('document', 'readHeaderSensorVisible', `
    let D, LANG = 'en';
    ${source('function machineUsagePercent(', 'let HEADER_SENSORS_SIG')}
    ${source('function renderHeaderPowerMetricsHTML(', 'function renderHeaderConnectorStatusHTML(')}
    return status => { D = status; syncChatsSidebarSensors(); return renderHeaderPowerMetricsHTML(); };
  `);
  const rows = ['cpu', 'ram', 'disk'].map(key => ({
    dataset: { sidebarSensor: key }, value: {}, querySelector() { return this.value; },
  }));
  const host = { querySelectorAll: () => rows };
  const off = new Set();
  const update = runtime({ querySelector: () => host }, key => !off.has(key));
  const status = { machine: { cpu: 0, ramTotalGB: 16, ramFreeGB: 4, disk: { totalGB: 10, freeGB: 1 }, wifi: { signalPercent: 61 } } };
  const power = update(status);
  assert.deepEqual(rows.map(row => row.value.textContent), ['0%', '75%', '90%']);
  assert.match(power, /CPU <span>0%<\/span>.*RAM <span>75%<\/span>.*D: <span>90%<\/span>/);
  assert.doesNotMatch(power, /Wi-Fi|61%/);
  off.add('ram');
  update(status);
  assert.deepEqual(rows.map(row => row.hidden), [false, true, false]);
  off.add('all');
  update({});
  assert.equal(host.hidden, true);
  assert.deepEqual(rows.map(row => row.value.textContent), ['—', '—', '—']);
});

test('Power retains guarded recovery', () => {
  assert.ok(html.includes('data-power-recover'));
  assert.ok(html.includes("void recoverVabesBoard(t.closest('[data-power-recover]'))"));
});

test('Power exposes a read-only in-app recovery console', () => {
  assert.ok(html.includes('data-power-log-toggle aria-expanded="${state.logOpen}"'));
  assert.ok(html.includes('<pre data-power-log role="log">'));
  assert.ok(html.includes("fetch('http://127.0.0.1:7091/recovery-log'"));
  assert.ok(html.includes("current.textContent=POWER_UI.logText"));
  assert.ok(html.includes("if(POWER_UI.logOpen&&Date.now()-lastLogRefresh>=3000)"));
});

test('shell chrome uses canonical rail surface and aligns below header', () => {
  const start = html.indexOf('<style id="vabes-shell-chrome-unify-1111">');
  const end = html.indexOf('</style>', start);
  assert.ok(start >= 0 && end > start, 'shell chrome unify style');
  const style = html.slice(start, end);
  assert.match(style, /--shell-surface:var\(--vabes-shell-rail/);
  assert.match(style, /html body\.nav-top\.rail-expanded \.side\.side--top[\s\S]*top:var\(--top-h\)!important/);
  assert.match(style, /background:var\(--shell-surface\)!important/);
  assert.match(style, /body\.nav-top:not\(:has\(#s-stack-library\.on\)\)\{[\s\S]*--bg:var\(--shell-bg\)/);
  assert.match(style, /Library \(#s-stack-library\) excluded/);
});

test('offline Power triggers one guarded core recovery while online Power remains a menu', () => {
  assert.ok(html.includes("if($('conn')?.classList.contains('off'))void recoverVabesBoard(pop.querySelector('[data-power-recover]'))"));
  assert.ok(html.includes('if(!button||button.disabled||VABES_RECOVERY_BUSY)return'));
  assert.ok(html.includes('VABES_RECOVERY_BUSY=true'));
  assert.ok(html.includes('VABES_RECOVERY_BUSY=false;button.disabled=false'));
});
