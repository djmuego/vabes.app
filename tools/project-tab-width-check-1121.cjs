const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { createRequire } = require('node:module');
const { freemem } = require('node:os');
const path = require('node:path');

const origin = 'http://127.0.0.1:17862';
const expected = 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad';
const tabs = '.ppl-shell--nav-v2 [data-project-nav-v2-section]';
const sections = ['overview', 'plan', 'work', 'acceptance', 'materials'];
const longLabels = [
  'Обзор состояния проекта и ближайшие решения',
  'План реализации и зависимости модулей',
  'Работа команды и выполнение активных циклов',
  'Приёмка результатов и проверка выпусков',
  'Материалы проекта и рабочая документация',
];

async function check(browser, width, long) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    return url.origin === origin && ['GET', 'HEAD'].includes(request.method())
      ? route.continue()
      : route.abort();
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const response = await page.goto(origin + '/open');
    assert.equal(response.status(), 200);
    await page.locator(tabs).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const buttons = page.locator(tabs);
    assert.deepEqual(await buttons.evaluateAll(items => items.map(el => el.dataset.projectNavV2Section)), sections);

    if (long) {
      await buttons.evaluateAll((items, labels) => {
        items.forEach((item, index) => { item.textContent = labels[index]; });
      }, longLabels);
    }
    const geometry = await buttons.evaluateAll(items => {
      const strip = items[0].closest('.ppl-nav-v2-tabs');
      return {
        tops: items.map(el => el.getBoundingClientRect().top),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        stripOverflow: strip.scrollWidth - strip.clientWidth,
      };
    });
    assert.ok(geometry.tops.every(top => Math.abs(top - geometry.tops[0]) < 2), 'tabs remain in one row');
    assert.ok(geometry.overflow <= 1, 'no outer horizontal overflow');
    if (!long) assert.ok(geometry.stripOverflow <= 1, 'normal labels fit without scrolling');

    await buttons.first().focus();
    for (let index = 0; index < sections.length; index++) {
      const button = buttons.nth(index);
      if (index > 0) await page.keyboard.press('ArrowRight');
      assert.ok(await button.evaluate(el => el === document.activeElement), 'ArrowRight moves tab focus');
      assert.ok(await button.evaluate(el => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        const strip = el.closest('.ppl-nav-v2-tabs').getBoundingClientRect();
        const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
        return left >= Math.max(0, strip.left) - 1 &&
          right <= Math.min(window.innerWidth, strip.right) + 1 && el.contains(hit);
      }), 'focused tab is fully visible and hit-testable');
    }

    const module = '#project:vabes:module-card:navigation';
    const readContext = () => page.evaluate(() => ({
      project: PROJECT_FOCUS_KEY,
      module: PROJECT_MODULE_ID,
      filter: PROJECT_PLAN_FILTER,
    }));
    const expectedContext = { project: 'vabes', module: 'navigation', filter: 'today' };
    await buttons.first().focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.locator('[data-plan-filter="today"]').click();
    await page.locator('[data-plan-module="navigation"]').click();
    const moduleCard = page.locator('.ppl-workspace-panel[data-project-part="module-card"]');
    await moduleCard.waitFor();
    assert.equal(new URL(page.url()).hash, module);
    assert.deepEqual(await readContext(), expectedContext);
    await page.locator(tabs + '[data-project-nav-v2-section="overview"]').click();
    await page.locator('.ppl-workspace-panel[data-project-part="overview"]').waitFor();
    await page.goBack();
    await moduleCard.waitFor();
    assert.equal(new URL(page.url()).hash, module);
    assert.deepEqual(await readContext(), expectedContext);
    await page.reload();
    await moduleCard.waitFor();
    assert.equal(new URL(page.url()).hash, module);
    assert.deepEqual(await readContext(), expectedContext);
    return { width, long, ...geometry, restored: await readContext() };
  } finally {
    await context.close();
  }
}

async function main() {
  const freeGiB = freemem() / 2 ** 30;
  if (freeGiB < 4) {
    console.log(JSON.stringify({ status: 'NOT_RUN', freeGiB, minimumGiB: 4 }));
    process.exitCode = 2;
    return;
  }
  const response = await fetch(origin + '/', { signal: AbortSignal.timeout(5000), redirect: 'error' });
  assert.equal(response.status, 200);
  assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'), expected);
  const { chromium } = createRequire(path.resolve(__dirname,
    '../.worktrees/codex-project-interior-1119/tools/project-nav-preview-1121/check.cjs'))('playwright');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [820, 1366]) {
      for (const long of [false, true]) console.log(JSON.stringify(await check(browser, width, long)));
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
