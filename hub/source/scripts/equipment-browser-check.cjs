/* Isolated visual checks; this server never forwards requests to the live board. */
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const playwright = require(process.env.VABES_PLAYWRIGHT_MODULE || 'C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core');

const htmlPath = path.resolve(process.argv[2] || 'dist/index.html');
const shots = path.resolve(process.argv[3] || 'shots/equipment-1110');
fs.mkdirSync(shots, { recursive: true });
const results = [], requests = [], errors = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + JSON.stringify(detail) : ''}`);
}
let running = true;
const fixture = () => ({
  now: Date.now(), version: 'equipment-fixture', machine: { ramFreeGB: 12, ramTotalGB: 24, cpu: 20, slots: [] },
  summary: { working: running ? 1 : 0, idle: 0, stopped: running ? 1 : 2 },
  projects: [
    { key: 'pulsatoria', name: 'Пульсатория', readiness: 48, status: { goal: 'Изолированная проверка анимации', nextStep: 'Проверить сцену доставки' } },
    { key: 'webmoon', name: 'WebMoon', readiness: 73, status: { goal: 'Проект на паузе' } },
  ],
  lanes: [
    { n: 11, key: 'pulsatoria', project: 'Пульсатория', lane: 'Codex', role: 'coder', vendor: 'codex', model: 'test-fixture', state: running ? 'working' : 'off', power: running ? 'on' : 'off', inIteration: running, procAlive: running, iterMin: 1, logAgeMin: 0, recent: [] },
    { n: 2, key: 'webmoon:cursor', project: 'webmoon', lane: 'Cursor', role: 'coder', vendor: 'cursor', state: 'off', power: 'off', inIteration: false, procAlive: false, recent: [] },
  ],
});
const server = http.createServer((req, res) => {
  requests.push(`${req.method} ${req.url}`);
  if (req.method !== 'GET') { res.writeHead(405).end(); return; }
  if (req.url === '/api/status') { res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(fixture())); return; }
  if (req.url === '/galaxy/' || req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }).end(fs.readFileSync(htmlPath)); return; }
  res.writeHead(204).end();
});
const machine = key => `[data-project-key='${key}'] .gx-site-machine`;
async function sampleMachine(page, key) {
  return page.locator(machine(key)).evaluate(el => ({
    motion: el.dataset.motion, available: el.dataset.available, family: el.dataset.family,
    parts: [...el.querySelectorAll('[class]')].map(p => ({ cl: p.getAttribute('class'), transform: getComputedStyle(p).transform, opacity: getComputedStyle(p).opacity, animation: getComputedStyle(p).animationName })),
  }));
}
async function snapshot(page, name) { await page.screenshot({ path: path.join(shots, name + '.png') }); }
async function waitForPartsChange(page, key, previous) {
  try {
    await page.waitForFunction(({selector, before}) => {
      const el = document.querySelector(selector);
      const parts = [...el.querySelectorAll('[class]')].map(p => ({ cl: p.getAttribute('class'), transform: getComputedStyle(p).transform, opacity: getComputedStyle(p).opacity, animation: getComputedStyle(p).animationName }));
      return JSON.stringify(parts) !== before;
    }, {selector: machine(key), before: JSON.stringify(previous.parts)}, {timeout: 26000});
    return true;
  } catch { return false; }
}
async function truckDetail(page, selector, name) {
  const box = await page.locator(selector).first().locator('.gx-ground-machine').boundingBox();
  if (!box) return;
  const viewport = page.viewportSize(), x = Math.max(0, box.x - 35), y = Math.max(0, box.y - 55);
  await page.screenshot({path: path.join(shots, name + '-detail.png'), clip: {x, y, width: Math.min(viewport.width - x, box.width + 70), height: Math.min(viewport.height - y, box.height + 100)}});
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright.chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ru-RU', reducedMotion: 'no-preference' });
    await context.addInitScript(() => {
      localStorage.setItem('vabes.hub.city-performance.v1', JSON.stringify({ style: 'professional', ambience: 'focus', speechFrequency: 0, thoughts: false, workOnly: true, speech: false, sceneSounds: false, humanVolume: 0, sceneVolume: 0, fictional: false, fictionalVolume: 0, crew: 'all' }));
      localStorage.setItem('vabes.hub.v0.prefs', JSON.stringify({ theme: 'light', legendOpen: false }));
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(origin + '/galaxy/');
    await page.waitForSelector(machine('pulsatoria'));
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Вписать карту в экран', exact: true }).click();
    await page.waitForTimeout(300);
    await snapshot(page, '01-construction-overview');
    console.log('INITIAL', JSON.stringify(await sampleMachine(page, 'pulsatoria')));
    check('Fixture rendered both construction sites', await page.locator('.gx-site-machine').count() === 2);
    if (process.argv.includes('--inspect')) {
      fs.writeFileSync(path.join(shots, 'inspect.txt'), await page.locator('body').innerText());
      return;
    }
    await page.waitForFunction(selector => document.querySelector(selector)?.dataset.available === 'true', machine('pulsatoria'));
    const activeBefore = await sampleMachine(page, 'pulsatoria');
    const partsChanged = await waitForPartsChange(page, 'pulsatoria', activeBefore);
    const activeAfter = await sampleMachine(page, 'pulsatoria');
    check('Real active project runs machinery', activeAfter.motion !== 'rest', activeAfter.motion);
    check('Machine parts visibly change transforms', partsChanged);
    const paused = await sampleMachine(page, 'webmoon');
    check('Stopped project has resting machinery', paused.motion === 'rest', paused.motion);
    await page.evaluate(() => { document.documentElement.dataset.hubAnimation = 'off'; });
    await page.waitForTimeout(150);
    const off = await sampleMachine(page, 'pulsatoria');
    check('Animation-off stops machine', off.motion === 'rest' && off.available === 'false' && off.parts.every(p => p.animation === 'none'));
    await page.evaluate(() => { document.documentElement.dataset.hubAnimation = 'on'; });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(150);
    const reduced = await sampleMachine(page, 'pulsatoria');
    check('Reduced motion stops machine', reduced.motion === 'rest' && reduced.available === 'false');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(200);
    await page.locator(machine('pulsatoria')).evaluate(el => { el.style.visibility = 'visible'; el.style.translate = '20000px 0'; });
    await page.waitForFunction(selector => document.querySelector(selector)?.dataset.available === 'false', machine('pulsatoria'));
    check('Offscreen machine stops', (await sampleMachine(page, 'pulsatoria')).motion === 'rest');
    await page.locator(machine('pulsatoria')).evaluate(el => { el.style.removeProperty('translate'); });
    await page.waitForFunction(selector => document.querySelector(selector)?.dataset.available === 'true', machine('pulsatoria'));
    check('Visible machine resumes after offscreen pause', (await sampleMachine(page, 'pulsatoria')).motion !== 'rest');

    const trucks = [];
    let unloading = false;
    const truckSelector = ".gx-ground-actor[data-ground-machine='gravelTruck']";
    const deadline = Date.now() + 150000;
    while (Date.now() < deadline && !trucks.some(t => t.phase === 'departure')) {
      const state = await page.locator(truckSelector).evaluateAll(nodes => nodes.map(el => ({
        phase: el.dataset.groundPhase, transform: el.style.transform,
        cargo: el.querySelector('[data-machine-part="cargo"]')?.getAttribute('opacity'),
        bucket: el.querySelector('[data-machine-part="bucket"]')?.getAttribute('transform'),
        material: el.querySelector('[data-machine-part="material"]')?.getAttribute('opacity'),
        heroVisible: !!el.querySelector('.gx-ground-actor__body svg'),
      })));
      for (const item of state) {
        if (!trucks.some(t => t.phase === item.phase)) {
          trucks.push(item);
          await snapshot(page, 'truck-' + item.phase);
          await truckDetail(page, truckSelector, 'truck-' + item.phase);
          console.log('TRUCK', JSON.stringify(item));
        }
        if (item.phase === 'action' && parseFloat(item.bucket?.slice(7)) < -25 && Number(item.material) > .1 && !unloading) {
          unloading = true;
          await snapshot(page, 'truck-unloading');
          await truckDetail(page, truckSelector, 'truck-unloading');
          console.log('UNLOADING', JSON.stringify(item));
        }
      }
      await page.waitForTimeout(180);
    }
    check('Truck drives in, unloads, and departs', ['approach', 'action', 'departure'].every(p => trucks.some(t => t.phase === p)), trucks);
    check('Truck keeps visible hero driver', trucks.length > 0 && trucks.every(t => t.heroVisible));
    check('Parked truck tips its bed during unload', unloading);
    running = false;
    await page.waitForTimeout(10500);
    check('Fresh stopped status stops active service', (await sampleMachine(page, 'pulsatoria')).motion === 'rest');

    running = true;
    await page.evaluate(() => localStorage.setItem('vabes.hub.city-skin.v1', 'garden'));
    await page.reload();
    await page.waitForSelector(machine('pulsatoria'));
    await page.waitForTimeout(1200);
    const gardenA = await sampleMachine(page, 'pulsatoria');
    const gardenChanged = await waitForPartsChange(page, 'pulsatoria', gardenA);
    const gardenB = await sampleMachine(page, 'pulsatoria');
    check('Garden uses working sprayer', gardenB.family === 'garden' && gardenB.motion !== 'rest');
    check('Garden machinery changes pose', gardenChanged);
    await snapshot(page, '02-garden-overview');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    await snapshot(page, '03-garden-mobile');
    check('Mobile has no document overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check('No browser runtime exceptions', errors.length === 0, errors);
    check('Fixture made no mutation requests', requests.every(r => r.startsWith('GET ')));
    await context.close();
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
    fs.writeFileSync(path.join(shots, 'browser-results.json'), JSON.stringify({ htmlPath, results, errors, requests }, null, 2));
  }
  assert(results.every(r => r.ok), 'Equipment browser checks failed');
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
