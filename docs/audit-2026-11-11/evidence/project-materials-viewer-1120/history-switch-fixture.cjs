const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '../../../..');
const adapterRoot = path.resolve(process.argv[2] || '../codex-materials-e2e-1120');
const output = path.join(root, '.tmp/project-materials-viewer-1120/history-switch');
const origin = 'http://127.0.0.1:7300';
const sources = {
  '/viewer.js': path.join(root, 'app/project-materials-viewer-ui.js'),
  '/adapter.mjs': path.join(adapterRoot, 'app/lib/project-materials-view-adapter.mjs'),
  '/project-materials-catalog.mjs': path.join(adapterRoot, 'app/lib/project-materials-catalog.mjs'),
};
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Materials history switch fixture</title>
<style>body{font:14px system-ui;background:#181818;color:#f1efea;margin:20px;max-width:800px}button,input,select{font:inherit}
#list,#viewer{border:1px solid #555;padding:12px;min-height:100px}#list[hidden],#viewer[hidden]{display:none}</style>
<h1>Материалы</h1><button id="alpha">Alpha</button><button id="beta">Beta</button>
<label>Категория <select id="category"><option value="all">Все</option><option value="prompts">Промпты</option></select></label>
<label>Поиск <input id="query"></label><p id="status" role="status"></p><div id="list"></div><section id="viewer"></section>
<script src="/viewer.js"></script><script type="module">
import { createMaterialsViewAdapter } from '/adapter.mjs';
const $=id=>document.getElementById(id);
history.replaceState({routerProject:'alpha',section:'materials',otherField:'preserve-me'},'',location.href);
const lookupCounts={alpha:0,beta:0};const previewCalls=[];let releaseSlow=null;let slowFirst=true;
const app=createMaterialsViewAdapter({
  mountViewer:options=>VabesProjectMaterialsViewer.mount(options),
  viewerOptions:{host:$('viewer'),listHost:$('list')},
  fetchCatalog:async ({projectId})=>{
    const version=++lookupCounts[projectId];
    const item={projectId,id:'guide',category:'prompts',title:projectId+' guide',description:'',tags:[],visibility:'project',kind:'file',sourceState:'available',openId:'doc:'+projectId+':'+version};
    return {projectId,state:'ready',items:[item]};
  },
  fetchPreview:({projectId,openId})=>{
    previewCalls.push({projectId,openId});
    if(!openId.startsWith('doc:'+projectId+':'))return Promise.resolve({ok:false,status:404,error:'not-found'});
    if(projectId==='alpha'&&slowFirst){slowFirst=false;return new Promise(resolve=>{releaseSlow=()=>resolve({ok:true,kind:'text',text:'stale alpha'})})}
    return Promise.resolve({ok:true,kind:'text',text:'document '+projectId+' '+openId});
  },
  render:state=>{
    $('status').textContent=state.projectId+':'+state.status;
    $('category').value=state.category;$('query').value=state.query;
    $('list').replaceChildren();
    for(const item of state.items){const b=document.createElement('button');b.textContent=item.title;b.dataset.itemId=item.id;b.onclick=()=>void app.open(item.id);$('list').append(b)}
  },
});
function routeTo(projectId){history.replaceState({...history.state,routerProject:projectId},'',location.href);void app.selectProject(projectId)}
window.addEventListener('popstate',()=>{const projectId=history.state?.routerProject;if(projectId&&app.getState().projectId!==projectId)void app.selectProject(projectId)});
$('alpha').onclick=()=>routeTo('alpha');$('beta').onclick=()=>routeTo('beta');
$('category').onchange=e=>app.setFilters({category:e.target.value});$('query').oninput=e=>app.setFilters({query:e.target.value});
window.fixture={app,lookupCounts,previewCalls,routeTo,releaseSlow:()=>releaseSlow?.()};
void app.selectProject('alpha');
</script></html>`;

(async () => {
  const assets = Object.fromEntries(await Promise.all(Object.entries(sources).map(async ([url, file]) => [url, await fs.readFile(file)])));
  const hashes = Object.fromEntries(Object.entries(assets).map(([url, data]) => [url, createHash('sha256').update(data).digest('hex')]));
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel:'msedge', headless:true });
  const checks = [], external = [], errors = [];
  let popups = 0;
  try {
    const context = await browser.newContext({ viewport:{width:1100,height:760} });
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('popup', () => { popups++; });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) { external.push(url.origin); return route.abort(); }
      if (url.pathname === '/') return route.fulfill({ contentType:'text/html; charset=utf-8', body:html });
      if (assets[url.pathname]) return route.fulfill({ contentType:'text/javascript; charset=utf-8', body:assets[url.pathname] });
      return route.fulfill({ status:404, body:'' });
    });
    await page.goto(origin + '/', { waitUntil:'domcontentloaded' });
    await page.getByRole('button', { name:'alpha guide' }).waitFor();
    await page.locator('#category').selectOption('prompts');
    await page.locator('#query').fill('guide');
    await page.getByRole('button', { name:'alpha guide' }).click();
    await page.getByText('Открываем документ…', { exact:true }).waitFor();
    const original = await page.evaluate(() => ({...history.state}));
    assert.equal(original.routerProject, 'alpha');
    assert.equal(original.section, 'materials');
    assert.equal(original.otherField, 'preserve-me');
    assert.ok(original.vabesMaterialsViewer);
    assert.equal(await page.evaluate(() => window.fixture.app.open('guide')), false);
    assert.equal(await page.evaluate(() => window.fixture.previewCalls.length), 1);
    checks.push('one open document preserves existing router fields and rejects a second open');

    await page.locator('#beta').click();
    await page.getByText('beta:ready', { exact:true }).waitFor();
    const afterSwitch = await page.evaluate(() => ({ state:{...history.state}, app:window.fixture.app.getState(), lookup:{...window.fixture.lookupCounts} }));
    assert.equal(afterSwitch.state.vabesMaterialsViewer, undefined);
    assert.deepEqual({routerProject:afterSwitch.state.routerProject,section:afterSwitch.state.section,otherField:afterSwitch.state.otherField},
      {routerProject:'beta',section:'materials',otherField:'preserve-me'});
    assert.equal(afterSwitch.app.projectId, 'beta');
    assert.equal(afterSwitch.lookup.beta, 1);
    await page.evaluate(() => window.fixture.releaseSlow());
    await page.waitForTimeout(80);
    assert.equal(await page.getByText('stale alpha', { exact:true }).count(), 0);
    assert.equal(await page.locator('#viewer').isHidden(), true);
    await page.screenshot({ path:path.join(output, 'beta-after-switch.png') });
    checks.push('switch removes only the old owned marker and ignores stale alpha preview');

    await page.evaluate(() => history.back());
    await page.getByText('alpha:ready', { exact:true }).waitFor();
    assert.equal(await page.evaluate(() => history.state?.vabesMaterialsViewer), undefined);
    assert.equal(await page.evaluate(() => window.fixture.lookupCounts.alpha), 2);
    assert.equal(await page.locator('#viewer').isHidden(), true);
    await page.evaluate(() => history.forward());
    await page.getByText('beta:ready', { exact:true }).waitFor();
    assert.equal(await page.evaluate(() => history.state?.vabesMaterialsViewer), undefined);
    assert.equal(await page.evaluate(() => window.fixture.lookupCounts.beta), 2);
    assert.equal(await page.locator('#viewer').isHidden(), true);
    checks.push('old history replay and forward perform fresh project-scoped catalogue lookups');

    await page.locator('#category').selectOption('prompts');
    await page.locator('#query').fill('guide');
    await page.getByRole('button', { name:'beta guide' }).click();
    await page.getByText('document beta doc:beta:2', { exact:true }).waitFor();
    await page.getByRole('button', { name:'← К материалам' }).click();
    await page.getByText('beta:ready', { exact:true }).waitFor();
    assert.equal(await page.locator('#category').inputValue(), 'prompts');
    assert.equal(await page.locator('#query').inputValue(), 'guide');
    assert.equal(await page.evaluate(() => window.fixture.app.getState().projectId), 'beta');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.itemId), 'guide');
    checks.push('beta document Back restores exact beta project and filter');

    await page.locator('#alpha').click();
    await page.getByText('alpha:ready', { exact:true }).waitFor();
    assert.equal(await page.evaluate(() => window.fixture.lookupCounts.alpha), 3);
    await page.locator('#category').selectOption('prompts');
    await page.locator('#query').fill('guide');
    await page.getByRole('button', { name:'alpha guide' }).click();
    await page.getByText('document alpha doc:alpha:3', { exact:true }).waitFor();
    await page.evaluate(() => history.back());
    await page.getByText('alpha:ready', { exact:true }).waitFor();
    assert.equal(await page.locator('#category').inputValue(), 'prompts');
    assert.equal(await page.locator('#query').inputValue(), 'guide');
    assert.equal(await page.evaluate(() => window.fixture.app.getState().projectId), 'alpha');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.itemId), 'guide');
    checks.push('switching back to alpha uses its new handle and Back restores exact alpha filter');

    await page.getByRole('button', { name:'alpha guide' }).click();
    await page.getByText('document alpha doc:alpha:3', { exact:true }).waitFor();
    const newer = await page.evaluate(() => {
      history.replaceState({...history.state,vabesMaterialsViewer:'another-owner',otherField:'still-here'},'',location.href);
      window.fixture.routeTo('beta');
      return {...history.state};
    });
    await page.getByText('beta:ready', { exact:true }).waitFor();
    assert.equal(newer.vabesMaterialsViewer, 'another-owner');
    assert.equal(await page.evaluate(() => history.state?.vabesMaterialsViewer), 'another-owner');
    assert.equal(await page.evaluate(() => history.state?.otherField), 'still-here');
    assert.equal(await page.locator('#viewer').isHidden(), true);
    checks.push('old viewer destruction never removes a marker owned by another entry');

    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    assert.equal(popups, 0);
    const result = { checks, hashes, errors, external, popups,
      lookupCounts:await page.evaluate(() => ({...window.fixture.lookupCounts})),
      previewCalls:await page.evaluate(() => [...window.fixture.previewCalls]) };
    await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(`${checks.length}/${checks.length} history-switch browser checks passed`);
    for (const name of checks) console.log(`PASS ${name}`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
