/* Static preview verification; never sends provider, account or cycle mutations. */
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {chromium} = require('C:/Users/alex/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core');
const manifest = JSON.parse(fs.readFileSync('brand/agents/skin-families-v01/manifest.json','utf8'));
const families = Object.keys(manifest.families);
const ids = manifest.characters.map(hero=>hero.id);
const out = 'brand/agents/skin-families-v01/qa-five-families-1110';
fs.mkdirSync(out,{recursive:true});
const results=[],errors=[],requests=[];
const check=(name,ok)=>{results.push({name,ok:!!ok});assert.ok(ok,name);};
(async()=>{
 assert.equal(families.length,5,'Register complete family masters before browser verification');
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--mute-audio']});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1200},locale:'ru-RU',reducedMotion:'reduce'});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push({method:r.method(),url:r.url()}));
  await page.goto('http://127.0.0.1:7090/mascot/preview?skin=2d',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-reference-family="elements"]');
  check('Retired cyber style remains absent',await page.locator('[data-style="cyber"],#styleCyber,#cyberVabes').count()===0&&await page.locator('button[data-style]').evaluateAll(nodes=>nodes.map(node=>node.dataset.style).join(',')==='2d,3d-reference'));
  check('Five global choices visible from 2D',await page.locator('[data-reference-family]').count()===5&&await page.locator('[data-reference-family="elements"]').isVisible());
  for(const family of families){
   await page.click('[data-reference-family="'+family+'"]');
   check('Whole roster selected '+family,await page.evaluate(family=>VabesPreviewTeam.style==='3d-reference'&&VabesPreviewTeam.characters.every(hero=>VabesPreviewSkins.familyFor(hero.id)===family),family));
   for(const id of ids){
    await page.click('.team-card[data-hero="'+id+'"]');
    await page.waitForFunction(id=>VabesPreviewTeam.hero.id===id&&document.querySelector('#heroReference').complete&&document.querySelector('#heroReference').naturalWidth>0,id);
    check('Reference '+family+'/'+id,await page.evaluate(({id,family})=>VabesPreviewSkins.familyFor(id)===family&&document.querySelector('#heroReference').src===VabesPreviewSkins.source(id),{id,family}));
   }
   await page.click('.team-card[data-hero="01-vabes"]');
   await page.waitForFunction(()=>[...document.querySelectorAll('.team-wordmark-figure img')].length===9&&[...document.querySelectorAll('.team-wordmark-figure img')].every(image=>image.complete&&image.naturalWidth>0));
   check('Whole wordmark selected '+family,await page.locator('.team-wordmark-figure[data-family="'+family+'"] img').count()===9);
   await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/'+family+'-desktop.png'});
  }
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('[data-reference-family="elements"]');await page.click('#style3d');
  check('Global family persists',await page.evaluate(()=>VabesPreviewTeam.characters.every(hero=>VabesPreviewSkins.familyFor(hero.id)==='elements')));
  await page.selectOption('#referenceFamily','space-raiders');
  check('Dropdown uses same global family',await page.evaluate(()=>VabesPreviewTeam.characters.every(hero=>VabesPreviewSkins.familyFor(hero.id)==='space-raiders')));
  await page.goto('http://127.0.0.1:7090/mascot/preview?skin=3d-reference&family=elements&entry=settings');
  await page.waitForFunction(()=>document.querySelector('#heroReference').complete&&document.querySelector('#heroReference').naturalWidth>0);
  check('Settings deep link',await page.evaluate(()=>VabesPreviewTeam.style==='3d-reference'&&VabesPreviewTeam.characters.every(hero=>VabesPreviewSkins.familyFor(hero.id)==='elements')));
  await page.setViewportSize({width:390,height:844});await page.locator('#familyCollection').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/families-mobile.png'});
  check('Mobile no page overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1440,height:1200});
  await page.goto('file:///D:/project/vabes.app/brand/agents/skin-families-v01/index.html?family=space-raiders');
  check('Gallery has one global family group',await page.locator('#family-choices input').count()===6&&await page.locator('.card input').count()===0);
  check('Gallery deep link applies whole roster',await page.locator('.card .photo img').evaluateAll(images=>images.length===9&&images.every(image=>image.src.includes('/space-raiders/'))));
  await page.locator('.card .photo img').evaluateAll(images=>images.forEach(image=>image.loading='eager'));
  await page.waitForFunction(()=>[...document.querySelectorAll('.card .photo img')].every(image=>image.complete&&image.naturalWidth>0));
  await page.locator('.card .photo img').evaluateAll(async images=>{await Promise.all(images.map(image=>image.decode()));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
  check('Space raiders gallery is painted',await page.locator('.card .photo[data-state="ready"] img').evaluateAll(images=>images.length===9&&images.every(image=>getComputedStyle(image).visibility==='visible')));
  await page.screenshot({path:out+'/space-raiders-gallery.png',fullPage:true});
  check('Robot Blender gallery link',await page.locator('a[href="../3d/robots/v01/index.html"]').count()===1);
  await page.locator('#family-choices label:has(input[value="elements"]) span').click();
  check('Gallery switches whole roster',await page.locator('.card .photo img').evaluateAll(images=>images.length===9&&images.every(image=>image.src.includes('/elements/'))));
  await page.locator('.card .photo img').evaluateAll(images=>images.forEach(image=>image.loading='eager'));
  await page.waitForFunction(()=>[...document.querySelectorAll('.card .photo img')].every(image=>image.complete&&image.naturalWidth>0));
  await page.locator('.card .photo img').evaluateAll(async images=>{await Promise.all(images.map(image=>image.decode()));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
  check('Elements gallery is painted',await page.locator('.card .photo[data-state="ready"] img').evaluateAll(images=>images.length===9&&images.every(image=>getComputedStyle(image).visibility==='visible')));
  await page.screenshot({path:out+'/elements-gallery.png',fullPage:true});
  check('No browser exceptions',errors.length===0);check('Read-only requests',requests.every(r=>r.method==='GET'));
 }finally{await browser.close();fs.writeFileSync(out+'/browser-results.json',JSON.stringify({results,errors,requests},null,2));console.log(JSON.stringify({passed:results.filter(r=>r.ok).length,total:results.length,errors}));}
})().catch(error=>{console.error(error);process.exitCode=1;});
