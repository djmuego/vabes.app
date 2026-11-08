import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
test('published preview layout and styles match their dedicated authored inputs',()=>{for(const ext of ['html','css'])assert.equal(read('preview.'+ext),read('preview-source.'+ext));const html=read('preview.html');assert.ok(html.includes('data-companion-section="choose"'));assert.ok(html.includes('data-companion-section="meet"'));assert.ok(!html.includes('src="/mascot/display-wing-motion.js"'));assert.ok(html.includes('id="moodResponse"')&&html.includes('id="activityResponse"'));assert.ok(!html.slice(html.indexOf('<aside'),html.indexOf('</aside>')).includes('class="hero-profile"'));});
test('twenty preview choices remain separate from ten factual activity states',()=>{const c=vm.createContext({});vm.runInContext(read('activity-state.js'),c);vm.runInContext(read('preview-interactions.js'),c);assert.equal(c.VabesActivity.entries.length,10);assert.equal(c.VabesPreviewInteractions.entries.length,10);assert.equal(new Set([...c.VabesActivity.entries,...c.VabesPreviewInteractions.entries].map(e=>e.id)).size,20);assert.equal(c.VabesActivity.derive({lanes:[{state:'working',activity:'money'}]}).id,null);assert.equal(c.VabesPreviewInteractions.entries.find(e=>e.id==='resting').scene,'nap');const built=read('preview.js');assert.ok(built.includes('globalThis.VabesInteractionIcons=Object.freeze('));assert.ok(built.includes(read('preview-source.js').trim()));assert.ok(built.includes(read('main-choice.js').trim()));});
test('all nine identity labels stay English in either interface language',()=>{const registry=JSON.parse(read('../../brand/agents/team-registry-v01.json'));assert.equal(registry.characters.length,9);for(const hero of registry.characters)assert.equal(hero.nameRu,hero.nameEn);});
test('natural owl asset is an SVG string and shared motion contains its delivery dependencies',()=>{const c=vm.createContext({});vm.runInContext(read('../../widget/owl-art.js'),c);assert.equal(typeof c.VabesOwlArt,'string');assert.match(c.VabesOwlArt,/<svg\b/);const motion=read('theme-motion.js');assert.ok(motion.includes('VABES_DISPLAY_WING_DEPENDENCY_START'));assert.ok(motion.includes(read('hand-rig.js').trim()));vm.runInContext(motion,c);assert.equal(c.VabesMascotMotion.scenes.length,118);assert.equal(c.VabesMascotMotion.scenes.filter(scene=>scene.group==='body').length,29);assert.equal(c.VabesMascotMotion.scenes.filter(scene=>scene.group==='duo').length,0);assert.equal(c.VabesMascotMotion.scenes.filter(scene=>scene.group==='ship').length,25);assert.equal(c.VabesMascotMotion.scenes.filter(scene=>scene.group==='props').length,15);assert.equal(typeof new c.VabesMascotMotion.MotionDirector().playCue,'function');assert.equal(typeof c.VabesHandRig.solveArm,'function');assert.equal(typeof c.VabesHandRig.solveLeg,'function');});


test('the nine-character family keeps logo order, Sofa in main and the brothers age sizes',()=>{
 const registry=JSON.parse(read('../../brand/agents/team-registry-v01.json'));
 const byId=id=>registry.characters.find(hero=>hero.id===id);
 assert.equal(registry.characters.filter(hero=>hero.group==='main').length,6);
 assert.equal(registry.characters.filter(hero=>hero.group==='reserve').length,3);
 assert.equal(byId('06-sofa').group,'main');
 assert.equal(registry.logoLineup.beforeDot.map(id=>byId(id).initial).join(''),'VABES');
 assert.equal(registry.logoLineup.afterDot.map(id=>byId(id).initial).join(''),'APP');
 assert.equal(registry.logoLineup.dotHeroId,'04-ori');
 assert.equal(byId(registry.logoLineup.dotHeroId).logoGlyph,'.');
 assert.deepEqual([...registry.characters].sort((a,b)=>a.logoOrder-b.logoOrder).map(hero=>hero.logoGlyph||hero.initial).join(''),'VABES.APP');
 assert.deepEqual(registry.logoLineup.afterDot,['09-adam','07-pip','08-patch']);
 assert.ok(byId('09-adam').familyScale>byId('07-pip').familyScale);
 assert.ok(byId('09-adam').familyScale<byId('06-sofa').familyScale);
 assert.equal(byId('07-pip').familyScale,byId('08-patch').familyScale);
 const c=vm.createContext({});vm.runInContext(read('team-art.js'),c);
 const adam=c.VabesTeamArt.characters.find(hero=>hero.id==='09-adam');
 assert.equal(c.VabesTeamArt.characters.length,9);
 assert.equal(adam.initial,'A');assert.ok(adam.rig.feet);
 assert.equal(adam.rig.visibleWings,false);
 const svg=c.VabesTeamArt.svg(adam.id,'contract-adam');
 for(const part of [...adam.rig.requiredParts,...adam.rig.articulatedParts])assert.ok(svg.includes('data-part="'+part+'"'),part);
});
