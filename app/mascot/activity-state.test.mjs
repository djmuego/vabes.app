import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('./activity-state.js',import.meta.url),'utf8'),context);
const api = context.VabesActivity;
const derive = lanes => api.derive({lanes});
const work = (unit,extra={}) => ({n:1,state:'working',role:'coder',task:{unit},...extra});
const question = extra => ({id:'Q-1',key:'one',kind:'SCOPE',what:'Какую границу выбрать?',answered:null,...extra});

test('ten distinct entries and localized neutral fallback remain available without assets', () => {
  assert.equal(api.entries.length,10);
  assert.equal(new Set(api.entries.map(entry => entry.id)).size,10);
  assert.equal(api.label('testing','en'),'Testing');
  assert.equal(api.label('missing','ru'),'Нет подтверждённой деятельности');
  assert.ok(Object.isFrozen(api.entries));
  assert.ok(api.entries.every(entry => Object.isFrozen(entry) && entry.ru && entry.en && entry.glyph));
});

test('structured current CLAIM units map phases; task text is never parsed', () => {
  const expected = {PLAN:'planning',IMPLEMENT:'coding',FIX:'debugging',REVIEW:'review',POSTREVIEW:'review',TEST:'testing',ANALYSIS:'analysis',SEARCH:'analysis',ARCHITECTURE:'architecture',DOCUMENTATION:'documentation'};
  for (const [unit,id] of Object.entries(expected)) assert.equal(derive([work(unit)]).id,id,unit);
  for (const unit of ['MAP','LANES','DECIDE','RELEASE','BLOCKED','UNKNOWN']) assert.equal(derive([work(unit)]).id,null,unit);
  assert.equal(derive([work('TEST',{task:{title:'IMPLEMENT coding test review'}})]).id,'coding');
  assert.equal(derive([{state:'working',task:{text:'Implement and test all architecture'}}]).id,null);
});

test('current phase wins over role and conflicting explicit phases stay neutral', () => {
  assert.equal(derive([work('IMPLEMENT',{phase:'testing'})]).id,'testing');
  assert.equal(derive([work('IMPLEMENT',{activity:'analysis',phase:'SEARCH'})]).id,'analysis');
  assert.equal(derive([work('IMPLEMENT',{activity:'analysis',phase:'testing'})]).id,null);
  assert.equal(derive([work('IMPLEMENT',{phase:'unknown'})]).id,null);
  assert.equal(derive([{state:'working',role:'constructor'}]).id,null);
  assert.equal(derive([{state:'working',role:'ревью + код'}]).id,null);
});

test('broad roles need active work and do not override unknown concrete task units', () => {
  const expected = {planner:'planning',analyst:'analysis',coder:'coding',architect:'architecture',tester:'testing',debugger:'debugging',reviewer:'review',documenter:'documentation','архитектор':'architecture'};
  for (const [role,id] of Object.entries(expected)) assert.equal(derive([{state:'working',role}]).id,id,role);
  assert.equal(derive([work('RELEASE')]).id,null);
  assert.equal(derive([{state:'stopped',power:'off',role:'coder',task:{unit:'IMPLEMENT'}}]).id,null);
});

test('historical output and resource alerts never fabricate current testing or a provider quota', () => {
  const snapshot = {machine:{ramFreeGB:1},attention:[{text:'RAM waiting: provider limit'}],lanes:[{state:'stopped',power:'off',lastResult:{type:'REVIEW'},recent:[{unit:'TEST'}],waiting:'quota',role:'tester'}]};
  assert.equal(api.derive(snapshot).id,null);
  assert.equal(api.derive({lanes:[{state:'working',lastResult:{type:'TEST'},recent:[{unit:'REVIEW'}]}]}).id,null);
  const result = api.derive({lanes:[{state:'pause',waiting:'RAM slot'}]});
  assert.equal(result.id,'waiting');
  assert.equal(result.reason,'current-wait');
});

