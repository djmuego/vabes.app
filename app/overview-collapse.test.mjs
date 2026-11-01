import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('./overview-collapse.js', import.meta.url), 'utf8');
const storageKey = 'tb6.overview.collapsedProjects';

class Element {
  constructor(tag, doc) { this.tagName=tag;this.ownerDocument=doc;this.children=[];this.parentNode=null;this.attributes=new Map();this.events=new Map();this.className='';this._text='';this.hidden=false; }
  get childNodes() { return this.children; }
  get classList() { const node=this;return {contains:value=>node.className.split(/\s+/).includes(value),toggle(value,on){const set=new Set(node.className.split(/\s+/).filter(Boolean));if(on)set.add(value);else set.delete(value);node.className=[...set].join(' ');}}; }
  appendChild(child) { if(child.parentNode){const list=child.parentNode.children;list.splice(list.indexOf(child),1);}this.children.push(child);child.parentNode=this;return child; }
  replaceChildren(...children) { for(const child of this.children)child.parentNode=null;this.children=[];for(const child of children)this.appendChild(child); }
  set textContent(value) { this.replaceChildren();this._text=String(value); }
  get textContent() { return this._text+this.children.map(child=>child.textContent).join(''); }
  set innerHTML(value) { this._html=value;this.replaceChildren(); }
  get innerHTML() { return this._html||''; }
  setAttribute(key,value) { this.attributes.set(key,String(value));if(key==='class')this.className=String(value); }
  getAttribute(key) { return this.attributes.get(key)??null; }
  matches(token) { if(token.startsWith('.'))return this.classList.contains(token.slice(1));if(token.startsWith('['))return this.attributes.has(token.slice(1,-1));return this.tagName===token; }
  querySelectorAll(selector) { const tokens=selector.split(/\s+/);const walk=node=>node.children.flatMap(child=>[child,...walk(child)]);return walk(this).filter(node=>{if(!node.matches(tokens.at(-1)))return false;let parent=node.parentNode;for(let i=tokens.length-2;i>=0;i--){while(parent&&!parent.matches(tokens[i]))parent=parent.parentNode;if(!parent)return false;parent=parent.parentNode;}return true;}); }
  querySelector(selector) { return this.querySelectorAll(selector)[0]||null; }
  addEventListener(type,fn) { if(!this.events.has(type))this.events.set(type,[]);this.events.get(type).push(fn); }
  click() { let stopped=false;const event={target:this,stopPropagation(){stopped=true;}};for(let node=this;node&&!stopped;node=node.parentNode)for(const fn of node.events.get('click')||[])fn(event); }
}
function setup(store=new Map(), denied=false) {
  const doc={};doc.head=new Element('head',doc);doc.createElement=tag=>new Element(tag,doc);doc.getElementById=id=>[doc.head,...doc.head.querySelectorAll('style')].find(node=>node.id===id)||null;
  doc.defaultView={localStorage:{getItem(key){if(denied)throw Error('denied');return store.get(key)??null;},setItem(key,value){if(denied)throw Error('denied');store.set(key,value);}}};
  const host=new Element('host',doc);const context=vm.createContext({});vm.runInContext(source,context);
  const make=(tag,cls,parent,text)=>{const node=doc.createElement(tag);node.className=cls;if(text)node.textContent=text;parent?.appendChild(node);return node;};
  function section(key,name,{tone='green',count='2 из 3',power=true}={}) {
    const card=make('section','ovp',host);card.setAttribute('data-overview-project',key);const head=make('div','project-head',card),identity=make('div','project-identity',head);make('h2','',identity,name);make('p','project-goal',identity,'A long goal');const controls=make('div','project-controls',head);
    let action;if(power){action=make('button','pw g-'+tone,controls);action.setAttribute('data-pw',key);make('span','cnt',action,count);}const nested=make('button','nested-action',controls,'Open agents');make('div','project-brief',card,'Project details');make('div','lrow',card,'Lane details');return{card,action,nested};
  }
  return {doc,host,store,section,decorate:(data=[],language='ru')=>context.VabesOverviewCollapse.decorate(host,data,language)};
}
const toggle=card=>card.querySelector('.voc-toggle');
const details=card=>card.querySelector('.voc-details');

