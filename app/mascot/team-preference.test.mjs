import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stripMainBundle, MAIN_BUNDLE_START, MAIN_BUNDLE_END, bundleMainMascot } from '../../tools/bundle-main-mascot.mjs';

const source=fs.readFileSync(new URL('./team-preference.js',import.meta.url),'utf8');
const art=fs.readFileSync(new URL('./team-art.js',import.meta.url),'utf8');
const registry=JSON.parse(fs.readFileSync(new URL('../../brand/agents/team-registry-v01.json',import.meta.url),'utf8'));
const KEY='vabes.mascot.main.v1',THEME='vabes.owl.visualTheme';
function fixture({preview=false,initial={},origin='http://127.0.0.1:7090'}={}){
  const values=new Map(Object.entries(initial)),writes=[],events=[],listeners=new Map(),renders=[];
  let failKey=null;
  const storage={getItem:key=>values.get(key)??null,setItem(key,value){writes.push([key,value]);if(failKey===key){failKey=null;throw new Error('Quota exceeded');}values.set(key,String(value));},removeItem(key){writes.push([key,null]);if(failKey===key){failKey=null;throw new Error('Storage blocked');}values.delete(key);}};
  const base={themes:[{id:'natural'},{id:'robot'},{id:'hologram'},{id:'hologram-classic'}],svg:theme=>'base:'+theme,capabilities:theme=>({base:theme})};
  const context=vm.createContext({document:{documentElement:{dataset:{mascotPreview:String(preview)}},dispatchEvent:event=>events.push(event)},location:{origin},localStorage:storage,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},addEventListener:(name,callback)=>listeners.set(name,callback),VabesThemeArt:base});
  context.VabesMascotThemes={hostCount:1,refreshMain(theme){renders.push({theme,svg:context.VabesThemeArt.svg(theme,'main')});return {theme};}};
  vm.runInContext(art,context);vm.runInContext(source,context);
  return {context,api:context.VabesMascotPreferences,values,writes,events,listeners,renders,base,failOnce:key=>{failKey=key;}};
}

test('only explicit exact registry IDs with a real 2D skin can save a main companion',()=>{
  const f=fixture();
  assert.deepEqual(Object.keys(f.api.compatibility),registry.characters.map(hero=>hero.id));
  for(const [id,skin]of [['bid','2d'],['missing','2d'],['02-bid','3d-reference'],['02-bid','3d'],['02-bid',undefined],['01-vabes','cyber']]){
    const result=f.api.save(id,{skin});assert.equal(result.ok,false);assert.equal(result.persisted,false);
  }
  assert.equal(f.writes.length,0);assert.equal(f.renders.length,0);assert.equal(f.api.read().profile,null);
});

test('saving each of nine companions commits the profile and legacy theme then applies the same shared artwork',()=>{
  for(const hero of registry.characters){
    const f=fixture({initial:{'runtime.jobs':'keep jobs','chat.history':'keep history'}}),result=f.api.save(hero.id,{skin:'2d'}),theme=f.api.compatibility[hero.id];
    assert.equal(result.ok,true);assert.equal(result.persisted,true);assert.equal(result.applied,true);assert.equal(result.profile.heroId,hero.id);
    assert.equal(f.values.get(THEME),theme);assert.equal(JSON.parse(f.values.get(KEY)).heroId,hero.id);
    assert.equal(f.writes[0][0],THEME);assert.equal(f.writes[1][0],KEY,'profile is the final commit');
    assert.equal(f.values.get('runtime.jobs'),'keep jobs');assert.equal(f.values.get('chat.history'),'keep history');
    assert.equal(result.scope.kind,'browser-origin');assert.equal(result.scope.origin,'http://127.0.0.1:7090');
    const expected=hero.id==='01-vabes'?'base:natural':f.context.VabesTeamArt.svg(hero.id,'main');
    assert.equal(f.renders.at(-1).svg,expected);
    const character=f.context.VabesTeamArt.characters.find(item=>item.id===hero.id);
    if(character.rig)assert.equal(f.context.VabesThemeArt.capabilities(theme),character.rig);
    const unrelated=theme==='robot'?'hologram':'robot';assert.equal(f.context.VabesThemeArt.svg(unrelated),'base:'+unrelated);
    assert.equal(f.events.at(-1).type,'vabes-mascot-main');
  }
});

test('preview save is explicit and origin-local without installing the main bridge or changing its preview facade',()=>{
  const f=fixture({preview:true,origin:'http://127.0.0.1:7094'}),before=f.context.VabesThemeArt;
  const result=f.api.save('04-ori',{skin:'2d'});
  assert.equal(result.ok,true);assert.equal(result.persisted,true);assert.equal(result.applied,false);assert.equal(result.preview,true);
  assert.equal(result.scope.origin,'http://127.0.0.1:7094');assert.equal(f.context.VabesThemeArt,before);assert.equal(before,f.base);assert.equal(f.renders.length,0);
  const app=fixture();assert.equal(app.api.read().profile,null,'another origin has a separate storage area');
});

