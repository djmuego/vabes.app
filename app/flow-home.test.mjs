import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('./flow-home.js',import.meta.url),'utf8');
function api(){const context=vm.createContext({console});vm.runInContext(source,context);return context.VabesFlowHome;}
const data={projects:[{key:'one',name:'Project One'},{key:'two',name:'Project Two'}],lanes:[{n:1,key:'one',project:'Project One',vendor:'codex',model:'configured-model',role:'coder',state:'working'},{n:2,key:'one',vendor:'claude',role:'architect',state:'idle',letter:'O'}],attentionPolicy:{mode:'manual'},decisions:[{key:'one',id:'Q-1',since:'2026-11-01',what:'Owner question',answered:null}]};
test('unknown sender stays a project source; actual provider/model nodes remain separate',()=>{
  const view=api().derive(data);assert.equal(view.counts.working,1);assert.equal(view.counts.pending,1);assert.equal(view.decisions[0].sourceKnown,false);assert.equal(view.decisions[0].sourceId,'project:one');assert.equal(view.right.length,2);assert.equal(view.center.label,'Решаете вы');assert.ok(view.right.some(n=>n.model==='configured-model'));
  const known=api().derive({...data,decisions:[{...data.decisions[0],n:1}]});assert.equal(known.decisions[0].sourceKnown,true);assert.ok(known.decisions[0].sourceId.startsWith('provider:codex'));
});
test('handoff and thinking require actual metadata and matching architect activity',()=>{
  const flow=api();let view=flow.derive({...data,attentionPolicy:{mode:'architect'}});assert.equal(view.counts.queued,0);assert.notEqual(view.center.emotion,'thinking');assert.equal(view.center.label,'Режим архитектора');
  const queued={...data,attentionPolicy:{mode:'after-delay',afterMinutes:30},decisions:[{...data.decisions[0],escalated:{at:123}}]};view=flow.derive(queued);assert.equal(view.counts.queued,1);assert.notEqual(view.center.emotion,'thinking');
  view=flow.derive({...queued,lanes:data.lanes.map(l=>l.n===2?{...l,state:'working'}:l)});assert.equal(view.center.emotion,'thinking');assert.match(view.center.label,/активен/);
  view=flow.derive({...queued,lanes:data.lanes.map(l=>l.n===2?{...l,key:'two',state:'working'}:l)});assert.notEqual(view.center.emotion,'thinking');
});
test('completed means recorded answers, not releases or an inferred approval',()=>{
  const flow=api(),view=flow.derive({...data,summary:{releasesToday:99},decisions:[data.decisions[0],{key:'two',id:'Q-1',since:'2026-11-01',answered:{at:123,text:'Actual answer'},escalated:{at:100}}]});
  assert.equal(view.counts.pending,1);assert.equal(view.counts.completed,1);assert.equal(view.counts.queued,0);assert.equal(view.answerKeys.length,1);assert.equal(view.decisions.length,2);
  const noTime=flow.derive({...data,attentionPolicy:{mode:'after-delay'}});assert.ok(!noTime.center.detail.includes('0 мин'));
});
test('large registries aggregate within the node budget without losing questions/counts',()=>{
  const projects=Array.from({length:40},(_,n)=>({key:'p'+n,name:'P'+n})),lanes=projects.map((p,n)=>({n:n+1,key:p.key,vendor:'provider-'+n,model:'m'+n,state:'working'})),decisions=projects.map(p=>({key:p.key,id:'Q',since:'same',answered:null}));const view=api().derive({projects,lanes,decisions},{maxNodes:10});
  assert.ok(view.nodes.length<=10);assert.equal(view.counts.pending,40);assert.equal(view.counts.working,40);assert.equal(view.left.reduce((sum,n)=>sum+n.pending,0),40);assert.ok(view.decisions.every(d=>view.nodes.some(n=>n.id===d.displaySourceId)));
  assert.equal(api().derive({}).empty,true);assert.equal(api().derive({}).nodes.length,0);
});

