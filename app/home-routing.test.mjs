import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('./home-routing.js',import.meta.url),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
function fixture(saved=null){
 const values=new Map(saved?[["vabes.home.routing.v1",typeof saved==='string'?saved:JSON.stringify(saved)]]:[]),events=[];
 const localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 const context={localStorage,document:{dispatchEvent:event=>events.push(event)},CustomEvent:class{constructor(type,init){this.type=type;this.detail=init?.detail;}},Object,Set,JSON,Array,String,Number,Math};context.globalThis=context;
 vm.runInNewContext(source,context);
 return {api:context.VabesHomeRouting,values,events,reload:()=>fixture(values.get('vabes.home.routing.v1'))};
}

test('Russian and English registry roles route in planning, code, review, deploy order',()=>{
 const {api}=fixture();
 assert.deepEqual([...api.infer([{role:'reviewer'},{role:'Разработка и инструменты'},{role:'architect'},{role:'DevOps · выпуск'}])],['04-ori','03-ada','05-evi','02-bid']);
 assert.deepEqual([...api.infer([{role:'ревью + код'},{role:'код'},{role:'планы + код'},{role:'код + ревью'},{role:'архитектура'},{role:'дизайн'}])],['04-ori','03-ada','05-evi']);
});

test('compound role labels can add several real primary intermediaries',()=>{
 const {api}=fixture();
 assert.deepEqual([...api.infer([{role:'Планирование и разработка, проверка безопасности и DevOps'}])],['04-ori','03-ada','05-evi','02-bid']);
 assert.deepEqual([...api.infer([{role:'unknown worker'}])],[]);
});

test('project and provider sources select only matching real lanes',()=>{
 const {api}=fixture(),data={lanes:[
  {n:4,key:'alpha',vendor:'codex',model:'gpt',role:'coder'},
  {n:5,key:'alpha',vendor:'claude',model:'sonnet',role:'reviewer'},
  {n:8,key:'beta',vendor:'codex',model:'other',role:'architect'}
 ]};
 assert.deepEqual(plain(api.resolve('project:alpha',data)),{heroIds:['03-ada','05-evi'],mode:'role',lanes:[4,5],summaryRu:'Разработка → Проверка'});
 assert.deepEqual(plain(api.resolve('provider:codex|gpt',data)),{heroIds:['03-ada'],mode:'role',lanes:[4],summaryRu:'Разработка'});
});

test('manual routing persists, deduplicates, rejects invalid IDs, and resets to role inference',()=>{
 const first=fixture(),data={lanes:[{n:19,key:'alpha',role:'coder'}]};
 assert.deepEqual(plain(first.api.set('project:alpha',['05-evi','05-evi','01-vabes','bad','04-ori'])),{ok:true,persisted:true});
 const second=first.reload();
 assert.deepEqual([...second.api.read('project:alpha',data)],['05-evi','04-ori']);
 assert.deepEqual(plain(second.api.resolve('project:alpha',data)),{heroIds:['05-evi','04-ori'],mode:'manual',lanes:[19],summaryRu:'Проверка → Планирование · вручную'});
 assert.deepEqual(plain(second.api.set('project:alpha',null)),{ok:true,persisted:true});
 assert.deepEqual(plain(second.api.resolve('project:alpha',data)),{heroIds:['03-ada'],mode:'role',lanes:[19],summaryRu:'Разработка'});
 assert.equal(second.events.at(-1).type,'vabes-home-routing');
});

test('unknown sources resolve directly and empty manual route remains explicit',()=>{
 const {api}=fixture();
 assert.deepEqual(plain(api.resolve('workspace:all',{lanes:[{n:1,key:'x',role:'coder'}]})),{heroIds:[],mode:'direct',lanes:[],summaryRu:'Напрямую к главному агенту'});
 api.set('project:x',[]);
 assert.equal(api.resolve('project:x',{lanes:[{n:2,key:'x',role:'coder'}]}).mode,'manual');
 assert.deepEqual([...api.resolve('project:x',{lanes:[{n:2,key:'x',role:'coder'}]}).heroIds],[]);
});