test('a second-write failure rolls back both preferences and never reports success or applies a new hero',()=>{
  const f=fixture();assert.equal(f.api.save('03-ada',{skin:'2d'}).ok,true);
  const before=new Map(f.values),renders=f.renders.length;f.failOnce(KEY);
  const failed=f.api.save('02-bid',{skin:'2d'});
  assert.equal(failed.ok,false);assert.equal(failed.persisted,false);assert.equal(failed.applied,false);assert.equal(failed.rollbackComplete,true);
  assert.deepEqual(f.values,before);assert.equal(f.api.read().profile.heroId,'03-ada');assert.equal(f.renders.length,renders);
});

test('compatible legacy choices retain the hero while incompatible choices clear it and explicit reset returns to natural',()=>{
  const f=fixture();f.api.save('08-patch',{skin:'2d'});const writes=f.writes.length;
  assert.equal(f.api.reconcileTheme('hologram').ok,true);assert.equal(f.api.read().profile.heroId,'08-patch');assert.equal(f.writes.length,writes);
  const cleared=f.api.reconcileTheme('robot');assert.equal(cleared.ok,true);assert.equal(f.api.read().profile,null);assert.equal(f.values.has(KEY),false);assert.equal(f.values.get(THEME),'robot');assert.equal(f.renders.at(-1).svg,'base:robot');
  f.api.save('06-sofa',{skin:'2d'});assert.equal(f.api.clear().ok,true);assert.equal(f.api.read().profile,null);assert.equal(f.values.get(THEME),'natural');
});

test('same-origin storage changes re-read the committed pair and force the existing theme refresh API',()=>{
  const f=fixture();f.api.save('02-bid',{skin:'2d'});const oldProfile=JSON.parse(f.values.get(KEY));
  f.values.set(KEY,JSON.stringify({...oldProfile,heroId:'04-ori'}));f.listeners.get('storage')({key:KEY});
  assert.equal(f.api.read().profile.heroId,'04-ori');assert.equal(f.renders.at(-1).svg,f.context.VabesTeamArt.svg('04-ori','main'));
  f.values.set(KEY,'{"version":1,"heroId":"not-a-hero","skin":"2d"}');f.listeners.get('storage')({key:KEY});assert.equal(f.api.read().profile,null);assert.equal(f.renders.at(-1).svg,'base:hologram');
});

test('a mismatched or malformed stored profile preserves the legacy default instead of inventing a choice',()=>{
  const f=fixture({initial:{[THEME]:'robot',[KEY]:JSON.stringify({version:1,heroId:'02-bid',skin:'2d',compatibilityTheme:'hologram'})}});
  assert.equal(f.api.read().profile,null);assert.equal(f.context.VabesThemeArt.svg('robot'),'base:robot');assert.equal(f.writes.length,0);
});

test('retired cyber preferences migrate to 2D with the same identity and no unrelated writes',()=>{
  for(const heroId of registry.characters.map(hero=>hero.id)){
    const compatibilityTheme=heroId==='01-vabes'?'natural':heroId==='03-ada'||heroId==='09-adam'?'robot':heroId==='05-evi'?'hologram-classic':'hologram';
    const before={version:1,heroId,skin:'cyber',compatibilityTheme,updatedAt:'2026-11-01T00:00:00.000Z'};
    const f=fixture({initial:{[KEY]:JSON.stringify(before),[THEME]:compatibilityTheme,'chat.history':'unchanged','volume':'0.2'}});
    assert.equal(f.api.read().profile.heroId,heroId);assert.equal(f.api.read().profile.skin,'2d');
    assert.deepEqual(JSON.parse(f.values.get(KEY)),{...before,skin:'2d'});
    assert.deepEqual(f.writes.map(([key])=>key),[KEY]);
    assert.equal(f.values.get('chat.history'),'unchanged');assert.equal(f.values.get('volume'),'0.2');
    const reloaded=fixture({initial:Object.fromEntries(f.values)});
    assert.equal(reloaded.api.read().profile.heroId,heroId);assert.equal(reloaded.writes.length,0);
  }
});

test('the hot-readable settings header is reproducible and leaves the handwritten body unchanged',()=>{
  assert.equal(stripMainBundle('body'),'body');assert.equal(stripMainBundle(MAIN_BUNDLE_START+'\ncontent\n'+MAIN_BUNDLE_END+'\nbody'),'body');
  assert.throws(()=>stripMainBundle(MAIN_BUNDLE_START+'broken'),/Unclosed/);
  assert.equal(bundleMainMascot({check:true}).changed,false);
});