class Element {
  constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.attributes=new Map();this.dataset={};this.style={cssText:'',setProperty(){}};this.events=new Map();this.className='';this.textContent='';this.parentNode=null;this.pointer={x:0,y:0};this.draws=[];this.mood='calm';}
  appendChild(child){this.children.push(child);child.parentNode=this;return child;}
  append(...children){for(const child of children)this.appendChild(child);}
  replaceChildren(...children){this.children=[];for(const child of children)this.appendChild(child);}
  setAttribute(key,value){this.attributes.set(key,String(value));if(key==='class')this.className=String(value);}
  getAttribute(key){return this.attributes.get(key)??null;}
  hasAttribute(key){return this.attributes.has(key);}
  removeAttribute(key){this.attributes.delete(key);}
  addEventListener(type,fn){if(!this.events.has(type))this.events.set(type,new Set());this.events.get(type).add(fn);}
  removeEventListener(type,fn){this.events.get(type)?.delete(fn);}
  dispatch(type,event={}){for(const fn of this.events.get(type)||[])fn(event);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);}
  getBoundingClientRect(){return{width:this.tagName==='host'?this.width||1100:240,height:240,left:0,top:0};}
  setEmotion(value){this.mood=value;}
  setWaiting(value){this.waiting=value;}
  draw(time,dt,moving){this.draws.push({time,dt,moving});}
}
class CustomEvent{constructor(type,init={}){this.type=type;this.detail=init.detail;}}
function dom({width=1100,reduced=false}={}){
  const frames=new Map();let serial=0,time=0;const media={matches:reduced,events:new Map(),addEventListener(type,fn){this.events.set(type,fn);},removeEventListener(type){this.events.delete(type);}};
  const document=new Element('document');document.ownerDocument=document;document.hidden=false;document.head=new Element('head',document);document.createElement=tag=>new Element(tag,document);document.createElementNS=(_,tag)=>new Element(tag,document);document.getElementById=id=>document.head.children.find(e=>e.id===id)||null;document.dispatchEvent=ev=>document.dispatch(ev.type,ev);
  const window={performance:{now:()=>time},matchMedia:()=>media,localStorage:{getItem:()=>null},requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)};document.defaultView=window;const host=new Element('host',document);host.width=width;const context=vm.createContext({console,CustomEvent,globalThis:{}});context.globalThis=context;vm.runInContext(source,context);
  const walk=node=>[node,...node.children.flatMap(walk)];return{document,window,media,host,flow:context.VabesFlowHome,frames,all:()=>walk(host),flush(now){time=now;const pending=[...frames.values()];frames.clear();for(const fn of pending)fn(now);}};
}
test('DOM lifecycle is silent, callbacks are explicit, and all layout coordinates stay responsive',()=>{
  for(const width of [360,1100]){const d=dom({width});let settings=0,navigate=0,add=0;const mounted=d.flow.mount(d.host,data,{onSettings:()=>settings++,onNavigate:()=>navigate++,onAddProject:()=>add++});const owl=d.all().find(e=>e.tagName==='vabes-owl');assert.equal(owl.getAttribute('sound'),'off');assert.equal(owl.getAttribute('motion'),'off');assert.equal(d.host.hasAttribute('data-user-content'),true);assert.equal(settings+navigate+add,0);
    for(const node of d.all().filter(e=>e.className.includes('vfh-node')&&e.tagName==='button')){assert.ok(parseFloat(node.style.left)>0&&parseFloat(node.style.left)<100);assert.ok(parseFloat(node.style.top)>0&&parseFloat(node.style.top)<100);assert.equal(node.type,'button');}
    d.all().find(e=>e.tagName==='button'&&e.textContent==='Режим архитектора').dispatch('click');assert.equal(settings,1);d.all().find(e=>e.tagName==='button'&&e.getAttribute('data-flow-node')).dispatch('click');assert.equal(navigate,1);mounted.destroy();assert.equal(d.host.children.length,0);assert.equal(d.host.hasAttribute('data-user-content'),false);assert.equal(d.frames.size,0);
  }
  assert.doesNotMatch(source,/\bfetch\s*\(|XMLHttpRequest|WebSocket|new Audio|\/api\/|\/sounds\//);
});
test('one bounded RAF drives packets/avatar at30fps and stops when inactive, hidden or reduced',()=>{
  const d=dom(),mount=d.flow.mount(d.host,data),owl=d.all().find(e=>e.tagName==='vabes-owl');for(const now of [0,16,34,50,68])d.flush(now);assert.equal(owl.draws.filter(x=>x.moving).length,2);
  d.document.hidden=true;d.document.dispatch('visibilitychange');assert.equal(d.frames.size,0);d.document.hidden=false;d.document.dispatch('visibilitychange');assert.equal(d.frames.size,1);mount.update(data,{active:false});assert.equal(d.frames.size,0);mount.destroy();assert.equal([...d.document.events.values()].reduce((sum,x)=>sum+x.size,0),0);
  const reduced=dom({reduced:true}),staticMount=reduced.flow.mount(reduced.host,data);assert.equal(reduced.frames.size,0);staticMount.destroy();
});
test('new recorded answers create return packets once; baseline answers remain quiet',()=>{
  const d=dom(),answered={...data,decisions:[{...data.decisions[0],answered:{at:123}}]},mount=d.flow.mount(d.host,answered);assert.equal(d.all().filter(e=>e.className.includes('vfh-packet--answer')).length,0);mount.update({...answered,decisions:[...answered.decisions,{key:'two',id:'Q-2',answered:{at:456}}]});assert.equal(d.all().filter(e=>e.className.includes('vfh-packet--answer')).length,1);mount.destroy();
  const empty=dom();let added=0;const emptyMount=empty.flow.mount(empty.host,{}, {onAddProject:()=>added++});empty.all().find(e=>e.tagName==='button'&&e.textContent==='Добавить проект').dispatch('click');assert.equal(added,1);emptyMount.destroy();
});

// Recorded questions remain reachable even if their original agent is no longer registered.
test('home question action opens decisions when there are no registered agents',()=>{
  const d=dom();let destination=null,added=0;
  const mounted=d.flow.mount(d.host,{projects:data.projects,decisions:data.decisions},{onNavigate:section=>destination=section,onAddProject:()=>added++});
  d.all().find(e=>e.tagName==='button'&&e.textContent==='Открыть вопросы · 1').dispatch('click');
  assert.equal(destination,'decisions');assert.equal(added,0);mounted.destroy();
});

// Mounting before the first status response must not celebrate historical answers.
test('first real status after loading establishes a quiet answer baseline',()=>{
  const d=dom(),mounted=d.flow.mount(d.host,null);
  mounted.update({...data,decisions:[{...data.decisions[0],answered:{at:123}}]});
  assert.equal(d.all().filter(e=>e.className.includes('vfh-packet--answer')).length,0);
  assert.notEqual(d.all().find(e=>e.tagName==='vabes-owl').mood,'happy');mounted.destroy();
});

test('offline pause resumes with a quiet real status baseline',()=>{
  const d=dom(),mounted=d.flow.mount(d.host,data);d.document.dispatch('vabes-data-offline');assert.equal(d.frames.size,0);
  mounted.update({...data,decisions:[...data.decisions,{key:'two',id:'new-while-offline',answered:{at:456}}]});
  assert.equal(d.all().filter(e=>e.className.includes('vfh-packet--answer')).length,0);
  assert.equal(d.all().find(e=>e.className==='vfh-root').getAttribute('data-reaction'),null);mounted.destroy();
});

test('cards send and receive once for new recorded events, never for unchanged polls',()=>{
 const d=dom(),m=d.flow.mount(d.host,data);assert.equal(d.all().filter(e=>e.className.includes('vfh-packet')).length,0);
 const next={...data,decisions:[...data.decisions,{key:'one',n:1,id:'edge-event',since:'now',what:'New question'}]};m.update(next);
 const card=d.all().find(e=>e.getAttribute('data-flow-node')==='provider:codex|configured-model');assert.equal(card.getAttribute('data-signal'),'send');
 d.flush(1800);assert.equal(d.all().filter(e=>e.className.includes('vfh-packet')).length,0);m.update(next);assert.equal(d.all().filter(e=>e.className.includes('vfh-packet')).length,0);
 m.update({...next,decisions:next.decisions.map(e=>e.id==='edge-event'?{...e,answered:{at:1,text:'Recorded'}}:e)});d.flush(3600);assert.equal(d.all().find(e=>e.getAttribute('data-flow-node')==='provider:codex|configured-model').getAttribute('data-signal'),'receive');d.flush(4300);assert.equal(d.all().filter(e=>e.getAttribute('data-signal')).length,0);m.destroy();
});

test('four home perches mount four labeled slots with one controller owl', () => {
  const context = vm.createContext({ console });
  context.globalThis = context;
  context.VabesHomeFourPerches = {
    layoutFourHomePerches: () => [
      { id: 'vabes', theme: 'natural', controller: true, leftPct: 18, topPct: 46, sizePx: 132, hover: false },
      { id: 'ada', theme: 'robot', controller: false, leftPct: 38, topPct: 40, sizePx: 132, hover: false },
      { id: 'bytey', theme: 'hologram-classic', controller: false, leftPct: 62, topPct: 40, sizePx: 132, hover: true },
      { id: 'evi', theme: 'hologram', controller: false, leftPct: 82, topPct: 46, sizePx: 132, hover: true },
    ],
    resolveFourPerchCenterPoint: () => ({ x: 500, y: 260 }),
    fourHomeRoster: () => [
      { id: 'vabes', name: 'Вабес' },
      { id: 'ada', name: 'Ада' },
      { id: 'bytey', name: 'Байти' },
      { id: 'evi', name: 'Эви' },
    ],
  };
  vm.runInContext(source, context);
  const frames = new Map();
  let serial = 0;
  const document = new Element('document');
  document.ownerDocument = document;
  document.hidden = false;
  document.head = new Element('head', document);
  document.createElement = (tag) => new Element(tag, document);
  document.createElementNS = (_, tag) => new Element(tag, document);
  document.getElementById = () => null;
  const window = {
    performance: { now: () => 0 },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    localStorage: { getItem: () => null },
    requestAnimationFrame: (fn) => {
      const id = ++serial;
      frames.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
  };
  document.defaultView = window;
  context.document = document;
  context.window = window;
  const host = new Element('host', document);
  host.width = 1100;
  host.getBoundingClientRect = () => ({ width: 1100, height: 800, left: 0, top: 0 });
  const mounted = context.VabesFlowHome.mount(host, data);
  const walk = (node) => [node, ...node.children.flatMap(walk)];
  const all = walk(host);
  const root = all.find((e) => e.className.includes('vfh-root'));
  assert.equal(root.getAttribute('data-four-perches'), 'true');
  const slots = all.filter((e) => e.className.includes('vfh-perch-slot'));
  assert.equal(slots.length, 4);
  assert.equal(new Set(slots.map((s) => s.getAttribute('data-theme'))).size, 4);
  assert.equal(slots.filter((s) => s.className.includes('vfh-perch-slot--controller')).length, 1);
  for (const slot of slots) {
    assert.equal(walk(slot).filter((e) => e.tagName === 'vabes-owl').length, 1);
  }
  mounted.destroy();
});
