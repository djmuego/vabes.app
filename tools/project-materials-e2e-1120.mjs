import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { loadProjectMaterials } from '../app/lib/project-materials-source.mjs';
import { projectMaterialsView } from '../app/lib/project-materials-catalog.mjs';
import { serveLibraryArt } from '../app/lib/library-art-static.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const guardPath=process.env.VABES_PROJECT_GUARD || fileURLToPath(new URL('../../../app/lib/project-workspace-file-guard.mjs',import.meta.url));
const viewerPath=process.env.VABES_VIEWER_API || fileURLToPath(new URL('../../codex-project-materials-viewer-1120/app/lib/chats-files.mjs',import.meta.url));
const digest=b=>createHash('sha256').update(b).digest('hex');
assert.equal(digest(await fs.readFile(guardPath)),'098be4347da82145861187fa4a6b558ff9ba0af15d1a2261a8a423c4b35f7913','guard revision changed');
const {listMcpWorkspaceFiles}=await import(pathToFileURL(guardPath).href);
const {handleChatFiles}=await import(pathToFileURL(viewerPath).href);
const base=await fs.mkdtemp(path.join(os.tmpdir(),'vabes-materials-e2e-'));
const roots={alpha:path.join(base,'alpha'),beta:path.join(base,'beta')};
let unavailable=false;
const checks=[];
const note=(name)=>checks.push(name);
async function put(project,folder,name,content){const dir=path.join(roots[project],...folder.split('/'));await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,name),content)}
function context(project,actor){if(!Object.hasOwn(roots,project)||!['project','owner'].includes(actor))return null;return {projectId:project,workspaceRoot:unavailable&&project==='beta'?path.join(base,'missing-beta'):roots[project],role:actor,authorized:true}}
async function catalogue(project,actor){return loadProjectMaterials({requestProject:project,scope:context(project,actor),listWorkspaceFiles:listMcpWorkspaceFiles})}
async function preview(project,relativePath){const req=Readable.from([]);req.method='GET';req.url='/api/chat-files?'+new URLSearchParams({project,path:relativePath,view:'preview'});req.headers={host:'127.0.0.1:7090','x-loops-token':'fixture-token'};let status=500,body='';const res={headersSent:false,writeHead(code){status=code;this.headersSent=true},end(value){body=String(value??'')}};await handleChatFiles(req,res,{token:'fixture-token',projects:Object.fromEntries(Object.entries(roots).map(([key,folder])=>[key,{folder}]))});return {status,data:JSON.parse(body)}}
// Fixture actor selection simulates an already-authenticated server principal, not real auth.
async function openHandle(project,actor,handle){const current=await catalogue(project,actor), ref=current.references.get(handle);if(!ref||ref.projectId!==project)return {status:404,data:{ok:false,error:'not-found'}};return preview(project,ref.path)}
const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><style>body{font:15px system-ui;background:#181818;color:#eee;margin:32px}button,input,select{font:inherit;padding:8px;background:#252525;color:#eee;border:1px solid #777}img{width:100px;height:60px;object-fit:cover}button{cursor:pointer}article{padding:8px;border-bottom:1px solid #555}[hidden]{display:none!important}</style><h1>Материалы · тестовая фикстура</h1><p>Локальные вымышленные проекты и тестовые документы</p><div><button data-project="alpha">Alpha</button><button data-project="beta">Beta</button><button id="role">Роль: участник</button></div><label>Категория <select id="category"><option value="all">Все</option><option value="prompts">Промпты</option><option value="owner-prompts">Промпты владельца</option></select></label> <label>Поиск <input id="query"></label> <label><input type="checkbox" id="ownerView">Показать владельцу</label><div id="status" role="status"></div><div id="items"></div><section id="viewer" hidden><button id="back">Назад</button><pre id="document"></pre></section><div aria-label="Иллюстрации"><img alt="" src="/assets/library-ux-1119/empty-library.webp"><img alt="" src="/assets/library-ux-1119/cover-guides.webp"><img alt="" src="/assets/library-ux-1119/cover-practice.webp"></div><script>
const s={project:'alpha',actor:'project',category:'all',query:'',ownerView:false};const $=id=>document.getElementById(id);let lastRequest=0;
async function render(){const ticket=++lastRequest;const params=new URLSearchParams({project:s.project,actor:s.actor,category:s.category,query:s.query,ownerView:String(s.ownerView)});const r=await fetch('/fixture/catalog?'+params);const result=await r.json();if(ticket!==lastRequest)return;$('status').textContent=result.state;$('items').replaceChildren();for(const item of result.items){const a=document.createElement('article'),b=document.createElement('button');b.textContent=item.title;b.dataset.handle=item.open.id;b.addEventListener('click',()=>open(item.open.id));a.append(b);$('items').append(a)}}
async function open(id){const r=await fetch('/fixture/open?'+new URLSearchParams({project:s.project,actor:s.actor,id}));const result=await r.json();$('viewer').hidden=false;$('items').hidden=true;$('document').textContent=r.ok?result.text:'Документ недоступен';$('back').focus()}
$('back').onclick=()=>{$('viewer').hidden=true;$('items').hidden=false;render()};document.querySelectorAll('[data-project]').forEach(b=>b.onclick=()=>{s.project=b.dataset.project;$('viewer').hidden=true;$('items').hidden=false;render()});$('role').onclick=()=>{s.actor=s.actor==='owner'?'project':'owner';$('role').textContent='Роль: '+(s.actor==='owner'?'владелец':'участник');render()};$('category').onchange=e=>{s.category=e.target.value;render()};$('query').oninput=e=>{s.query=e.target.value;render()};$('ownerView').onchange=e=>{s.ownerView=e.target.checked;render()};window.fixtureState=s;render();
</script></html>`;
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(serveLibraryArt(req,res,path.join(root,'app')))return;if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return}if(u.pathname==='/fixture/catalog'){const project=u.searchParams.get('project'),actor=u.searchParams.get('actor'),result=await catalogue(project,actor);const view=projectMaterialsView({projectId:project,snapshot:result.snapshot,category:u.searchParams.get('category')||'all',query:u.searchParams.get('query')||'',includeOwner:u.searchParams.get('ownerView')==='true'});res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(view));return}if(u.pathname==='/fixture/open'){const out=await openHandle(u.searchParams.get('project'),u.searchParams.get('actor'),u.searchParams.get('id'));res.writeHead(out.status,{'content-type':'application/json'});res.end(JSON.stringify(out.data));return}res.writeHead(404);res.end()}catch{res.writeHead(500);res.end()}});
let browser;
try {
 await fs.mkdir(roots.alpha);await fs.mkdir(roots.beta);
 await put('alpha','knowledge/prompts','guide.md','# Alpha fixture\n');await put('alpha','knowledge/owner-prompts','private.md','# Owner fixture\n');await put('beta','knowledge/prompts','beta.txt','Beta fixture\n');
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});const origin=`http://127.0.0.1:${server.address().port}`;
 const alpha=await catalogue('alpha','project'),owner=await catalogue('alpha','owner'),beta=await catalogue('beta','project');
 assert.deepEqual(alpha.snapshot.items.map(x=>x.title),['guide.md']);assert.deepEqual(beta.snapshot.items.map(x=>x.title),['beta.txt']);assert(!JSON.stringify(alpha.snapshot).includes('private.md'));note('two projects and server-side nonowner filtering');
 const privateId=owner.snapshot.items.find(x=>x.title==='private.md').openId, betaId=beta.snapshot.items[0].openId;
 assert.equal((await openHandle('alpha','project',privateId)).status,404);assert.equal((await openHandle('alpha','project',betaId)).status,404);assert.equal((await openHandle('alpha','owner',privateId)).status,200);note('owner and foreign handles rechecked on each open');
 assert.equal((await openHandle('alpha','project','doc:missing')).status,404);note('missing handle reports 404');
 browser=await chromium.launch({headless:true,executablePath:process.env.LIBRARY_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 for(const width of [1440,820]){
  await put('alpha','knowledge/prompts','guide.md','# Alpha fixture\n');const page=await browser.newPage({viewport:{width,height:900}});const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){external.push(r.request().url());return r.abort()}return r.continue()});await page.goto(origin);await page.getByRole('button',{name:'guide.md'}).waitFor();
  assert.equal(await page.locator('img').count(),3);assert.deepEqual(await page.locator('img').evaluateAll(xs=>xs.map(x=>x.complete&&x.naturalWidth>0)),[true,true,true]);
  await page.locator('#category').selectOption('prompts');await page.locator('#query').fill('guide');await page.getByRole('button',{name:'guide.md'}).focus();await page.keyboard.press('Enter');await page.locator('#document').getByText('# Alpha fixture',{exact:true}).waitFor();await page.keyboard.press('Enter');assert.equal(await page.locator('#category').inputValue(),'prompts');assert.equal(await page.locator('#query').inputValue(),'guide');assert.equal(await page.evaluate(()=>window.fixtureState.project),'alpha');
  await page.getByRole('button',{name:'guide.md'}).waitFor();await fs.unlink(path.join(roots.alpha,'knowledge','prompts','guide.md'));await page.getByRole('button',{name:'guide.md'}).click();await page.locator('#document').getByText('Документ недоступен',{exact:true}).waitFor();await page.locator('#back').click();await page.getByText('empty',{exact:true}).waitFor();
  await page.locator('#query').fill('');await page.locator('[data-project=beta]').click();await page.getByRole('button',{name:'beta.txt'}).waitFor();assert.equal(await page.getByRole('button',{name:'guide.md'}).count(),0);await page.getByRole('button',{name:'beta.txt'}).click();await page.locator('#document').getByText('Beta fixture',{exact:true}).waitFor();await page.locator('#back').click();
  await page.locator('[data-project=alpha]').click();await page.locator('#role').click();await page.locator('#category').selectOption('all');await page.locator('#ownerView').check();await page.getByRole('button',{name:'private.md'}).waitFor();await page.locator('#role').click();await page.getByText('empty',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'private.md'}).count(),0);
  unavailable=true;await page.locator('[data-project=beta]').click();await page.getByText('unavailable',{exact:true}).waitFor();unavailable=false;
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.close();note(`browser ${width}: search, open, Back, removal, project switch, owner, unavailable, 3 decoded images`);
 }
 console.log(`PASS ${checks.length} end-to-end fixture groups`);for(const c of checks)console.log(`PASS ${c}`);console.log(`guard=${digest(await fs.readFile(guardPath))} viewer=${digest(await fs.readFile(viewerPath))}`);
} finally {if(browser)await browser.close();if(server.listening)await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));const resolved=path.resolve(base);if(path.dirname(resolved)!==path.resolve(os.tmpdir())||!path.basename(resolved).startsWith('vabes-materials-e2e-'))throw new Error('Unsafe fixture cleanup target');await fs.rm(resolved,{recursive:true,force:true})}