test('each project collapses independently into one summary while preserving detail actions',()=>{
  const d=setup(),a=d.section('a','Alpha'),b=d.section('b','Beta');let nested=0,outer=0;a.nested.addEventListener('click',()=>nested++);a.card.addEventListener('click',()=>outer++);d.decorate();
  assert.equal(toggle(a.card).type,'button');assert.equal(toggle(a.card).getAttribute('aria-expanded'),'true');assert.equal(toggle(a.card).getAttribute('aria-controls'),details(a.card).id);assert.equal(a.card.querySelectorAll('h2').length,1);
  a.nested.click();assert.equal(nested,1);assert.equal(toggle(a.card).getAttribute('aria-expanded'),'true');toggle(a.card).click();assert.equal(outer,1);assert.equal(details(a.card).hidden,true);assert.equal(details(b.card).hidden,false);assert.equal(a.card.querySelector('.voc-summary h2').textContent,'Alpha');assert.match(a.card.querySelector('.voc-status').textContent,/2\/3/);
  toggle(a.card).click();assert.equal(details(a.card).hidden,false);assert.equal(a.card.querySelector('.nested-action'),a.nested);a.nested.click();assert.equal(nested,2);
});

test('stable keys survive refreshed DOM, changed names, order and browser reload',()=>{
  const store=new Map(),d=setup(store);let a=d.section('a','Alpha');d.section('b','Beta');d.decorate();toggle(a.card).click();
  d.host.replaceChildren();const b=d.section('b','Beta');a=d.section('a','Renamed Alpha',{tone:'red',count:'1 of 4'});d.decorate();assert.equal(details(a.card).hidden,true);assert.equal(details(b.card).hidden,false);assert.equal(a.card.querySelector('.voc-status').getAttribute('data-tone'),'red');assert.match(a.card.querySelector('.voc-status').textContent,/1\/4/);
  const reload=setup(store),again=reload.section('a','Renamed Alpha');reload.section('b','Beta');reload.decorate([], 'en');assert.equal(details(again.card).hidden,true);assert.equal(toggle(again.card).getAttribute('aria-label'),'Expand project Renamed Alpha');assert.deepEqual(JSON.parse(store.get(storageKey)),['a']);
});

test('deleted projects are pruned and newly added or re-added keys start expanded',()=>{
  const d=setup();const a=d.section('a','Alpha');d.decorate();toggle(a.card).click();d.host.replaceChildren();const b=d.section('b','Beta');d.decorate();assert.deepEqual(JSON.parse(d.store.get(storageKey)),[]);assert.equal(details(b.card).hidden,false);const again=d.section('a','Alpha');d.decorate();assert.equal(details(again.card).hidden,false);
  d.host.replaceChildren();d.decorate();assert.equal(d.host.children.length,0);assert.deepEqual(JSON.parse(d.store.get(storageKey)),[]);
});

test('repeated decoration updates language and status without duplicate controls or styles',()=>{
  const d=setup(),a=d.section('__proto__','Project <name>',{tone:'gray',count:'0 из 0'});d.decorate();const first=toggle(a.card);d.decorate([{key:'__proto__',status:{blocker:'Needs owner'}}],'en');assert.equal(toggle(a.card),first);assert.equal(a.card.querySelectorAll('.voc-toggle').length,1);assert.equal(d.doc.head.children.length,1);assert.equal(a.card.querySelector('.voc-status').getAttribute('data-tone'),'amber');assert.match(a.card.querySelector('.voc-status').textContent,/Stopped.*blocker/);first.click();assert.equal(first.getAttribute('aria-label'),'Expand project Project <name>');assert.deepEqual(JSON.parse(d.store.get(storageKey)),['__proto__']);
});

test('invalid or unavailable storage never blocks disclosure and unknown status stays explicit',()=>{
  for(const raw of ['{broken','{}','[null,9,""]']){const d=setup(new Map([[storageKey,raw]])),a=d.section('a','Alpha',{power:false});d.decorate();assert.equal(details(a.card).hidden,false);assert.equal(a.card.querySelector('.voc-status').textContent,'Нет статуса');toggle(a.card).click();assert.equal(details(a.card).hidden,true);}
  const d=setup(new Map(),true),a=d.section('a','Alpha');assert.doesNotThrow(()=>d.decorate());toggle(a.card).click();d.decorate();assert.equal(details(a.card).hidden,true);toggle(a.card).click();assert.equal(details(a.card).hidden,false);
});

test('missing hosts and sections without a stable key or heading are harmless',()=>{
  const d=setup(),noKey=d.section('','No key'),noHeading=d.section('b','Beta');noHeading.card.querySelector('.project-identity').replaceChildren();d.decorate();assert.equal(noKey.card.querySelector('.voc-toggle'),null);assert.equal(noHeading.card.querySelector('.voc-toggle'),null);
  const context=vm.createContext({});vm.runInContext(source,context);assert.doesNotThrow(()=>context.VabesOverviewCollapse.decorate(null));
});
