const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const { freemem } = require('node:os');
const path = require('node:path');

const origin = 'http://127.0.0.1:17862';
const expected = 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad';
const worktree = path.resolve(__dirname, '../.worktrees/codex-project-interior-1119');
const htmlPath = path.join(worktree, '.tmp/project-nav-windows-preview-1121/candidate/payload/app/index.html');
const rail = ['navHome', 'navHub', 'startAll', 'stopAll', 'repBtn', 'headerSettingsToggle', 'headerProfileBtn'];
const header = ['brandHome', 'bell', 'headerPowerBtn'];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function tabTo(page, id) {
  for (let step = 0; step < 100; step++) {
    if (await page.evaluate(target => document.activeElement?.id === target, id)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(id + ' is unreachable by Tab');
}

async function reachable(page, ids, viewport) {
  const { width, height } = viewport;
  const geometry = await page.evaluate(targets => {
    const items = targets.map(id => {
      const el = document.getElementById(id);
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      return { id, left, right, top, bottom, width, height, hit: el.contains(hit) };
    });
    return { items, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  }, ids);
  assert.ok(geometry.overflow <= 1, width + ' px: page must not overflow horizontally');
  for (const item of geometry.items) {
    assert.ok(item.width > 0 && item.height > 0 && item.left >= -1 && item.right <= width + 1 &&
      item.top >= -1 && item.bottom <= height + 1 && item.hit, JSON.stringify({ width, ...item }));
  }
  for (const id of ids) await tabTo(page, id);
  return geometry;
}

async function check(browser, viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    await context.route('**/*', route => {
      const req = route.request();
      return new URL(req.url()).origin === origin && ['GET', 'HEAD'].includes(req.method())
        ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(origin + '/#home');
    const project = page.locator('#s-project [data-project-select="vabes"]').first();
    await project.waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => SEC === 'project' && !PROJECT_FOCUS_KEY));
    const card = await project.boundingBox();
    assert.ok(card && card.y >= 0 && card.y + card.height <= viewport.height, 'first project fits in initial view');

    const menu = viewport.width < 768 ? 'mobileMenu' : 'desktopRailToggle';
    const before = await reachable(page, [menu, ...header], viewport);
    await tabTo(page, menu);
    await page.keyboard.press('Enter');
    await page.waitForFunction(id => document.getElementById(id)?.getAttribute('aria-expanded') === 'true', menu);
    const opened = await reachable(page, rail, viewport);
    await tabTo(page, menu);
    await page.keyboard.press('Enter');
    await page.waitForFunction(id => document.getElementById(id)?.getAttribute('aria-expanded') === 'false', menu);
    return { viewport, route: await page.evaluate(() => location.hash), card, before, opened };
  } finally {
    await context.close();
  }
}

async function main() {
  const html = fs.readFileSync(htmlPath);
  assert.equal(hash(html), expected);
  for (const id of [...rail, ...header, 'desktopRailToggle', 'mobileMenu']) {
    const tag = html.toString('utf8').match(new RegExp('<(?:a|button)\\b[^>]*\\bid="' + id + '"[^>]*>'))?.[0];
    assert.ok(tag && /(?:aria-label|title)="[^"]+"/.test(tag), id + ' must be a native control with label metadata in the pinned shell');
  }
  const freeGiB = freemem() / 2 ** 30;
  console.log(JSON.stringify({ htmlSha256: expected, markup: 'PASS', freeGiB }));
  if (freeGiB < 4) {
    console.log(JSON.stringify({ browser: 'NOT_RUN', minimumGiB: 4 }));
    process.exitCode = 2;
    return;
  }
  const served = await fetch(origin + '/', { signal: AbortSignal.timeout(5000), redirect: 'error' });
  assert.equal(served.status, 200);
  assert.equal(hash(Buffer.from(await served.arrayBuffer())), expected);
  const { chromium } = createRequire(path.join(worktree, 'tools/project-nav-preview-1121/check.cjs'))('playwright');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      console.log(JSON.stringify(await check(browser, viewport)));
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
