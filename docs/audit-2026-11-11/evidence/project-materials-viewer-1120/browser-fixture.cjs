const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '../../../..');
const output = path.join(root, '.tmp/project-materials-viewer-1120/browser');
const origin = 'http://127.0.0.1:7299';
const modulePath = path.join(root, 'app/project-materials-viewer-ui.js');
const checks = [];
const requests = [];
const external = [];
const errors = [];
let popups = 0;
let browser;

const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Materials viewer fixture</title>
<style>body{font:14px system-ui;background:#181818;color:#f1efea;margin:24px;max-width:700px}
button,input,select{font:inherit}button{cursor:pointer}#list{height:160px;overflow:auto;border:1px solid #555;padding:12px}
#viewer{border:1px solid #777;padding:16px;min-height:120px}#viewer[hidden],#list[hidden]{display:none}
header{display:flex;gap:16px;align-items:center}pre{white-space:pre-wrap}</style>
<h1>Материалы · Alpha</h1><div id="list"><label>Категория <select id="category"><option value="prompts">Промпты</option><option value="skills">Навыки</option></select></label>
<label>Поиск <input id="query" value="guide"></label><p>Документы проекта Alpha</p>
<button data-open="doc:guide" data-title="guide.md">guide.md</button>
<button data-open="doc:notes" data-title="notes.txt">notes.txt</button>
<button data-open="doc:missing" data-title="missing.md">missing.md</button>
<button data-open="doc:foreign" data-title="foreign.md">foreign.md</button>
<button data-open="doc:markup" data-title="markup.md">markup.md</button>
<button data-open="doc:beta" data-project="beta" data-title="beta.md">beta.md</button>
${Array.from({ length: 16 }, (_, i) => `<p>Fixture row ${i}</p>`).join('')}
</div><section id="viewer"></section><script src="/project-materials-viewer-ui.js"></script>
<script>
  const list = document.querySelector('#list');
  const returns = [];
  const controller = VabesProjectMaterialsViewer.mount({
    host:document.querySelector('#viewer'), listHost:list, language:'ru',
    captureContext:()=>({projectId:'alpha',section:'materials',category:document.querySelector('#category').value,
      query:document.querySelector('#query').value}),
    restoreContext:ctx=>{document.querySelector('#category').value=ctx.category;
      document.querySelector('#query').value=ctx.query;returns.push(ctx);},
    fetchPreview:async ({projectId,openId,signal})=>{
      const url='/api/project-materials/open?'+new URLSearchParams({project:projectId,id:openId});
      const response=await fetch(url,{signal,headers:{'x-loops-token':'fixture-token'},cache:'no-store'});
      return {...await response.json(),status:response.status};
    },
  });
  document.querySelectorAll('[data-open]').forEach(button=>button.addEventListener('click',()=>{
    void controller.open({projectId:'alpha',item:{title:button.dataset.title,
      projectId:button.dataset.project||'alpha',open:{kind:'file',id:button.dataset.open}}});
  }));
  window.fixture={controller,returns};
</script></html>`;

async function run() {
  await fs.mkdir(output, { recursive: true });
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 950, height: 700 } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('popup', () => { popups++; });
  page.setDefaultTimeout(8000);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) { external.push(url.origin); return route.abort(); }
    if (url.pathname === '/') return route.fulfill({ contentType:'text/html; charset=utf-8', body:html });
    if (url.pathname === '/project-materials-viewer-ui.js') return route.fulfill({ contentType:'text/javascript; charset=utf-8', body:await fs.readFile(modulePath, 'utf8') });
    if (url.pathname === '/api/project-materials/open') {
      requests.push({ project:url.searchParams.get('project'), id:url.searchParams.get('id'), path:url.searchParams.get('path') });
      if (url.searchParams.get('project') !== 'alpha') return route.fulfill({ status:403, json:{ok:false,error:'forbidden'} });
      const id = url.searchParams.get('id');
      if (id === 'doc:guide') return route.fulfill({ json:{ok:true,kind:'text',text:'# Alpha guide\n'} });
      if (id === 'doc:notes') return route.fulfill({ json:{ok:true,kind:'text',text:'Alpha notes\n'} });
      if (id === 'doc:markup') return route.fulfill({ json:{ok:true,kind:'text',text:'<script>window.fixtureInjected=true</script>'} });
      return route.fulfill({ status:404, json:{ok:false,error:'not-found'} });
    }
    return route.fulfill({ status:404, body:'' });
  });
  await page.goto(origin + '/', { waitUntil:'domcontentloaded' });
  await page.waitForFunction(() => !!window.fixture?.controller);
  await page.locator('#list').evaluate(el => { el.scrollTop = 96; });
  const scrollBefore = await page.locator('#list').evaluate(el => el.scrollTop);
  assert.ok(scrollBefore > 0);

  await page.locator('[data-open="doc:guide"]').evaluate(el => { el.focus({ preventScroll:true }); el.click(); });
  await page.locator('#viewer pre').waitFor();
  assert.equal(await page.locator('#viewer pre').textContent(), '# Alpha guide\n');
  assert.equal(await page.locator('#list').isHidden(), true);
  assert.equal(await page.evaluate(() => history.state?.vabesMaterialsViewer?.startsWith('materials-')), true);
  await page.screenshot({ path:path.join(output, 'markdown-open.png') });
  checks.push('Markdown opens in the same project page');
  await page.evaluate(() => {
    document.querySelector('#category').value = 'skills';
    document.querySelector('#query').value = 'changed';
    document.querySelector('#list').scrollTop = 0;
    history.back();
  });
  await page.locator('#list').waitFor({ state:'visible' });
  assert.equal(await page.locator('#category').inputValue(), 'prompts');
  assert.equal(await page.locator('#query').inputValue(), 'guide');
  assert.equal(await page.locator('#list').evaluate(el => el.scrollTop), scrollBefore);
  assert.equal(await page.locator('[data-open="doc:guide"]').evaluate(el => document.activeElement === el), true);
  assert.equal(await page.evaluate(() => window.fixture.returns.at(-1).projectId), 'alpha');
  await page.screenshot({ path:path.join(output, 'back-materials.png') });
  checks.push('browser Back restores project, Materials filter, scroll and focus');

  await page.locator('[data-open="doc:notes"]').click();
  await page.locator('#viewer pre').waitFor();
  assert.equal(await page.locator('#viewer pre').textContent(), 'Alpha notes\n');
  await page.locator('.project-materials-viewer-back').click();
  await page.locator('#list').waitFor({ state:'visible' });
  checks.push('plain text opens and in-view Back returns to Materials');

  for (const id of ['doc:missing', 'doc:foreign']) {
    await page.locator(`[data-open="${id}"]`).click();
    await page.locator('#viewer [role="status"]').getByText('Файл больше недоступен. Вернитесь к материалам и обновите список.').waitFor();
    assert.equal(await page.evaluate(() => window.fixture.returns.at(-1).projectId), 'alpha');
    await page.locator('.project-materials-viewer-back').click();
    await page.locator('#list').waitFor({ state:'visible' });
  }
  checks.push('missing and foreign handles fail within alpha and return to its filter');
  const countBefore = requests.length;
  await page.locator('[data-open="doc:beta"]').click();
  await page.locator('#viewer [role="status"]').getByText('Файл больше недоступен. Вернитесь к материалам и обновите список.').waitFor();
  assert.equal(requests.length, countBefore);
  await page.locator('.project-materials-viewer-back').click();
  await page.locator('#list').waitFor({ state:'visible' });
  checks.push('mismatched client item is refused before requesting preview');

  await page.locator('[data-open="doc:markup"]').click();
  await page.locator('#viewer pre').waitFor();
  assert.equal(await page.locator('#viewer pre').textContent(), '<script>window.fixtureInjected=true</script>');
  assert.equal(await page.evaluate(() => window.fixtureInjected), undefined);
  await page.keyboard.press('Escape');
  await page.locator('#list').waitFor({ state:'visible' });
  checks.push('document text cannot execute markup and Escape returns to Materials');

  assert.equal(popups, 0);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  assert.ok(requests.every(request => request.project === 'alpha' && request.path === null && /^doc:/.test(request.id)));
  checks.push('no popup, external request or raw file path');
  const result = { checks, requests, popups, external, errors, scrollBefore, modulePath };
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(`${checks.length}/${checks.length} offline browser checks passed`);
  for (const name of checks) console.log(`PASS ${name}`);
}

run().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => { if (browser) await browser.close(); });
