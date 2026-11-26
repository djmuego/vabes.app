import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('./preview-team.js',import.meta.url),'utf8');
const key='vabes.preview.team.v1';
const characters=['01-vabes','03-ada','09-adam'].map((id,index)=>({id,sourceAppearanceId:index?'hologram':'natural',reference:{master:'/reference/'+id}}));
function fixture({search='',saved,others={},storageFails=false}={}){
 const storage=new Map(Object.entries(others)),writes=[],events=[],windowListeners=new Map(),effects=[];
 if(saved!==undefined)storage.set(key,typeof saved==='string'?saved:JSON.stringify(saved));
 const adapter={configure(){},setTheme(){},stop(){},destroy(){}};
 const owl={svg:{querySelector(){return true;}},talk(){},draw(){}};
 const document={getElementById(id){return id==='brandOwl'?owl:null;},documentElement:{dataset:{}},dispatchEvent(event){events.push(event.detail);}};
 const context=vm.createContext({
  VabesTeamArt:{characters,svg(){return '<svg></svg>';}},VabesThemeArt:{svg(){},capabilities(){}},
  VabesMascotMotion:{attach(){return adapter;}},document,location:{search},URLSearchParams,performance:{now(){return 0;}},
  CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail;}},
  localStorage:{getItem(k){if(storageFails)throw Error('Storage denied');return storage.get(k)||null;},setItem(k,v){if(storageFails)throw Error('Storage denied');writes.push(k);storage.set(k,v);}},
  addEventListener(type,fn){windowListeners.set(type,fn);},
  VabesMascotPreferences:{save(){effects.push('live-save');throw Error('Not allowed');}},
  fetch(){effects.push('fetch');throw Error('Not allowed');}
 });
 vm.runInContext(source,context);
 return {api:context.VabesPreviewTeam,storage,writes,events,effects,windowListeners,context};
}


test('retired cyber and unknown query styles open 2D without changing the chosen identity',()=>{
 for(const skin of ['cyber','unknown']){
  const f=fixture({search:'?skin='+skin+'&hero=09-adam',saved:{style:'3d-reference',hero:'03-ada'}});
  assert.equal(f.api.style,'2d');assert.equal(f.api.hero.id,'09-adam');assert.equal(f.api.supportsMotion,true);
  assert.equal(f.api.setStyle('cyber'),false);assert.equal(f.api.style,'2d');
 }
});

test('saved cyber selection migrates once and keeps its active hero rather than an unrelated regularHero',()=>{
 const f=fixture({saved:{hero:'01-vabes',style:'cyber',regularHero:'09-adam'}});
 assert.equal(f.api.style,'2d');assert.equal(f.api.hero.id,'01-vabes');
 assert.deepEqual(JSON.parse(f.storage.get(key)),{hero:'01-vabes',style:'2d',regularHero:'01-vabes'});
 const reloaded=fixture({saved:JSON.parse(f.storage.get(key))});
 assert.equal(reloaded.api.style,'2d');assert.equal(reloaded.api.hero.id,'01-vabes');assert.equal(reloaded.writes.length,0);
});

test('2D and static reference transitions preserve identity and notify once',()=>{
 const f=fixture({search:'?skin=2d&hero=03-ada'}),seen=[];
 f.api.subscribe(({hero,style})=>seen.push([hero.id,style]));
 assert.equal(f.api.setStyle('3d-reference'),true);assert.equal(f.api.supportsMotion,false);
 assert.equal(f.api.setStyle('3d-reference'),true);assert.equal(seen.length,1);
 assert.equal(f.api.setStyle('2d'),true);assert.equal(f.api.supportsMotion,true);
 assert.deepEqual(seen,[['03-ada','3d-reference'],['03-ada','2d']]);
});

test('retirement leaves live preferences, reference families, jobs and audio untouched',()=>{
 const others={'vabes.preview.skin-families.v1':'{"03-ada":"robots"}','vabes.mascot.main.v1':'original-main','vabes.city.preferences':'original-city'};
 const f=fixture({others,search:'?skin=cyber&hero=03-ada'});
 f.api.setStyle('3d-reference');
 for(const [k,v] of Object.entries(others))assert.equal(f.storage.get(k),v);
 assert.ok(f.writes.every(k=>k===key));assert.deepEqual(f.effects,[]);
 assert.equal(f.api.hero.id,'03-ada');
});

test('storage denial and invalid inputs do not prevent valid selection or revive the retired mode',()=>{
 const f=fixture({saved:'broken-json',storageFails:true,search:'?skin=cyber&hero=09-adam'});
 assert.equal(f.api.style,'2d');assert.equal(f.api.hero.id,'09-adam');
 assert.equal(f.api.setStyle('cyber'),false);assert.equal(f.api.setStyle('robots'),false);
 assert.equal(f.api.selectHero('missing'),false);assert.equal(f.api.selectHero('03-ada'),true);
 assert.equal(f.api.setStyle('3d-reference'),true);assert.equal(f.api.hero.id,'03-ada');
 f.api.destroy();assert.equal(f.api.setStyle('2d'),false);
});

test('explicit reference query overrides a retired saved view and retains the requested hero',()=>{
 const f=fixture({search:'?skin=3d-reference&hero=03-ada',saved:{hero:'01-vabes',style:'cyber',regularHero:'09-adam'}});
 assert.equal(f.api.style,'3d-reference');assert.equal(f.api.hero.id,'03-ada');assert.equal(f.api.supportsMotion,false);
});
