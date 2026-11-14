const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core');
(async()=>{
 const out = 'brand/agents/skin-families-v01/qa-1110'; fs.mkdirSync(out,{recursive:true});
 const browser = await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--mute-audio']});
 const results=[], errors=[], requests=[];
 const check=(name,ok)=>{results.push({name,ok:!!ok});assert.ok(ok,name);};
 try {
 const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'ru-RU',reducedMotion:'reduce'});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push({method:r.method(),url:r.url()}));
 await page.goto('http://127.0.0.1:7090/mascot/preview?skin=2d',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-reference-family="robots"]');
 check('Family buttons visible in 2D template',await page.locator('[data-reference-family="robots"]').isVisible());
 await page.click('[data-reference-family="robots"]');
 await page.waitForFunction(()=>document.documentElement.dataset.previewStyle==='3d-reference'&&document.querySelector('#heroReference').complete&&document.querySelector('#heroReference').naturalWidth>0);
 const ids=await page.locator('.team-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.hero));check('Nine cards',ids.length===9);
 for(const id of ids){await page.click('.team-card[data-hero="'+id+'"]'); await page.waitForFunction(id=>globalThis.VabesPreviewTeam.hero.id===id&&document.querySelector('#heroReference').complete&&document.querySelector('#heroReference').naturalWidth>0,id);check('Robot '+id,await page.evaluate(id=>VabesPreviewSkins.familyFor(id)==='robots'&&document.querySelector('#heroReference').src===VabesPreviewSkins.source(id),id));}
 await page.click('.team-card[data-hero="01-vabes"]');await page.waitForTimeout(200);
 await page.locator('#companion-stage').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/robots-desktop.png'});
 await page.selectOption('#referenceFamily','monsters');
 check('Dropdown changes whole family',await page.evaluate(()=>VabesPreviewTeam.characters.every(h=>VabesPreviewSkins.familyFor(h.id)==='monsters')));
 await page.click('[data-reference-family="robots"]');await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-reference-family="robots"]');await page.click('#style3d');
 check('Robots persist on reload',await page.evaluate(()=>VabesPreviewTeam.characters.every(h=>VabesPreviewSkins.familyFor(h.id)==='robots')));
 await page.goto('http://127.0.0.1:7090/mascot/preview?skin=3d-reference&family=robots&entry=settings');
 await page.waitForFunction(()=>document.querySelector('#heroReference').complete&&document.querySelector('#heroReference').naturalWidth>0);
 check('Robot settings deep link',await page.evaluate(()=>VabesPreviewTeam.style==='3d-reference'&&VabesPreviewTeam.characters.every(h=>VabesPreviewSkins.familyFor(h.id)==='robots')));
 check('Only supported styles',await page.locator('[data-style]').evaluateAll(nodes=>nodes.filter(n=>n.tagName==='BUTTON').map(n=>n.dataset.style).join(',')==='2d,3d-reference'));
 await page.setViewportSize({width:390,height:844});await page.locator('#familyCollection').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/robots-mobile.png'});
 check('No mobile page overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.goto('http://127.0.0.1:7090/mascot/cyber-stage.html');await page.waitForURL('**/mascot/preview?skin=2d');
 check('Legacy puppet entry retired',!requests.some(r=>/vabes-puppet|cyber-stage\.js/.test(r.url)));
 check('No runtime exceptions',errors.length===0);check('No mutation requests',requests.every(r=>r.method==='GET'));
 }finally{await browser.close();fs.writeFileSync(out+'/browser-results.json',JSON.stringify({results,errors,requests},null,2));console.log(JSON.stringify({passed:results.filter(r=>r.ok).length,total:results.length,errors}));}
})().catch(e=>{console.error(e);process.exitCode=1;});
