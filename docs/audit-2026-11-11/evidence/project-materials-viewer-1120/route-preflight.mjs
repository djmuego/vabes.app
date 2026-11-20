import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { handleChatFiles } from '../../../../app/lib/chats-files.mjs';
import { listMcpWorkspaceFiles } from '../../../../app/lib/project-workspace-file-guard.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(import.meta.dirname, '../../../..');
const libraryRoot = path.resolve(process.argv[2] || path.join(root, '../codex-library-ux-1119'));
const { loadProjectMaterials } = await import(pathToFileURL(path.join(libraryRoot, 'app/lib/project-materials-source.mjs')));
const viewerPath = path.join(root, 'app/project-materials-viewer-ui.js');
const viewerBytes = await fs.readFile(viewerPath);
const output = path.join(root, '.tmp/project-materials-viewer-1120/route-preflight');
await fs.mkdir(output, { recursive:true });
const fixture = path.join(output, `roots-${randomUUID()}`);
const roots = { alpha:path.join(fixture, 'alpha'), beta:path.join(fixture, 'beta') };
const origin = 'http://127.0.0.1:7302';
const now = Date.parse('2026-11-20T12:00:00Z');
const checks = [], requests = [], external = [], pageErrors = [];
let browser, popups = 0;

function request(url, {method='GET', actor, token='fixture-token', host='127.0.0.1:7302', requestOrigin=origin} = {}) {
  return {url,method,actor,headers:{host,origin:requestOrigin,'x-loops-token':token}};
}
function reply(status, data) {
  return {status,headers:{'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff'},data};
}
async function catalogue(project, role) {
  const folder = roots[project];
  if (!folder) return null;
  return loadProjectMaterials({requestProject:project,
    scope:{authorized:true,projectId:project,role,workspaceRoot:folder},
    listWorkspaceFiles:listMcpWorkspaceFiles});
}

// Fixture-only route shape. Authentication and the registered key/root binding
// are injected server-side; neither comes from a query parameter or openId.
async function readRoute(req, {beforeRead} = {}) {
  if (req.method !== 'GET') return reply(405,{ok:false,error:'method-not-allowed'});
  if (req.headers.host !== '127.0.0.1:7302' || req.headers.origin !== origin || req.headers['x-loops-token'] !== 'fixture-token')
    return reply(403,{ok:false,error:'forbidden'});
  const actor = req.actor;
  if (!actor || actor.expiresAt <= now || !['project','owner'].includes(actor.role) || !(actor.projectIds instanceof Set))
    return reply(403,{ok:false,error:'forbidden'});
  const url = new URL(req.url, origin);
  if (url.pathname !== '/api/project-materials/open' || [...url.searchParams.keys()].sort().join(',') !== 'id,project' ||
      url.searchParams.getAll('project').length !== 1 || url.searchParams.getAll('id').length !== 1)
    return reply(400,{ok:false,error:'invalid-request'});
  const project = url.searchParams.get('project'), openId = url.searchParams.get('id');
  if (!Object.hasOwn(roots, project) || !actor.projectIds.has(project)) return reply(403,{ok:false,error:'forbidden'});
  if (!/^doc:[a-f0-9]{64}$/.test(openId)) return reply(400,{ok:false,error:'invalid-handle'});
  const current = await catalogue(project, actor.role);
  if (!current || current.snapshot.state !== 'ready') return reply(503,{ok:false,error:'source-unavailable'});
  const ref = current.references.get(openId);
  if (!ref || ref.projectId !== project) return reply(404,{ok:false,error:'not-found'});
  if (beforeRead) await beforeRead();
  const inner = Readable.from([]);
  inner.method = 'GET';
  inner.url = '/api/chat-files?' + new URLSearchParams({project,path:ref.path,view:'preview'});
  inner.headers = {'host':'127.0.0.1:7302','origin':origin,'x-loops-token':'fixture-token'};
  let status = 500, body = '';
  const res = {headersSent:false,writeHead(code){status=code;this.headersSent=true},end(value){body=String(value??'')}};
  await handleChatFiles(inner,res,{token:'fixture-token',projects:Object.fromEntries(Object.entries(roots).map(([key,folder])=>[key,{folder}]))});
  const data = JSON.parse(body);
  return reply(status,data);
}

const actorAlpha = () => ({role:'project',projectIds:new Set(['alpha']),expiresAt:now+60_000});
const actorBeta = () => ({role:'project',projectIds:new Set(['beta']),expiresAt:now+60_000});
const actorOwner = () => ({role:'owner',projectIds:new Set(['alpha']),expiresAt:now+60_000});
function openUrl(project,id) {return '/api/project-materials/open?' + new URLSearchParams({project,id})}
function check(name,fn) {fn();checks.push(name)}

