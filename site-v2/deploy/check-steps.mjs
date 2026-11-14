/* Isolated browser regression check for the homepage idea steps. */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.VABES_PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const output = path.resolve(process.argv[2] || path.join(root, '../.tmp/site-idea-steps-1110/final'));
await fs.mkdir(output, { recursive: true });
const report = { checks: [], errors: [], screenshots: [] };
const check = (name, passed) => report.checks.push({ name, passed: Boolean(passed) });
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = http.createServer(async (req, res) => {
  try {
    let file = path.resolve(dist, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (file !== dist && !file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return; }
    if ((await fs.stat(file)).isDirectory()) file = path.join(file, 'index.html');
    const data = await fs.readFile(file);
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.VABES_BROWSER_EXECUTABLE ? { executablePath: process.env.VABES_BROWSER_EXECUTABLE } : {}) });
  for (const javaScriptEnabled of [true, false]) for (const lang of ['ru', 'en']) for (const theme of ['dark', 'light']) for (const width of [320, 390, 1440]) {
    const name = `${lang}/${theme}/${width}/${javaScriptEnabled ? 'js' : 'no-js'}`;
    const initialMotion = theme === 'light' ? 'reduce' : 'no-preference';
    const context = await browser.newContext({ javaScriptEnabled, viewport: { width, height: 1000 }, reducedMotion: initialMotion });
    try {
      await context.route('**/*', async route => {
        const request = route.request();
        if (new URL(request.url()).origin !== origin || request.method() !== 'GET') return route.abort();
        if (request.resourceType() === 'document') {
          const response = await route.fetch();
          return route.fulfill({ response, body: (await response.text()).replace('data-theme="dark"', `data-theme="${theme}"`) });
        }
        return route.continue();
      });
      await context.addInitScript(selectedTheme => localStorage.setItem('vabes.site.theme', selectedTheme), theme);
      const page = await context.newPage();
      page.on('pageerror', error => report.errors.push({ name, error: error.message }));
      await page.goto(origin + (lang === 'ru' ? '/ru/' : '/'), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const steps = page.locator('[data-steps]');
      await steps.scrollIntoViewIfNeeded();
      const buttons = steps.locator('[data-step-select]');
      const state = () => steps.evaluate(list => [...list.children].map(li => {
        const button = li.querySelector('[data-step-select]');
        const paragraph = li.querySelector('p');
        return {
          expanded: button?.getAttribute('aria-expanded'),
          hidden: paragraph.hidden,
          readable: paragraph.getBoundingClientRect().height > 0 && getComputedStyle(paragraph).opacity === '1',
          active: li.classList.contains('is-active'),
          validTarget: Boolean(button && button.getAttribute('aria-controls') === paragraph.id && document.getElementById(paragraph.id) === paragraph)
        };
      }));
      const selected = async index => (await state()).every((item, i) => item.validTarget && item.expanded === String(i === index) && item.hidden === (i !== index) && item.active === (i === index));
      check(`${name}: three steps`, await steps.locator('li').count() === 3);
      check(`${name}: no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      check(`${name}: requested theme`, await page.locator('html').getAttribute('data-theme') === theme);
      check(`${name}: motion preference at load`, await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches) === (initialMotion === 'reduce'));
      if (!javaScriptEnabled) {
        check(`${name}: all descriptions readable`, (await state()).every(item => item.readable && !item.hidden));
        check(`${name}: no dead controls`, await buttons.evaluateAll(nodes => nodes.every(node => node.hidden)));
      } else {
        const controlsExist = await buttons.count() === 3;
        check(`${name}: native buttons instead of focusable list items`, controlsExist && await buttons.evaluateAll(nodes => nodes.every(node => node.tagName === 'BUTTON')) && await steps.locator('li[tabindex]').count() === 0);
        if (controlsExist) {
          check(`${name}: initial disclosure state`, await selected(0));
          for (const [index, key] of [[1, 'Enter'], [2, 'Space'], [0, 'Enter']]) {
            await buttons.nth(index).focus();
            await page.keyboard.press(key);
            check(`${name}: ${key} opens step ${index + 1} without moving focus`, await selected(index) && await buttons.nth(index).evaluate(node => node === document.activeElement));
          }
          await page.keyboard.press('Enter');
          check(`${name}: current disclosure can close`, await selected(-1) && await page.locator('[data-steps-art]').getAttribute('data-active') === null);
          await buttons.nth(1).click();
          check(`${name}: pointer opens a step`, await selected(1) && await page.locator('[data-steps-art]').getAttribute('data-active') === '1');
        }
        if (width === 390 && theme === 'dark') {
          const before = await state();
          await page.waitForTimeout(4600);
          check(`${name}: reading does not auto-advance after former interval`, JSON.stringify(await state()) === JSON.stringify(before));
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.waitForTimeout(4600);
          check(`${name}: changing motion preference preserves selected text`, JSON.stringify(await state()) === JSON.stringify(before));
          await page.emulateMedia({ reducedMotion: 'no-preference' });
        }
        if (width < 1080) {
          const burger = page.locator('[data-menu]');
          await burger.click();
          await page.keyboard.press('Escape');
          check(`${name}: completed mobile navigation still works`, await burger.getAttribute('aria-expanded') === 'false' && await burger.evaluate(node => node === document.activeElement));
          await steps.scrollIntoViewIfNeeded();
        }
      }
      if (width !== 320) {
        await page.waitForTimeout(500);
        const filename = `${lang}-${theme}-${width}-${javaScriptEnabled ? 'js' : 'no-js'}.png`;
        await page.screenshot({ path: path.join(output, filename) });
        report.screenshots.push(filename);
      }
    } finally { await context.close(); }
  }
} catch (error) { report.errors.push({ fatal: error.stack || String(error) }); }
finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
report.passed = report.checks.filter(item => item.passed).length;
report.failed = report.checks.filter(item => !item.passed).length;
await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ passed: report.passed, failed: report.failed, errors: report.errors, failures: report.checks.filter(item => !item.passed).map(item => item.name) }, null, 2));
if (report.failed || report.errors.length) process.exitCode = 1;
