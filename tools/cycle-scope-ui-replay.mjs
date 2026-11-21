import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createProjectRegistry} from '../app/project-registry.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const work=path.resolve(import.meta.dirname,'..');
const out=path.join(work,'.tmp/cycle-scope-ui');
fs.mkdirSync(out,{recursive:true});
const root=fs.mkdtempSync(path.join(out,'registry-'));
fs.mkdirSync(path.join(root,'.dispatch'));
const module={id:'map',title:'Карта',slices:['MAP'],docs:[]};
fs.writeFileSync(path.join(root,'.dispatch/modules.json'),JSON.stringify({modules:[module]}));
const registry=()=>createProjectRegistry({file:path.join(root,'registry.json'),legacyProjects:{demo:{name:'Demo',folder:root}},managedProviders:()=>['codex','claude'],createManagedCycle:({directory})=>({folder:directory})});
const assignments = [
 {name:'Codex UI',provider:'codex',model:'codex-fixture',scope:'app/lib'},
 {name:'Claude docs',provider:'claude',model:'claude-fixture',scope:'docs/map.md'},
 {name:'Claude UI',provider:'claude',model:'claude-ui-fixture',scope:'APP/lib/map.js'}
];
const html=fs.readFileSync(path.join(work,'app/index.html'));
const status=()=>{
 const projectRegistry=registry().status();
 const lanes=projectRegistry.projects[0].cycles.map(c=>({...c,key:'demo',project:'Demo',lane:c.name,vendor:c.provider,hours:[0],state:'off',power:'off',alerts:[{level:'red',action:'start',text:'Fixture start'}],note:'',letter:'C',capUsed:0}));
 return {version:'fixture',clientBuild:'fixture',started:'fixture',projects:[{key:'demo',name:'Demo',ageMin:1,status:{tasks:{}}}],projectRegistry,lanes,summary:{},attention:[],decisions:[],feed:[],power:[],machine:{slots:[]}};
};
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1366,height:850},serviceWorkers:'block'});
 const controls=[], reviews=[];
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!=='http://cycle.test')return r.abort();
  if(r.request().method()!=='GET'){
   if(u.pathname==='/api/control'){
    const input=r.request().postDataJSON();
    if(input.action==='project-status')return r.fulfill({json:[{ok:true,projectRegistry:registry().status()}]});
    if(input.action==='project-cycle-create'){
      assert.equal(input.start,false);
      const reply=registry().createCycle(input);
      assert.equal(reply.ok,true,JSON.stringify(reply));
      return r.fulfill({json:[reply]});
    }
    controls.push(input.action);
   }
   return r.fulfill({status:405,body:''});
  }
  if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(u.pathname==='/api/status')return r.fulfill({json:status()});
  if(u.pathname==='/api/plan')return r.fulfill({json:{state:'ok',modules:[module],groups:[],totals:{}}});
  return r.fulfill({status:404,body:''});
 });
 await page.addInitScript(()=>localStorage.setItem('tb6.ui.projectNavV2','1'));
 await page.goto('http://cycle.test/#project:demo:cycles');
 for (const item of assignments){
   await page.goto('http://cycle.test/#project:demo:module-card:map');
   await page.locator('[data-project-action="cycle"][data-project-module="map"]').click();
   await page.locator('#projectWizardProvider').selectOption(item.provider);
   assert.equal(await page.locator('#projectWizardModule').inputValue(),'map');
   await page.locator('#projectWizardAgentName').fill(item.name);
   await page.locator('#projectWizardModel').fill(item.model);
   await page.locator('#projectWizardPaths').fill(item.scope);
   await page.locator('#projectWizardPrompt').fill('Fixture stopped assignment');
   await page.locator('#projectWizardNext').click();
   const review=await page.locator('#projectWizardReview').innerText();
   assert.ok(review.includes(item.scope),'Review omitted declared path '+item.scope);
   reviews.push(review);
   await page.locator('#projectWizardNext').click();
   await page.waitForFunction(()=>!document.querySelector('#projectWizard').open);
 }
 await page.goto('http://cycle.test/#project:demo:cycles');
 await page.reload();
 const labels=page.locator('[data-project-cycle-assignment]');
 await labels.first().waitFor({timeout:10000});
 const before=await labels.allTextContents();
 await page.reload();
 await labels.first().waitFor();
 assert.deepEqual(await labels.allTextContents(),before);
 assert.equal(before.length,3);
 for (const item of assignments){
   const text=before.find(label=>label.includes(item.name));
   for(const value of ['Карта',item.provider,item.model,item.scope]) assert.ok(text?.includes(value),String(text));
 }
 const ids=status().lanes.map(l=>l.n);
 assert.equal(await page.evaluate(n=>projectCycleScopeWarning({action:'start',lane:n}),ids[1]),'');
 await page.locator('[data-act="start"][data-n="'+ids[0]+'"]').first().click();
 const dialog=page.locator('.dash-dialog__body');
 await dialog.waitFor();
 const warning=await dialog.innerText();assert.ok(warning.includes('app/lib'));assert.ok(warning.includes('№'+ids[2]));assert.ok(!warning.includes('№'+ids[1]));
 await page.screenshot({path:path.join(out,'warning.png')});
 await page.locator('[data-dash-dialog-cancel]').last().click();
 assert.deepEqual(controls,[]);
 await page.screenshot({path:path.join(out,'reload.png')});
 const receipt={browser:browser.version(),htmlSha256:createHash('sha256').update(html).digest('hex'),reviews,afterReload:before,warning,controlRequests:controls};
 fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(receipt,null,2));console.log(receipt);
}finally{await browser.close();}
