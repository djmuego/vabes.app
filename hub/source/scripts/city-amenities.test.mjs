import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(relative, require = () => { throw new Error('Unexpected import'); }, globals = {}) {
  const source = fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions:{ target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require, ...globals });
  return exports;
}
const layout = load('../src/layout/cityAmenities.ts');
const origin = {x:0,y:0};
const plain = value => JSON.parse(JSON.stringify(value));

test('all six current objects can be removed and restored at their saved position', () => {
  for (const id of layout.CITY_AMENITY_IDS) {
    const at = {x:1000,y:800};
    const hidden = layout.planCityAmenities(origin, [], [], {[id]:{hidden:true,at}});
    assert.ok(!hidden.some(item => item.id === id));
    const shown = layout.planCityAmenities(origin, [], [], {[id]:{hidden:false,at}});
    const amenity = shown.find(item => item.id === id);
    assert.deepEqual(plain(amenity.at), at);
    assert.deepEqual(plain(amenity.stop), {x:1000,y:847});
  }
});

test('placement rejects objects, protected work slots, invalid coordinates and blocked approach points', () => {
  assert.equal(layout.placeCityAmenity('table', origin, [{left:-20,right:20,top:-20,bottom:20}]), null);
  assert.equal(layout.placeCityAmenity('table', origin, [], [{x:0,y:20}]), null);
  for (const at of [{x:NaN,y:0},{x:Infinity,y:3},{x:50001,y:0}]) assert.equal(layout.placeCityAmenity('table', at, []), null);
  const blocks = [{left:-100,right:100,top:30,bottom:100},{left:-100,right:-70,top:0,bottom:30},{left:70,right:100,top:0,bottom:30},{left:-100,right:100,top:-100,bottom:-70}];
  assert.equal(layout.placeCityAmenity('table', origin, blocks), null);
});

test('stored collision falls back to safe geometry and does not delete the catalogue item', () => {
  const blocks = [{left:900,right:1100,top:700,bottom:900}];
  const items = layout.planCityAmenities(origin, blocks, [], {table:{at:{x:1000,y:800}}});
  const table = items.find(item => item.id === 'table');
  assert.ok(table);
  assert.notDeepEqual(plain(table.at), {x:1000,y:800});
});

test('route guard tests segments, not just route endpoints', () => {
  const block = {left:40,right:80,top:-10,bottom:10};
  assert.equal(layout.amenityPathClear([{x:0,y:0},{x:120,y:0}], [block]), false);
  assert.equal(layout.amenityPathClear([{x:0,y:0},{x:0,y:20},{x:120,y:20}], [block]), true);
  assert.equal(layout.amenityPathClear([{x:50,y:0}], [block]), false);
});

function storeFixture(initial) {
  const memory = new Map(initial ? [['vabes.hub.amenities.v1', JSON.stringify(initial)]] : []);
  let storageEvent;
  const window = { localStorage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)},addEventListener:(name,fn)=>{if(name==='storage')storageEvent=fn;} };
  const store = load('../src/persistence/cityAmenityStore.ts', () => layout, {window});
  return {store,memory,storage:key=>storageEvent({key})};
}

test('store validates schema, known IDs and finite bounded points', () => {
  const {store} = storeFixture();
  assert.deepEqual(plain(store.normalizeCityAmenityPreferences({version:2,items:{table:{hidden:true}}})), {});
  const got = store.normalizeCityAmenityPreferences({version:1,items:{alien:{hidden:true},table:{at:{x:3.7,y:-9.8}},water:{at:{x:Infinity,y:2}},toilet:{hidden:true}}});
  assert.deepEqual(plain(got), {toilet:{hidden:true},table:{hidden:false,at:{x:4,y:-10}}});
});

test('store move/remove/readd persists one stable snapshot and notifies subscribers', () => {
  const {store,memory} = storeFixture();
  let notifications = 0;
  const release = store.subscribeCityAmenities(()=>notifications++);
  store.setCityAmenityPreference('table',{at:{x:600,y:700}});
  const snapshot = store.getCityAmenityPreferences();
  assert.equal(store.getCityAmenityPreferences(),snapshot);
  store.setCityAmenityPreference('table',{hidden:true});
  store.setCityAmenityPreference('table',{hidden:false});
  assert.deepEqual(plain(store.getCityAmenityPreferences().table),{hidden:false,at:{x:600,y:700}});
  assert.deepEqual(JSON.parse(memory.get('vabes.hub.amenities.v1')).items.table,{hidden:false,at:{x:600,y:700}});
  store.resetCityAmenityPreference('table');
  assert.equal(store.getCityAmenityPreferences().table,undefined);
  assert.equal(notifications,4);
  release();
});

test('another-tab updates invalidate the cache; unrelated storage keys do not', () => {
  const {store,memory,storage} = storeFixture();
  const original = store.getCityAmenityPreferences();
  memory.set('vabes.hub.amenities.v1',JSON.stringify({version:1,items:{kiosk:{hidden:true}}}));
  storage('unrelated');
  assert.equal(store.getCityAmenityPreferences(),original);
  storage('vabes.hub.amenities.v1');
  assert.equal(store.getCityAmenityPreferences().kiosk.hidden,true);
});
