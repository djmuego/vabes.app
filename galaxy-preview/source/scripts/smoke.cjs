/* Smoke check + screenshots for the single-file preview.
 *
 *   node scripts/smoke.cjs <dist/index.html> <shots-dir>
 *
 * Opens the file from disk (file://), checks the read-only map, the inspector, the terminal tab,
 * the context menu (mouse and keyboard), the list view, persistence and reduced motion, then serves
 * the same file over a local HTTP server with a fake GET /api/status to check live mode and polling.
 * Uses the preinstalled Playwright/Chromium. Exit code 1 if any check fails.
 */
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = path.resolve(process.argv[2] || 'dist/index.html');
const shotsDir = path.resolve(process.argv[3] || 'shots');
const snapshotPath = path.resolve(__dirname, '../src/data/snapshot.json');
fs.mkdirSync(shotsDir, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const CONTEXT = { locale: 'ru-RU', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1 };

function watch(page, sink) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.errors.push(msg.text());
    if (msg.type() === 'warning') sink.warnings.push(msg.text());
  });
  page.on('pageerror', (err) => sink.errors.push(`pageerror: ${err.message}`));
  page.on('request', (req) => sink.requests.push(`${req.method()} ${req.url()}`));
}

async function ready(page) {
  await page.waitForSelector('.react-flow__node', { timeout: 15000 });
  await page.waitForTimeout(500);
}

async function parkMouse(page) {
  const vp = page.viewportSize();
  await page.mouse.move(vp.width / 2, vp.height - 12);
  await page.waitForTimeout(150);
}

async function shot(page, name) {
  await parkMouse(page);
  await page.screenshot({ path: path.join(shotsDir, name) });
}

