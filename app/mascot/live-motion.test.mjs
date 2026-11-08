import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./live-motion.js',import.meta.url),'utf8');
function harness() {
 const values = new Map();
 const scope = vm.createContext({localStorage:{getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)}});
 vm.runInContext(source,scope);
 const api = scope.VabesLiveMotion;
 let time = 0;
 const motion = api.create({now:()=>time,random:()=>0});
 const calls = [];
 const director = {active:false,step(){this.active=false;}};
 const play = id => {calls.push(id);director.active=true;return true;};
 const adapter = {director,configure(){},play,playCue:play,stop(){director.active=false;}};
 return {
  api,values,calls,observe:motion.observe,
  advance:ms=>{time+=ms;},
  tick:(context={})=>motion.tick(adapter,{visible:true,...context}),
  settle:()=>{director.active=false;},
  director
 };
}

test('new snapshot facts queue once by priority and passive waits stay silent',()=>{
 const h=harness();
 h.observe({decisions:[{id:'old',key:'p'}]});
 h.tick();
 assert.deepEqual(h.calls,[]);
 const snapshot = {
  decisions:[{id:'old',key:'p'},{id:'new',key:'p'}],
  lanes:[{n:1,state:'stuck'},{n:2,state:'resource-wait'},{n:3,state:'env-busy'}],
  guard:{events:[{n:4,t:100,text:'AUTO-STOP'}]},
  releasesToday:[{n:5,t:100}]
 };
 h.observe(snapshot);
 h.tick({blocked:true});
 assert.deepEqual(h.calls,[]);
 for (let i=0;i<4;i++){h.settle();h.tick();}
 assert.deepEqual(h.calls,['owner-question','stuck','guard','complete']);
 h.observe({...snapshot,guard:{events:[...snapshot.guard.events,{n:4,t:200,text:'AUTO-STOP'}]}});
 h.settle();h.tick();
 assert.equal(h.calls.length,4);
});

test('higher-priority facts replace idle; connection edges and speech gating are explicit',()=>{
 const h=harness();
 h.observe({});h.tick();
 h.advance(65000);h.tick();
 assert.equal(h.calls[0],'playful');
 h.observe({decisions:[{key:'p',id:'new'}]});h.tick();
 assert.equal(h.calls.at(-1),'owner-question');
 h.tick({blocked:true});
 assert.equal(h.director.active,false);
 h.observe(null);h.tick();
 assert.equal(h.calls.at(-1),'connectionlost');
 h.settle();h.observe({});h.tick();
 assert.equal(h.calls.at(-1),'reconnected');
});

test('idle honors the switch, personality, reduced motion and the two quiet stages',()=>{
 const h=harness();
 h.api.save(h.api.CHARACTER_KEY,'playful');
 h.observe({});h.tick();
 h.advance(45000);h.tick();
 h.settle();h.advance(45000);h.tick();
 assert.deepEqual(h.calls,['dance','juggle']);
 h.settle();h.tick({quiet:true});
 h.settle();h.tick({quiet:true});
 h.settle();h.tick({quiet:true});
 assert.deepEqual(h.calls,['dance','juggle','sleepy','sleep']);
 h.api.save(h.api.LIVE_KEY,'off');
 h.tick();h.advance(120000);h.tick({reduced:true});h.tick();
 assert.equal(h.calls.length,4);
});