test('multi-lane agreement can be represented but unknown or conflicting work is neutral', () => {
  assert.equal(derive([work('TEST'),work('TEST',{n:2})]).id,'testing');
  assert.equal(derive([work('TEST'),work('IMPLEMENT',{n:2})]).id,null);
  assert.equal(derive([work('TEST'),{n:2,state:'working'}]).id,null);
  assert.equal(derive([work('TEST'),{n:2,state:'idle',role:'coder'}]).id,'testing');
});

test('pending owner questions take precedence and preserve their meaningful message', () => {
  const snapshot = {decisions:[question()],lanes:[work('TEST',{state:'stuck'}),{state:'cap'}]};
  const before = JSON.stringify(snapshot),result = api.derive(snapshot);
  assert.equal(result.id,'owner-decision');
  assert.equal(result.text,'Какую границу выбрать?');
  assert.equal(result.source,'decision:one/Q-1');
  assert.equal(JSON.stringify(snapshot),before);
  assert.equal(api.derive({...snapshot,decisions:[question({answered:{at:123,text:'Confirmed'}})]}).id,'debugging');
  assert.equal(api.derive({decisions:[{id:'Q'},{what:'Missing ID'},question({closed:true})]}).id,null);
});

test('actual handoff follows policy; sensitive boundaries remain with the owner', () => {
  const escalated = question({escalated:{at:123}}),policy = {enabled:true,mode:'architect'};
  assert.equal(api.derive({attentionPolicy:policy,decisions:[escalated]}).id,null);
  assert.equal(api.derive({attentionPolicy:policy,decisions:[question()]}).id,'owner-decision');
  assert.equal(api.derive({attentionPolicy:{enabled:false,mode:'manual'},decisions:[escalated]}).id,'owner-decision');
  for (const kind of ['MONEY','ACCESS','PROD','DATA']) assert.equal(api.derive({attentionPolicy:policy,decisions:[{...escalated,kind}]}).id,'owner-decision',kind);
  assert.equal(api.derive({attentionPolicy:policy,decisions:[{...escalated,requiresOwner:true}]}).id,'owner-decision');
  assert.equal(api.derive({decisions:[question({requiresOwner:false})]}).id,null);
});

test('current errors and limits are explicit, with generic waiting separately labeled', () => {
  assert.equal(derive([{n:3,state:'stuck'}]).id,'debugging');
  assert.equal(derive([{n:3,state:'stopped',power:'down'}]).id,'debugging');
  assert.equal(derive([{state:'provider-limit',providerLimit:{active:true}}]).reason,'current-provider-limit');
  assert.equal(derive([{state:'cap'}]).reason,'current-iteration-cap');
  assert.equal(derive([{state:'working',providerLimit:{active:false},role:'tester'}]).id,'testing');
  for (const state of ['idle','pause','hold','waiting']) assert.equal(derive([{state}]).reason,'current-wait');
});

test('offline, stale, empty or malformed snapshots never reuse historical activity', () => {
  for (const snapshot of [null,undefined,[],{},'working',{lanes:'coding'},{connected:false,lanes:[work('TEST')]},{offline:true,decisions:[question()]},{stale:true,lanes:[work('IMPLEMENT')]}]) assert.equal(api.derive(snapshot).id,null);
});

test('runtime icon manifest links every 96/192 lossless WebP to its unmodified source PNG', () => {
  const root = new URL('../../brand/mascot/activity-icons-v01/',import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL('runtime/manifest.json',root),'utf8'));
  assert.equal(manifest.assets.length,10);
  const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  for (const entry of manifest.assets) {
    const original = fs.readFileSync(new URL(entry.id+'.png',root));
    assert.equal(hash(original),entry.source_sha256);
    assert.deepEqual(entry.variants.map(v => v.width),[96,192]);
    for (const variant of entry.variants) {
      const bytes = fs.readFileSync(new URL('runtime/'+variant.file,root));
      assert.equal(bytes.subarray(0,4).toString(),'RIFF');
      assert.equal(bytes.subarray(8,12).toString(),'WEBP');
      assert.equal(bytes.subarray(12,16).toString(),'VP8L');
      assert.equal(bytes.length,variant.bytes);
      assert.equal(hash(bytes),variant.sha256);
      assert.deepEqual(variant.alpha_extrema,[0,255]);
      assert.ok(variant.bytes < original.length / 5);
    }
  }
});
