import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS_CATEGORIES, materialsCategoryForLegacyId, projectMaterialsView } from './project-materials-catalog.mjs';
const projectId='pulsatoria';
const item=(id,category,extra={})=>({projectId,id,category,title:`Материал ${id}`,description:'Рабочий документ',tags:['план'],visibility:'project',kind:'file',sourceState:'available',openId:`doc:${id}`,...extra});
const snapshot=(items,extra={})=>({projectId,state:'ready',items,...extra});
const view=(snap,options={})=>projectMaterialsView({projectId,snapshot:snap,...options});

test('six old sections map to one category model without changing source data',()=>{
 const rows=MATERIALS_CATEGORIES.map((c,i)=>item(`item${i}`,c));const input=snapshot(rows,{ownerAuthorized:true});const before=JSON.stringify(input);
 for(const [i,c] of MATERIALS_CATEGORIES.entries()){assert.equal(materialsCategoryForLegacyId(`knowledge-${c}`),c);const result=view(input,{category:c,includeOwner:true});assert.equal(result.state,'ready');assert.deepEqual(result.items.map(x=>x.id),[`item${i}`]);}
 assert.equal(materialsCategoryForLegacyId('knowledge-unknown'),null);assert.equal(materialsCategoryForLegacyId('toString'),null);assert.equal(JSON.stringify(input),before);
});

test('search and filter use project scoped available and missing records',()=>{
 const rows=[item('guide','methodologies',{title:'Настройка проекта',tags:['Запуск']}),item('repo','repos',{kind:'reference',sourceState:'missing',openId:'ignored'})];
 assert.deepEqual(view(snapshot(rows),{query:'зАпУсК'}).items.map(x=>x.id),['guide']);
 assert.deepEqual(view(snapshot(rows),{query:'repo',category:'repos'}).items[0].open,null);
 assert.equal(view(snapshot(rows),{query:'несовпадение'}).state,'no-results');
 assert.equal(view(snapshot([])).state,'empty');
 assert.equal(view({projectId,state:'unavailable'}).state,'unavailable');
});

test('owner prompts are hidden by default and require both server authorization and explicit selection',()=>{
 const rows=[item('public','prompts'),item('owner','owner-prompts'),item('restricted','skills',{visibility:'owner'})];
 for(const opts of [{},{includeOwner:true}]) assert.deepEqual(view(snapshot(rows),opts).items.map(x=>x.id),['public']);
 assert.deepEqual(view(snapshot(rows,{ownerAuthorized:true})).items.map(x=>x.id),['public']);
 assert.deepEqual(view(snapshot(rows,{ownerAuthorized:true}),{includeOwner:true}).items.map(x=>x.id),['public','owner','restricted']);
});

test('cross-project and malformed snapshots fail closed without exposing records or open targets',()=>{
 const valid=item('valid','skills');
 for(const snap of [snapshot([valid,item('foreign','repos',{projectId:'webmoon'})]),snapshot([valid,valid]),snapshot([item('bad','skills',{openId:'../../private'})]),snapshot([item('bad','skills',{visibility:'public'})]),snapshot([item({toString:()=> 'forged'},'skills')]),{projectId:'webmoon',state:'ready',items:[valid]},null]) {
  const result=view(snap,{includeOwner:true});assert.equal(result.state,'unavailable');assert.deepEqual(result.items,[]);
 }
 assert.equal(projectMaterialsView({projectId:'../other',snapshot:snapshot([])}).state,'unavailable');
});

test('only opaque viewer handles are returned, failures carry no open action',()=>{
 const input=item('one','repos',{kind:'reference',url:'https://example.invalid/secret',path:'private/path',sourceState:'available'});
 const result=view(snapshot([input,item('two','skills',{sourceState:'unavailable'})]));
 assert.deepEqual(result.items[0].open,{kind:'reference',id:'doc:one'});assert.equal(result.items[1].open,null);
 assert.ok(!JSON.stringify(result).includes('example.invalid'));assert.ok(!JSON.stringify(result).includes('private/path'));
});

test('each of five synthetic project snapshots remains isolated',()=>{
 for(const key of ['vabes','pulsatoria','webmoon','red-hub','luna']) {
  const row={...item('guide','skills'),projectId:key};const snap={projectId:key,state:'ready',items:[row]};
  const result=projectMaterialsView({projectId:key,snapshot:snap});assert.equal(result.state,'ready');assert.equal(result.projectId,key);assert.equal(result.items[0].id,'guide');
  assert.equal(projectMaterialsView({projectId:key==='vabes'?'luna':'vabes',snapshot:snap}).state,'unavailable');
 }
});