async function fileRun(browser) {
  const sink = { errors: [], warnings: [], requests: [] };
  const url = `file://${htmlPath}`;
  const ctx = await browser.newContext({ ...CONTEXT, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page, sink);

  // Seed legacy Home keys once, then reload: the preview must never change them.
  await page.goto(url);
  await ready(page);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vabes.home.layout.v1', '{"legacy":true}');
    localStorage.setItem('vabes.home.connections.v1', '{"project:luna":{"disconnected":true}}');
  });
  await page.reload();
  await ready(page);

  const nodes = await page.locator('.react-flow__node').count();
  check('page loads from file:// and renders ≥ 20 nodes', nodes >= 20, `${nodes} nodes`);
  const edges = await page.locator('.react-flow__edge').count();
  const active = await page.locator('.react-flow__edge-path.gx-edge--active').count();
  const working = await page.evaluate(() => document.querySelectorAll('.gx-lane .gx-chip--working').length);
  check('edges rendered; flowing dash only on lanes in an iteration', edges === 20 && active === 4, `${edges} edges, ${active} animated (lanes «работает»: ${working})`);
  const text = await page.evaluate(() => document.body.innerText);
  check('toolbar title and snapshot badge', text.includes('Галактика проектов') && text.includes('предпросмотр v0') && text.includes('данные: снимок 04:07'));
  check('footer note', text.includes('Предпросмотр. Старая главная не тронута. Данные только читаются.'));
  check('Луна first and marked «приоритет №1»', await page.evaluate(() => {
    const first = document.querySelector('.react-flow__node-project');
    return !!first && first.textContent.includes('Луна') && first.textContent.includes('приоритет №1');
  }));
  check('release badge «идёт выпуск rc161» and readiness chip', text.includes('идёт выпуск rc161') && text.includes('Готовность: —'));
  check('hub card: RAM, CPU, counts', text.includes('свободно 4,9 из 24 ГБ') && text.includes('ЦП 25%') && /в итерации\s*4/.test(text));
  check('no invented delivery events on screen', !/доставлено|получено/i.test(text));
  const statusWords = await page.evaluate(() => [...new Set([...document.querySelectorAll('.gx-lane .gx-chip__label')].map((e) => e.textContent))]);
  check('status vocabulary on lane cards', statusWords.every((w) => ['работает', 'ждёт', 'пауза', 'лимит', 'нужна помощь', 'выключен', 'нет данных'].includes(w)), statusWords.join(', '));
  await shot(page, '01-map-1440x900-light.png');

  // Inspector on a Luna lane.
  await page.click('.react-flow__node[data-id="lane:3"]');
  await page.waitForSelector('.gx-inspector');
  const inspectorText = await page.locator('.gx-inspector').innerText();
  check('inspector opens on a Luna lane', inspectorText.includes('Codex · ревью и код') && /последние результаты/i.test(inspectorText), 'lane:3');
  check('raw ids only inside collapsed «Подробнее»', await page.evaluate(() => {
    const d = document.querySelector('.gx-inspector details.gx-more');
    return !!d && !d.open && d.textContent.includes('номер линии');
  }));
  await shot(page, '04-inspector-luna-lane.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check('Esc closes the inspector', (await page.locator('.gx-inspector').count()) === 0);

  // Terminal tab.
  await page.click('.react-flow__node[data-id="lane:1"]');
  await page.waitForSelector('.gx-inspector');
  await page.click('#gx-tab-terminal');
  await page.waitForSelector('.gx-term');
  const termText = await page.locator('.gx-term-wrap').innerText();
  const termFont = await page.locator('.gx-term__log').evaluate((el) => getComputedStyle(el).fontFamily);
  check('terminal tab: read-only log + caption', termText.includes('только чтение') && termText.includes('живой терминал появится в разделе «Терминалы»'), `font: ${termFont.split(',')[0]}`);
  await shot(page, '05-terminal-tab.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  // Context menu by mouse.
  const box = await page.locator('.react-flow__node[data-id="lane:2"]').boundingBox();
  await page.mouse.click(box.x + 150, box.y + 30, { button: 'right' });
  await page.waitForSelector('[role="menu"]');
  const items = await page.locator('[role="menuitem"]').count();
  const disabled = await page.locator('[role="menuitem"][aria-disabled="true"]').count();
  const menuText = await page.locator('[role="menu"]').innerText();
  check('context menu opens (right click) with grouped sections', items === 7 && /ОТКРЫТЬ|Открыть/.test(menuText) && /ВИД|Вид/.test(menuText) && /ДЕЙСТВИЯ|Действия/.test(menuText), `${items} items, ${disabled} disabled`);
  check('actions disabled with the read-only hint', disabled === 3 && menuText.includes('действия появятся после подключения к табло; сейчас только просмотр'));
  const menuLook = await page.evaluate(() => {
    const menu = document.querySelector('[role="menu"]');
    const title = document.querySelector('.react-flow__node[data-id="lane:2"] .gx-lane__title');
    const m = menu.getBoundingClientRect();
    const t = title.getBoundingClientRect();
    const overlap = !(m.right <= t.left || m.left >= t.right || m.bottom <= t.top || m.top >= t.bottom);
    return { bg: getComputedStyle(menu).backgroundColor, opacity: getComputedStyle(menu).opacity, overlap };
  });
  check('menu is opaque (#FFFFFF) and leaves the card title visible', menuLook.bg === 'rgb(255, 255, 255)' && menuLook.opacity === '1' && !menuLook.overlap, `${menuLook.bg}, title covered: ${menuLook.overlap}`);
  await page.keyboard.press('ArrowDown');
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.textContent);
  check('arrow keys move through the menu', /Терминал/.test(focused || ''), `focused: ${focused}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shotsDir, '06-context-menu.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check('Esc closes the context menu', (await page.locator('[role="menu"]').count()) === 0);
  check('focus returns to the node after Esc', await page.evaluate(() => document.activeElement?.getAttribute('data-id') === 'lane:2'));

  // Context menu and inspector by keyboard.
  await page.locator('.react-flow__node[data-id="lane:6"]').focus();
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(150);
  const viaShift = (await page.locator('[role="menu"]').count()) === 1;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  await page.locator('.react-flow__node[data-id="lane:6"]').focus();
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(150);
  const viaKey = (await page.locator('[role="menu"]').count()) === 1;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('Shift+F10 and the ContextMenu key open the menu', viaShift && viaKey);
  await page.locator('.react-flow__node[data-id="lane:6"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const viaEnter = (await page.locator('.gx-inspector').count()) === 1;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('Enter on a focused node opens the inspector', viaEnter);

  // List view.
  await page.click('.gx-seg button:nth-child(2)');
  await page.waitForSelector('.gx-table');
  const rows = await page.locator('.gx-table tbody tr:not(.gx-table__group)').count();
  check('list view renders an accessible table of all lanes', rows === 16 && (await page.locator('.gx-table caption').count()) === 1, `${rows} rows`);
  await shot(page, '07-list-view.png');
  await page.click('.gx-seg button:nth-child(1)');
  await ready(page);

  // Legend (extra screenshot).
  await page.click('.gx-legend__toggle');
  await page.waitForSelector('.gx-legend__body');
  check('legend says hero roles are provisional', (await page.locator('.gx-legend__body').innerText()).includes('роли героев — предварительно'));
  await shot(page, '08-legend-open.png');
  await page.click('.gx-legend__toggle');

  // Dark theme.
  await page.click('.gx-toolbar .gx-btn--icon');
  await page.waitForTimeout(250);
  check('theme toggles to dark', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await shot(page, '02-map-1440x900-dark.png');
  const darkBox = await page.locator('.react-flow__node[data-id="lane:7"]').boundingBox();
  await page.mouse.click(darkBox.x + 150, darkBox.y + 30, { button: 'right' });
  await page.waitForSelector('[role="menu"]');
  const darkBg = await page.locator('[role="menu"]').evaluate((el) => getComputedStyle(el).backgroundColor);
  check('menu is opaque in the dark theme (#202020)', darkBg === 'rgb(32, 32, 32)', darkBg);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  await page.click('.gx-toolbar .gx-btn--icon');
  await page.waitForTimeout(150);

  // Persistence: drag, reload, reset.
  const before = await page.locator('.react-flow__node[data-id="lane:13"]').boundingBox();
  await page.mouse.move(before.x + 200, before.y + 12);
  await page.mouse.down();
  await page.mouse.move(before.x + 260, before.y + 92, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const saved = await page.evaluate(() => localStorage.getItem('vabes.galaxy.v0.layout'));
  check('dragged position saved to vabes.galaxy.v0.layout', !!saved && saved.includes('lane:13'));
  await page.reload();
  await ready(page);
  const afterReload = await page.locator('.react-flow__node[data-id="lane:13"]').boundingBox();
  check('saved position survives reload', Math.abs(afterReload.y - before.y) > 30, `Δy ${Math.round(afterReload.y - before.y)} px`);
  await page.click('.gx-toolbar .gx-btn:has-text("Сбросить раскладку"), .gx-toolbar .gx-btn[aria-label^="Сбросить"]');
  await page.waitForTimeout(500);
  const afterReset = await page.evaluate(() => localStorage.getItem('vabes.galaxy.v0.layout'));
  check('«Сбросить раскладку» clears the saved layout', afterReset === null);
  const legacy = await page.evaluate(() => [localStorage.getItem('vabes.home.layout.v1'), localStorage.getItem('vabes.home.connections.v1')]);
  check('vabes.home.* keys untouched', legacy[0] === '{"legacy":true}' && legacy[1] === '{"project:luna":{"disconnected":true}}');
  const ownKeys = await page.evaluate(() => Object.keys(localStorage).filter((k) => !k.startsWith('vabes.home.')));
  check('only own keys written', ownKeys.every((k) => k.startsWith('vabes.galaxy.v0.')), ownKeys.join(', '));

  // Reduced motion: dash animation on by default, off under prefers-reduced-motion.
  const anim = await page.locator('.react-flow__edge-path.gx-edge--active').first().evaluate((el) => getComputedStyle(el).animationName);
  await ctx.close();

  const rmCtx = await browser.newContext({ ...CONTEXT, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const rmPage = await rmCtx.newPage();
  watch(rmPage, sink);
  await rmPage.goto(url);
  await ready(rmPage);
  const rmAnim = await rmPage.locator('.react-flow__edge-path.gx-edge--active').first().evaluate((el) => getComputedStyle(el).animationName);
  check('edge dash animates normally and stops under reduced motion', anim === 'gx-flow' && rmAnim === 'none', `${anim} / ${rmAnim}`);
  await rmCtx.close();

  // 1024×768.
  const smallCtx = await browser.newContext({ ...CONTEXT, viewport: { width: 1024, height: 768 } });
  const small = await smallCtx.newPage();
  watch(small, sink);
  await small.goto(url);
  await ready(small);
  const overflow = await small.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check('1024×768 renders without horizontal overflow', !overflow);
  await shot(small, '03-map-1024x768-light.png');
  await smallCtx.close();

  const external = sink.requests.filter((r) => !/ (file|data):/.test(r));
  check('no network requests from file:// (all file:/data:)', external.length === 0, external.slice(0, 3).join('; '));
  check('zero console errors', sink.errors.length === 0, sink.errors.slice(0, 3).join(' | '));
  return { errors: sink.errors.length, warnings: sink.warnings.length, requests: sink.requests.length, nodes };
}

async function liveRun(browser) {
  const html = fs.readFileSync(htmlPath);
  const live = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  delete live.capturedAt;
  const hits = [];
  const server = http.createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    if (req.url === '/galaxy/' || req.url === '/galaxy/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
    } else if (req.url === '/api/status') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(live));
    } else {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const sink = { errors: [], warnings: [], requests: [] };
  const ctx = await browser.newContext({ ...CONTEXT, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page, sink);
  await page.goto(`http://127.0.0.1:${port}/galaxy/`);
  await ready(page);
  await page.waitForFunction(() => document.body.innerText.includes('живые данные'), null, { timeout: 5000 });
  const badge = await page.locator('.gx-databadge').innerText();
  check('served by the board: live mode turns on', /живые данные · \d\d:\d\d:\d\d/.test(badge), badge.trim());
  await shot(page, '09-live-mode-badge.png');
  await page.waitForTimeout(10600);
  const polls = hits.filter((h) => h === 'GET /api/status').length;
  check('polls GET /api/status every 10 s', polls >= 2, `${polls} requests in ~11 s`);

  // Hidden tab: no polling; visible again: immediate refresh.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const beforeHidden = hits.filter((h) => h === 'GET /api/status').length;
  await page.waitForTimeout(11000);
  const whileHidden = hits.filter((h) => h === 'GET /api/status').length - beforeHidden;
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
  const afterVisible = hits.filter((h) => h === 'GET /api/status').length - beforeHidden - whileHidden;
  check('pauses while document.hidden, resumes when visible', whileHidden === 0 && afterVisible >= 1, `${whileHidden} while hidden, ${afterVisible} on return`);

  const other = hits.filter((h) => h !== 'GET /galaxy/' && h !== 'GET /api/status');
  check('live mode calls nothing but GET /api/status (never /api/control)', other.length === 0 && !hits.some((h) => h.includes('/api/control')), other.join(', '));
  check('zero console errors in live mode', sink.errors.length === 0, sink.errors.slice(0, 3).join(' | '));
  await ctx.close();
  server.close();
  return { polls: hits.filter((h) => h === 'GET /api/status').length, otherRequests: other.length };
}

(async () => {
  const browser = await chromium.launch();
  try {
    const file = await fileRun(browser);
    const live = await liveRun(browser);
    const failed = results.filter((r) => !r.ok);
    console.log('\nSUMMARY', JSON.stringify({ checks: results.length, failed: failed.length, file, live }));
    process.exitCode = failed.length ? 1 : 0;
  } finally {
    await browser.close();
  }
})();