const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Scoped Materials route preflight</title>
<style>body{font:14px system-ui;background:#181818;color:#eee;margin:20px}#list,#viewer{border:1px solid #555;padding:12px;max-width:560px;min-height:110px}#list[hidden],#viewer[hidden]{display:none}</style>
<h1>Материалы · Alpha</h1><div id="list"><label>Категория <input id="category" value="prompts"></label>
<label>Поиск <input id="query" value="guide"></label><p><button id="guide">guide.md</button>
<button id="stale">stale guide</button><button id="foreign">foreign guide</button><button id="denied">denied guide</button></p></div>
<section id="viewer"></section><script src="/viewer.js"></script><script>
const list=document.querySelector('#list'),category=document.querySelector('#category'),query=document.querySelector('#query');
const viewer=VabesProjectMaterialsViewer.mount({host:document.querySelector('#viewer'),listHost:list,
  captureContext:()=>({projectId:'alpha',section:'materials',category:category.value,query:query.value}),
  restoreContext:ctx=>{category.value=ctx.category;query.value=ctx.query;window.returned=ctx},
  fetchPreview:async({projectId,openId,signal})=>{
    const response=await fetch('/api/project-materials/open?'+new URLSearchParams({project:projectId,id:openId}),
      {headers:{'x-loops-token':'fixture-token'},signal,cache:'no-store'});
    return {...await response.json(),status:response.status};
  },
});
window.fixtureViewer=viewer;
window.openItem=(button,id)=>viewer.open({projectId:'alpha',item:{title:button+'.md',open:{kind:'file',id}}});
</script></html>`;

try {
  await fs.mkdir(path.join(roots.alpha,'knowledge/prompts'),{recursive:true});
  await fs.mkdir(path.join(roots.alpha,'knowledge/owner-prompts'),{recursive:true});
  await fs.mkdir(path.join(roots.beta,'knowledge/prompts'),{recursive:true});
  await fs.writeFile(path.join(roots.alpha,'knowledge/prompts/guide.md'),'# Alpha guide\n');
  await fs.writeFile(path.join(roots.alpha,'knowledge/prompts/notes.txt'),'Alpha notes\n');
  await fs.writeFile(path.join(roots.alpha,'knowledge/owner-prompts/private.md'),'# Owner only\n');
  await fs.writeFile(path.join(roots.beta,'knowledge/prompts/guide.md'),'# Beta guide\n');
  const alpha = await catalogue('alpha','project'), beta = await catalogue('beta','project'), owner = await catalogue('alpha','owner');
  const guide = alpha.snapshot.items.find(item=>item.title==='guide.md').openId;
  const notes = alpha.snapshot.items.find(item=>item.title==='notes.txt').openId;
  const foreign = beta.snapshot.items.find(item=>item.title==='guide.md').openId;
  const privateId = owner.snapshot.items.find(item=>item.title==='private.md').openId;
  check('opaque handles are scoped to their registered project',()=>{
    assert.notEqual(guide,foreign);assert.equal(alpha.references.has(foreign),false);
    assert.equal(alpha.snapshot.items.some(item=>item.title==='private.md'),false);
  });

  for(const [label,id,text] of [['Markdown',guide,'# Alpha guide\n'],['plain text',notes,'Alpha notes\n']]){
    const result=await readRoute(request(openUrl('alpha',id),{actor:actorAlpha()}));
    check(`authorized ${label} returns the existing preview payload`,()=>{
      assert.equal(result.status,200);assert.equal(result.data.kind,'text');assert.equal(result.data.text,text);
      assert.equal(result.headers['cache-control'],'no-store');assert.equal(JSON.stringify(result).includes(fixture),false);
    });
  }
  const deniedCases = [
    ['foreign handle under alpha',request(openUrl('alpha',foreign),{actor:actorAlpha()}),404,'not-found'],
    ['wrong actor project',request(openUrl('beta',foreign),{actor:actorAlpha()}),403,'forbidden'],
    ['expired actor',request(openUrl('alpha',guide),{actor:{...actorAlpha(),expiresAt:now-1}}),403,'forbidden'],
    ['owner-only handle to project role',request(openUrl('alpha',privateId),{actor:actorAlpha()}),404,'not-found'],
    ['invalid handle',request(openUrl('alpha','doc:../../secret'),{actor:actorAlpha()}),400,'invalid-handle'],
    ['global scope',request(openUrl('all',guide),{actor:actorAlpha()}),403,'forbidden'],
    ['raw path parameter',request(openUrl('alpha',guide)+'&path=../beta', {actor:actorAlpha()}),400,'invalid-request'],
    ['duplicate opaque handle parameter',request(openUrl('alpha',guide)+'&id='+encodeURIComponent(foreign),{actor:actorAlpha()}),400,'invalid-request'],
    ['non-read method',request(openUrl('alpha',guide),{actor:actorAlpha(),method:'PUT'}),405,'method-not-allowed'],
    ['wrong token',request(openUrl('alpha',guide),{actor:actorAlpha(),token:'wrong'}),403,'forbidden'],
    ['cross-origin',request(openUrl('alpha',guide),{actor:actorAlpha(),requestOrigin:'https://outside.test'}),403,'forbidden'],
  ];
  for(const [label,input,status,error] of deniedCases){const result=await readRoute(input);check(label,()=>{assert.equal(result.status,status);assert.equal(result.data.error,error)})}
  const ownerResult=await readRoute(request(openUrl('alpha',privateId),{actor:actorOwner()}));
  check('owner-only document requires the server-owned owner role',()=>{assert.equal(ownerResult.status,200);assert.equal(ownerResult.data.text,'# Owner only\n')});
  const betaResult=await readRoute(request(openUrl('beta',foreign),{actor:actorBeta()}));
  check('beta actor can open only the beta document',()=>{assert.equal(betaResult.status,200);assert.equal(betaResult.data.text,'# Beta guide\n')});
  const originalAlphaRoot=roots.alpha;
  roots.alpha=path.join(fixture,'registered-root-unavailable');
  try {
    const unavailable=await readRoute(request(openUrl('alpha',guide),{actor:actorAlpha()}));
    check('unavailable registered root is distinct from an empty catalogue',()=>{
      assert.equal(unavailable.status,503);assert.equal(unavailable.data.error,'source-unavailable');
    });
  } finally {roots.alpha=originalAlphaRoot}
  const race=await readRoute(request(openUrl('alpha',notes),{actor:actorAlpha()}),{beforeRead:()=>fs.unlink(path.join(roots.alpha,'knowledge/prompts/notes.txt'))});
  check('file removed after handle resolution returns 404 without a path leak',()=>{assert.equal(race.status,404);assert.equal(race.data.error,'not-found')});

  browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext({viewport:{width:820,height:700}});
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('popup',()=>{popups++});
  let browserActor=actorAlpha();
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin){external.push(url.origin);return route.abort()}
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if(url.pathname==='/viewer.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:viewerBytes});
    if(url.pathname==='/api/project-materials/open'){
      requests.push({project:url.searchParams.get('project'),id:url.searchParams.get('id'),path:url.searchParams.get('path')});
      const response=await readRoute(request(url.pathname+url.search,{actor:browserActor,token:route.request().headers()['x-loops-token']}));
      return route.fulfill({status:response.status,headers:response.headers,json:response.data});
    }
    return route.fulfill({status:404,body:''});
  });
  await page.goto(origin+'/');
  await page.evaluate(id=>{document.querySelector('#guide').onclick=()=>void window.openItem('guide',id)},guide);
  await page.locator('#guide').click();
  await page.locator('#viewer pre').getByText('# Alpha guide').waitFor();
  await page.locator('#viewer .project-materials-viewer-back').click();
  await page.locator('#list').waitFor({state:'visible'});
  check('real viewer opens in-page and Back restores the same project and filter',()=>{});
  assert.deepEqual(await page.evaluate(()=>window.returned),{projectId:'alpha',section:'materials',category:'prompts',query:'guide'});

  await fs.unlink(path.join(roots.alpha,'knowledge/prompts/guide.md'));
  await page.evaluate(id=>{document.querySelector('#stale').onclick=()=>void window.openItem('stale',id)},guide);
  await page.locator('#stale').click();
  await page.getByText('Файл больше недоступен. Вернитесь к материалам и обновите список.',{exact:true}).waitFor();
  await page.locator('#viewer .project-materials-viewer-back').click();
  await page.locator('#list').waitFor({state:'visible'});
  check('stale descriptor shows actionable missing-file text and returns in-page',()=>{});

  await page.evaluate(id=>{document.querySelector('#foreign').onclick=()=>void window.openItem('foreign',id)},foreign);
  await page.locator('#foreign').click();
  await page.getByText('Файл больше недоступен. Вернитесь к материалам и обновите список.',{exact:true}).waitFor();
  await page.locator('#viewer .project-materials-viewer-back').click();
  await page.locator('#list').waitFor({state:'visible'});
  check('foreign descriptor is refused without leaving alpha',()=>{});

  await fs.writeFile(path.join(roots.alpha,'knowledge/prompts/guide.md'),'# Alpha guide\n');
  browserActor={...actorAlpha(),expiresAt:now-1};
  await page.evaluate(id=>{document.querySelector('#denied').onclick=()=>void window.openItem('denied',id)},guide);
  await page.locator('#denied').click();
  await page.getByText('Нет доступа к документу. Вернитесь к материалам и выберите другой файл.',{exact:true}).waitFor();
  await page.locator('#viewer .project-materials-viewer-back').click();
  await page.locator('#list').waitFor({state:'visible'});
  check('expired session shows actionable access denial and returns in-page',()=>{});
  assert.equal(popups,0);assert.deepEqual(pageErrors,[]);assert.deepEqual(external,[]);
  assert.ok(requests.every(item=>item.project==='alpha'&&item.path===null));
  const result={checks,requests,popups,pageErrors,external,viewerSha256:createHash('sha256').update(viewerBytes).digest('hex')};
  await fs.writeFile(path.join(output,'result.json'),JSON.stringify(result,null,2)+'\n');
  console.log(`${checks.length}/${checks.length} opaque route preflight checks passed`);
  for(const name of checks)console.log(`PASS ${name}`);
} finally {
  if(browser)await browser.close();
  const resolved=path.resolve(fixture);
  if(path.dirname(resolved)!==output||!path.basename(resolved).startsWith('roots-'))throw Error('Unsafe fixture cleanup target');
  await fs.rm(resolved,{recursive:true,force:true});
}
