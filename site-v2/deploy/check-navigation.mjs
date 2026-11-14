/* Offline browser regression check. Uses an existing Playwright installation. */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.VABES_PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const output = path.resolve(process.argv[2] || path.join(root, '../.tmp/site-mobile-nav-1110/after'));
await fs.mkdir(output, { recursive: true });
const report = { checks: [], errors: [], screenshots: [] };
const check = (name, passed) => report.checks.push({ name, passed: Boolean(passed) });
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = path.resolve(dist, '.' + pathname);
    if (!file.startsWith(dist + path.sep) && file !== dist) { res.writeHead(403); res.end(); return; }
    if ((await fs.stat(file)).isDirectory()) file = path.join(file, 'index.html');
    const data = await fs.readFile(file);
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.VABES_BROWSER_EXECUTABLE ? { executablePath: process.env.VABES_BROWSER_EXECUTABLE } : {}) });
  for (const javaScriptEnabled of [true, false]) {
    for (const lang of ['ru', 'en']) {
      for (const theme of ['dark', 'light']) {
        for (const width of [320, 390, 1440]) {
          const mobile = width <= 1080;
          const name = `${lang}/${theme}/${width}/${javaScriptEnabled ? 'js' : 'no-js'}`;
          const context = await browser.newContext({ javaScriptEnabled, viewport: { width, height: 900 }, reducedMotion: 'reduce' });
          try {
            await context.route('**/*', async route => {
              const request = route.request();
              if (new URL(request.url()).origin !== origin || request.method() !== 'GET') return route.abort();
              if (request.resourceType() === 'document') {
                const response = await route.fetch();
                const body = (await response.text()).replace('data-theme="dark"', `data-theme="${theme}"`);
                return route.fulfill({ response, body });
              }
              return route.continue();
            });
            await context.addInitScript(selectedTheme => localStorage.setItem('vabes.site.theme', selectedTheme), theme);
            const page = await context.newPage();
            page.on('pageerror', error => report.errors.push({ name, error: error.message }));
            await page.goto(origin + (lang === 'ru' ? '/ru/' : '/'), { waitUntil: 'networkidle' });
            await page.evaluate(() => document.fonts.ready);
            const menu = page.locator('#nav-links');
            const button = page.locator('[data-menu]');
            const first = menu.locator('a').first();
            check(`${name}: no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            if (!javaScriptEnabled) {
              check(`${name}: navigation available without scripts`, await menu.isVisible());
              check(`${name}: no dead menu button`, !(await button.isVisible()));
              check(`${name}: no dead theme button`, !(await page.locator('[data-theme-toggle]').isVisible()));
            } else if (mobile) {
              check(`${name}: initially collapsed`, !(await menu.isVisible()) && await button.getAttribute('aria-expanded') === 'false');
              await button.focus();
              await page.keyboard.press('Enter');
              check(`${name}: Enter opens`, await menu.isVisible() && await button.getAttribute('aria-expanded') === 'true');
              check(`${name}: first link receives focus`, await first.evaluate(node => node === document.activeElement));
              await first.focus();
              await page.keyboard.press('Escape');
              check(`${name}: Escape closes and returns focus`, !(await menu.isVisible()) && await button.getAttribute('aria-expanded') === 'false' && await button.evaluate(node => node === document.activeElement));
              if (await menu.isVisible()) await button.click();
              await button.focus();
              await page.keyboard.press('Space');
              check(`${name}: Space opens`, await menu.isVisible() && await button.getAttribute('aria-expanded') === 'true');
              await page.locator('.nav-brand').focus();
              check(`${name}: leaving menu closes disclosure`, !(await menu.isVisible()) && await button.getAttribute('aria-expanded') === 'false');
              if (await menu.isVisible()) await button.click();
              await button.click();
              await page.mouse.click(5, 850);
              check(`${name}: outside click closes`, !(await menu.isVisible()) && await button.getAttribute('aria-expanded') === 'false');
              if (await menu.isVisible()) await button.click();
              await button.click();
              await page.setViewportSize({ width: 1440, height: 900 });
              await page.waitForFunction(() => !matchMedia('(max-width:1080px)').matches);
              await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
              check(`${name}: desktop resize clears toggle state`, await menu.isVisible() && await button.getAttribute('aria-expanded') === 'false');
              await page.setViewportSize({ width, height: 900 });
              await page.waitForFunction(() => matchMedia('(max-width:1080px)').matches);
              await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
              check(`${name}: mobile resize closes and preserves visible focus`, !(await menu.isVisible()) && await button.getAttribute('aria-expanded') === 'false' && await button.evaluate(node => node === document.activeElement));
              if (await menu.isVisible()) await button.click();
              await button.click();
              await page.setViewportSize({ width, height: 360 });
              const bounds = await menu.boundingBox();
              check(`${name}: short viewport keeps menu within screen`, bounds && bounds.y >= 0 && bounds.y + bounds.height <= 360);
              await page.setViewportSize({ width, height: 900 });
            } else {
              check(`${name}: desktop links visible`, await menu.isVisible());
              check(`${name}: desktop burger hidden`, !(await button.isVisible()));
            }
            if (theme === 'dark' && (width === 390 || width === 1440)) {
              const filename = `${lang}-${width}-${javaScriptEnabled ? 'js' : 'no-js'}.png`;
              await page.screenshot({ path: path.join(output, filename) });
              report.screenshots.push(filename);
            }
            if (await first.isVisible()) {
              const expected = new URL(await first.getAttribute('href'), origin).href;
              await first.click();
              await page.waitForURL(expected);
              check(`${name}: menu link navigates`, page.url() === expected);
              if (javaScriptEnabled && mobile) check(`${name}: destination menu collapsed`, !(await page.locator('#nav-links').isVisible()));
            }
          } finally { await context.close(); }
        }
      }
    }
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
