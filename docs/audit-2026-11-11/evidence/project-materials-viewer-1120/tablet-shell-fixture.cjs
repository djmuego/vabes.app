const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { Readable } = require('node:stream');
const { pathToFileURL } = require('node:url');
const { chromium } = require('C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '../../../..');
const uiRoot = path.resolve(process.argv[2] || '../codex-project-interior-1119');
const materialsRoot = path.resolve(process.argv[3] || '../codex-materials-e2e-1120');
const staged = path.join(uiRoot, '.tmp/project-composition-1120/tablet-report/verified-v2/index.html');
const expectedHtmlHash = '2050d96759c3cbeda06fb1e49c709931a4d39c0d033160430ac3d8bd77ee86ce';
const htmlBytes = fs.readFileSync(staged);
const htmlHash = createHash('sha256').update(htmlBytes).digest('hex');
assert.equal(htmlHash, expectedHtmlHash, 'tablet UI artifact changed; review the new exact candidate first');
const html = htmlBytes.toString('utf8').replace('__TOKEN__', 'fixture-token');
const origin = 'http://127.0.0.1:7301';
const output = path.join(root, '.tmp/project-materials-viewer-1120/tablet-shell');
const fixtureRoot = path.join(output, `roots-${randomUUID()}`);
const roots = { vabes:path.join(fixtureRoot, 'vabes'), katusha:path.join(fixtureRoot, 'katusha') };
const assets = {
  '/project-materials-viewer-ui.js':path.join(root, 'app/project-materials-viewer-ui.js'),
  '/lib/project-materials-view-adapter.mjs':path.join(materialsRoot, 'app/lib/project-materials-view-adapter.mjs'),
  '/lib/project-materials-catalog.mjs':path.join(materialsRoot, 'app/lib/project-materials-catalog.mjs'),
};
const plan = project => {
  const mod = `mod-${project}`;
  const row = { id:mod, title:'Fixture module', group:'core', weight:'M', written:40, verified:20, slices:[`TASK-${project}`], docs:[] };
  return { state:'ok', modules:[row], groups:[{id:'core',title:'Fixture',modules:[row]}], totals:{written:40,verified:20}, changes:[], history:[] };
};
const projects = Object.entries(roots).map(([key, folder]) => ({ key, name:key === 'vabes' ? 'Vabes' : 'Katusha Help', folder, cycles:[] }));
const status = { version:'fixture', started:'2026-11-20T00:00:00Z',
  projectRegistry:{ projects, providers:[], capabilities:{} },
  projects:projects.map(project => ({key:project.key,name:project.name,ageMin:3,status:{goal:'Fixture goal',tasks:{[`TASK-${project.key}`]:'Fixture task'}}})),
  lanes:[], summary:{working:0,unitsToday:0,releasesToday:0,blockedToday:0}, decisions:[], attention:[], feed:[], power:[],
  machine:{cpu:9,ramFreeGB:10,ramTotalGB:32,slots:[]} };

const overlay = `
<section id="fixtureMaterials" style="position:fixed;right:8px;bottom:8px;width:min(340px,46vw);max-height:48vh;overflow:auto;z-index:30;background:#202020;border:1px solid #777;padding:10px;color:#eee">
<strong>Материалы · проверка</strong><label>Категория <select id="fixtureCategory"><option value="all">Все</option><option value="prompts">Промпты</option></select></label>
<label>Поиск <input id="fixtureQuery"></label><p id="fixtureStatus" role="status"></p><div id="fixtureList"></div><div id="fixtureViewer"></div></section>`;

async function main() {
  await fsp.mkdir(path.join(roots.vabes, 'knowledge/prompts'), { recursive:true });
  await fsp.mkdir(path.join(roots.katusha, 'knowledge/prompts'), { recursive:true });
  await fsp.writeFile(path.join(roots.vabes, 'knowledge/prompts/guide.md'), '# Vabes guide\n');
  await fsp.writeFile(path.join(roots.katusha, 'knowledge/prompts/guide.md'), '# Katusha guide\n');
  const { loadProjectMaterials } = await import(pathToFileURL(path.join(materialsRoot, 'app/lib/project-materials-source.mjs')));
  const { listMcpWorkspaceFiles } = await import(pathToFileURL(path.join(root, 'app/lib/project-workspace-file-guard.mjs')));
  const { handleChatFiles } = await import(pathToFileURL(path.join(root, 'app/lib/chats-files.mjs')));
  const hashes = Object.fromEntries(Object.entries(assets).map(([url, file]) => [url, createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
  const requests = [], blocked = [], errors = [];
  let popups = 0;
  async function catalog(project) {
    if (!Object.hasOwn(roots, project)) return null;
    return loadProjectMaterials({ requestProject:project,
      scope:{authorized:true,role:'project',projectId:project,workspaceRoot:roots[project]},
      listWorkspaceFiles:listMcpWorkspaceFiles });
  }
  async function authorizedPreview(project, openId) {
    const current = await catalog(project);
    const ref = current?.references.get(openId);
    if (!ref || ref.projectId !== project) return {status:404,data:{ok:false,error:'not-found'}};
    const req = Readable.from([]);
    req.method = 'GET';
    req.url = '/api/chat-files?' + new URLSearchParams({project,path:ref.path,view:'preview'});
    req.headers = {host:'127.0.0.1:7301','x-loops-token':'fixture-token'};
    let code = 500, body = '';
    const res = {headersSent:false,writeHead(status){code=status;this.headersSent=true},end(value){body=String(value??'')}};
    await handleChatFiles(req,res,{token:'fixture-token',projects:Object.fromEntries(Object.entries(roots).map(([key,folder])=>[key,{folder}]))});
    return {status:code,data:JSON.parse(body)};
  }
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const result = {candidate:'48f3fe07b2e9b1a197fa2aa5d9fb2ddc90ce6fa8',htmlHash,hashes,widths:[],contractBlockers:[],requests,blocked,errors};
  try {
    for (const width of [768,820]) {
      const context = await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce'});
      await context.addInitScript(() => {localStorage.setItem('tb6.ui.projectNavV2','1');localStorage.setItem('tb6.bell','0')});
      const page = await context.newPage();
      page.setDefaultTimeout(9000);
      context.on('page', () => { popups++; });
      page.on('pageerror', error => errors.push({width,error:error.message}));
      await page.route('**/*', async route => {
        const req=route.request(), url=new URL(req.url());
        if (url.origin !== origin) { blocked.push({width,origin:url.origin,path:url.pathname}); return route.abort(); }
        if (url.pathname === '/') return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
        if (url.pathname === '/api/status') return route.fulfill({json:status});
        if (url.pathname === '/api/plan') return route.fulfill({json:plan(url.searchParams.get('project') || 'vabes')});
        if (url.pathname === '/report') return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><title>Fixture report</title><h1>Fixture report</h1>'});
        if (url.pathname === '/api/materials/catalog') {
          const project=url.searchParams.get('project');
          requests.push({kind:'catalog',project});
          if (req.headers()['x-loops-token'] !== 'fixture-token') return route.fulfill({status:403,json:{ok:false,error:'forbidden'}});
          const current=await catalog(project);
          return route.fulfill(current ? {json:current.snapshot} : {status:404,json:{ok:false,error:'unknown-project'}});
        }
        if (url.pathname === '/api/materials/open') {
          const project=url.searchParams.get('project'), id=url.searchParams.get('id');
          requests.push({kind:'open',project,id,rawPath:url.searchParams.get('path')});
          if (req.headers()['x-loops-token'] !== 'fixture-token') return route.fulfill({status:403,json:{ok:false,error:'forbidden'}});
          const response=await authorizedPreview(project,id);
          return route.fulfill({status:response.status,json:response.data});
        }
        if (url.pathname === '/api/owl' && req.method()==='POST') {
          const data=req.postDataJSON();
          if (data.op==='status') return route.fulfill({json:{owl:{workspace:{projectsRoot:'D:\\fixture',available:true}}}});
        }
        if (url.pathname === '/api/planning-chat-state' && req.method()==='POST') return route.fulfill({json:{}});
        if (url.pathname.startsWith('/api/')) return route.fulfill(req.method()==='GET' ? {json:{}} : {status:403,json:{}});
        if (assets[url.pathname]) return route.fulfill({contentType:'text/javascript; charset=utf-8',body:fs.readFileSync(assets[url.pathname])});
        const file=path.resolve(uiRoot,'app',url.pathname.slice(1));
        if (file.startsWith(path.resolve(uiRoot,'app')+path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() && /\.(?:js|mjs|css)$/.test(file))
          return route.fulfill({path:file,contentType:url.pathname.endsWith('.css')?'text/css':'text/javascript'});
        return route.fulfill({status:404,body:''});
      });
      const checks=[];
      try {
        await page.goto(origin+'/#project:vabes:modules',{waitUntil:'domcontentloaded'});
        await page.locator('.ppl-shell--nav-v2[data-project-key="vabes"]').waitFor({timeout:15000});
        await page.locator('[data-plan-filter="today"]').click();
        await page.locator('[data-plan-module="mod-vabes"]').first().click();
        await page.locator('.ppl-workspace-panel[data-project-part="module-card"]').waitFor();
        const initial=await page.evaluate(()=>({project:PROJECT_FOCUS_KEY,module:PROJECT_MODULE_ID,filter:PROJECT_PLAN_FILTER}));
        assert.deepEqual(initial,{project:'vabes',module:'mod-vabes',filter:'today'});
        await page.locator('[data-project-nav-v2-section="materials"]').click();
        await page.locator('.ppl-shell--nav-v2[data-project-key="vabes"]').waitFor();
        const materialsContext=await page.evaluate(()=>({project:PROJECT_FOCUS_KEY,module:PROJECT_MODULE_ID,filter:PROJECT_PLAN_FILTER}));
        if (materialsContext.module !== initial.module) result.contractBlockers.push({width,stage:'module-card to Materials',
          expected:initial,actual:materialsContext,owner:'project navigation'});
        await page.addScriptTag({url:'/project-materials-viewer-ui.js'});
        await page.evaluate(async markup => {
          const {createMaterialsViewAdapter}=await import('/lib/project-materials-view-adapter.mjs');
          document.body.insertAdjacentHTML('beforeend',markup);
          const $=id=>document.getElementById(id);
          const app=createMaterialsViewAdapter({
            mountViewer:options=>VabesProjectMaterialsViewer.mount(options),
            viewerOptions:{host:$('fixtureViewer'),listHost:$('fixtureList')},
            fetchCatalog:async ({projectId,signal})=>{
              const response=await fetch('/api/materials/catalog?'+new URLSearchParams({project:projectId}),{signal,headers:{'x-loops-token':'fixture-token'}});
              if(!response.ok)throw Error('catalog-unavailable');return response.json();
            },
            fetchPreview:async ({projectId,openId,signal})=>{
              const response=await fetch('/api/materials/open?'+new URLSearchParams({project:projectId,id:openId}),{signal,headers:{'x-loops-token':'fixture-token'}});
              return {...await response.json(),status:response.status};
            },
            render:s=>{$('fixtureStatus').textContent=s.projectId+':'+s.status;$('fixtureCategory').value=s.category;$('fixtureQuery').value=s.query;
              $('fixtureList').replaceChildren();for(const item of s.items){const button=document.createElement('button');button.textContent=item.title;
                button.dataset.materialItem=item.id;button.onclick=()=>void app.open(item.id);$('fixtureList').append(button)}},
          });
          $('fixtureCategory').onchange=e=>app.setFilters({category:e.target.value});
          $('fixtureQuery').oninput=e=>app.setFilters({query:e.target.value});
          window.materialsFixture={app};await app.selectProject(PROJECT_FOCUS_KEY);
        },overlay);
        await page.getByText('vabes:ready',{exact:true}).waitFor();
        await page.locator('#fixtureCategory').selectOption('prompts');
        await page.locator('#fixtureQuery').fill('guide');
        const handle=await page.evaluate(()=>window.materialsFixture.app.getState().items[0]?.open?.id);
        assert.match(handle,/^doc:[a-f0-9]{64}$/);
        await page.locator('[data-material-item]').click();
        await page.locator('#fixtureViewer pre').getByText('# Vabes guide').waitFor();
        assert.equal(await page.evaluate(()=>history.state?.vabesMaterialsViewer?.startsWith('materials-')),true);
        await page.screenshot({path:path.join(output,`tablet-open-${width}.png`)});
        await page.locator('#fixtureViewer .project-materials-viewer-back').click();
        await page.locator('#fixtureList').waitFor({state:'visible'});
        const afterDocument=await page.evaluate(()=>({project:PROJECT_FOCUS_KEY,module:PROJECT_MODULE_ID,filter:PROJECT_PLAN_FILTER,
          category:document.querySelector('#fixtureCategory').value,query:document.querySelector('#fixtureQuery').value}));
        assert.deepEqual(afterDocument,{...materialsContext,category:'prompts',query:'guide'});
        checks.push('authorized document opens in-page and Back retains its current project/filter');
        await page.locator('#projectReportBtn').click();
        await page.locator('#vabesReportView').waitFor({state:'visible'});
        await page.locator('#vabesReportView').frameLocator('iframe').getByRole('heading',{name:'Fixture report'}).waitFor();
        assert.equal(popups,0);
        await page.locator('#vabesReportView').getByRole('button',{name:'Назад'}).click();
        await page.locator('#vabesReportView').waitFor({state:'hidden'});
        const afterReport=await page.evaluate(()=>({project:PROJECT_FOCUS_KEY,module:PROJECT_MODULE_ID,filter:PROJECT_PLAN_FILTER}));
        assert.deepEqual(afterReport,materialsContext);
        checks.push('same-shell report opens after document Back without further context loss');

        const foreign=await authorizedPreview('vabes',(await catalog('katusha')).snapshot.items[0].openId);
        assert.equal(foreign.status,404);
        checks.push('actual scoped source refuses another project descriptor');
        await fsp.unlink(path.join(roots.vabes,'knowledge/prompts/guide.md'));
        await page.locator('[data-material-item]').click();
        await page.getByText('Файл больше недоступен. Вернитесь к материалам и обновите список.',{exact:true}).waitFor();
        await page.screenshot({path:path.join(output,`tablet-missing-${width}.png`)});
        await page.locator('#fixtureViewer .project-materials-viewer-back').click();
        await page.locator('#fixtureList').waitFor({state:'visible'});
        checks.push('stale handle shows actionable missing-file instruction and Back');
        await fsp.writeFile(path.join(roots.vabes,'knowledge/prompts/guide.md'),'# Vabes guide\n');
        await page.evaluate(()=>{location.hash='#project:katusha:files'});
        await page.locator('.ppl-shell--nav-v2[data-project-key="katusha"]').waitFor();
        await page.evaluate(()=>window.materialsFixture.app.selectProject(PROJECT_FOCUS_KEY));
        await page.getByText('katusha:ready',{exact:true}).waitFor();
        const katushaId=await page.evaluate(()=>window.materialsFixture.app.getState().items[0]?.open?.id);
        assert.notEqual(katushaId,handle);
        await page.locator('[data-material-item]').click();
        await page.locator('#fixtureViewer pre').getByText('# Katusha guide').waitFor();
        await page.locator('#fixtureViewer .project-materials-viewer-back').click();
        await page.locator('#fixtureList').waitFor({state:'visible'});
        assert.equal(await page.evaluate(()=>window.materialsFixture.app.getState().projectId),'katusha');
        assert.equal(await page.evaluate(()=>history.state?.vabesMaterialsViewer),undefined);
        checks.push('same shell changes project and opens only its freshly scoped document');
        assert.ok(requests.filter(r=>r.kind==='open').every(r=>r.rawPath===null));
        await page.screenshot({path:path.join(output,`tablet-${width}.png`)});
      } catch (error) {
        try {await page.screenshot({path:path.join(output,`failure-${width}.png`)})} catch {}
        throw Object.assign(error,{width,checks});
      } finally {await context.close()}
      result.widths.push({width,checks});
    }
    assert.equal(popups,0);
    assert.deepEqual(errors,[]);
    result.popups=popups;
    await fsp.writeFile(path.join(output,'result.json'),JSON.stringify(result,null,2)+'\n');
    console.log(result.widths.map(({width,checks})=>`${width}: ${checks.length}/${checks.length} viewer checks PASS`).join('\n'));
    if (result.contractBlockers.length) {
      console.error(`${result.contractBlockers.length} project-navigation module-context blockers; see result.json`);
      process.exitCode=2;
    }
  } finally {await browser.close()}
  }

fsp.mkdir(output,{recursive:true}).then(main).catch(error=>{console.error(error);process.exitCode=1})
  .finally(async()=>{
    const resolved=path.resolve(fixtureRoot), parent=path.resolve(output);
    if(path.dirname(resolved)!==parent || !path.basename(resolved).startsWith('roots-'))throw Error('Unsafe fixture cleanup target');
    await fsp.rm(resolved,{recursive:true,force:true});
  });
