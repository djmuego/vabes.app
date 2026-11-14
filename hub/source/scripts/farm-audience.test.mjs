import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function fixture(initial, storageUnavailable = false) {
  const key = 'vabes.hub.farm-audience.v1';
  const memory = new Map(initial === undefined ? [] : [[key, typeof initial === 'string' ? initial : JSON.stringify(initial)]]);
  let onStorage;
  const window = {
    localStorage: {
      getItem: k => { if (storageUnavailable) throw new Error('Unavailable'); return memory.get(k) ?? null; },
      setItem: (k, v) => { if (storageUnavailable) throw new Error('Unavailable'); memory.set(k, v); },
    },
    addEventListener: (name, fn) => { if (name === 'storage') onStorage = fn; },
  };
  const source = fs.readFileSync(new URL('../src/persistence/farmAudience.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const exports = {};
  vm.runInNewContext(code, {exports, window});
  return {api:exports,memory,key,storage:event => onStorage(event)};
}

test('nineteen and twenty map to distinct bands; missing and malformed ages do not unlock', () => {
  const {api} = fixture();
  assert.equal(api.farmAudienceFromAge(19),'under20');
  assert.equal(api.farmAudienceFromAge(20),'20plus');
  for (const age of [null,undefined,'20',NaN,Infinity,-1,121,19.9]) assert.equal(api.farmAudienceFromAge(age),'unknown');
  for (const band of [undefined,null,'adult','18plus','20','__proto__',{},true]) assert.equal(api.normalizeFarmAudience(band),'unknown');
});

test('only explicit20plus allows hemp, all other plants remain available', () => {
  const {api} = fixture();
  for (const audience of ['unknown','under20']) {
    assert.equal(api.resolveGardenStyle('hemp',audience),'sunflower');
    assert.equal(api.isGardenStyleVisible('hemp',audience),false);
  }
  assert.equal(api.resolveGardenStyle('hemp','20plus'),'hemp');
  for (const plant of ['sunflower','rose','oak','tree','wisdom','tomato','berry']) {
    for (const audience of ['unknown','under20','20plus']) {
      assert.equal(api.resolveGardenStyle(plant,audience),plant);
      assert.equal(api.isGardenStyleVisible(plant,audience),true);
    }
  }
});

test('invalid or legacy stored profiles default to ordinary flowers', () => {
  for (const value of [undefined,'badjson',{version:2,band:'20plus'},{version:1,band:'adult'},null,20]) {
    const {api} = fixture(value);
    assert.equal(api.getFarmAudience(),'unknown');
  }
  assert.equal(fixture({version:1,band:'20plus'}).api.getFarmAudience(),'20plus');
});

test('age changes update subscribers, persist only a band and reload correctly', () => {
  const {api,memory,key} = fixture();
  let calls = 0;
  const unsubscribe = api.subscribeFarmAudience(() => calls++);
  api.setFarmAudience('20plus');
  api.setFarmAudience('20plus');
  assert.equal(calls,1);
  assert.deepEqual(JSON.parse(memory.get(key)),{version:1,band:'20plus'});
  assert.equal(fixture(memory.get(key)).api.getFarmAudience(),'20plus');
  api.setFarmAudience('under20');
  assert.equal(api.getFarmAudience(),'under20');
  assert.equal(calls,2);
  unsubscribe();
  api.setFarmAudience('unknown');
  assert.equal(calls,2);
});

test('cross-tab downgrade and clear remove adult presentation immediately', () => {
  const {api,memory,key,storage} = fixture({version:1,band:'20plus'});
  assert.equal(api.getFarmAudience(),'20plus');
  let calls = 0;
  api.subscribeFarmAudience(() => calls++);
  memory.set(key,JSON.stringify({version:1,band:'under20'}));
  storage({key:'unrelated'});
  assert.equal(api.getFarmAudience(),'20plus');
  storage({key});
  assert.equal(api.getFarmAudience(),'under20');
  memory.clear();
  storage({key:null});
  assert.equal(api.getFarmAudience(),'unknown');
  assert.equal(calls,2);
});

test('unavailable browser storage stays safe and supports a session preference', () => {
  const {api} = fixture(undefined,true);
  assert.equal(api.getFarmAudience(),'unknown');
  api.setFarmAudience('under20');
  assert.equal(api.getFarmAudience(),'under20');
});
