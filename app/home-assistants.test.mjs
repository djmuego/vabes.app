import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('./home-assistants.js',import.meta.url),'utf8'),consoleSource=fs.readFileSync(new URL('./home-console.js',import.meta.url),'utf8');
const characters=JSON.parse(fs.readFileSync(new URL('../brand/agents/team-registry-v01.json',import.meta.url),'utf8')).characters;
const intersects=(a,b,pad=0)=>a.left<b.left+b.width+pad&&a.left+a.width>b.left-pad&&a.top<b.top+b.height+pad&&a.top+a.height>b.top-pad;
function api(){const context=vm.createContext({});vm.runInContext(source,context);return context.VabesHomeAssistants;}
function identity(){return {a:1,b:0,c:0,d:1,e:0,f:0};}
class Node{
 constructor(doc,className='',tag='div'){this.ownerDocument=doc;this.className=className;this.tagName=tag;this.children=[];this.attributes=new Map();this.dataset={};this.hidden=false;this.style={values:new Map(),setProperty(name,value){this.values.set(name,value);}};this.rect={left:0,top:0,width:1,height:1};this.events=new Map();}
 appendChild(child){this.children.push(child);child.parentNode=this;return child;}setAttribute(name,value){this.attributes.set(name,String(value));}getAttribute(name){return this.attributes.get(name)??null;}removeAttribute(name){this.attributes.delete(name);}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(child=>child!==this);}getBoundingClientRect(){return this.rect;}
 querySelector(selector){if(selector==='svg')return this.all().find(n=>n.tagName==='svg')||null;return null;}
 all(){return this.children.flatMap(child=>[child,...child.all()]);}
 querySelectorAll(selector){if(this.fixtures)return this.fixtures.filter(f=>selector.split(',').includes(f.selector)).map(f=>f.node);if(selector==='[data-part]')return this.all().filter(n=>n.getAttribute('data-part'));return [];}
 set innerHTML(value){this.html=value;this.children=[];if(value.includes('<svg')){const svg=new Node(this.ownerDocument,'','svg');this.appendChild(svg);for(const m of value.matchAll(/data-part="([^"]+)"/g)){const part=new Node(this.ownerDocument,'','g');part.setAttribute('data-part',m[1]);svg.appendChild(part);}}}get innerHTML(){return this.html||'';}
 addEventListener(name,callback){this.events.set(name,callback);}removeEventListener(name){this.events.delete(name);}
}
function dom(){
 const values=new Map(),doc={hidden:false,documentElement:{lang:'ru'}};doc.defaultView={localStorage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))}};doc.createElement=tag=>new Node(doc,'',tag);doc.createElementNS=(ns,tag)=>new Node(doc,'',tag);doc.head=new Node(doc);
 const stage=new Node(doc),figure=new Node(doc,'vfh-figure'),center=new Node(doc,'vfh-center');stage.rect={left:0,top:0,width:724,height:600};figure.rect={left:237,top:47,width:250,height:288};center.appendChild(figure);stage.fixtures=[];
 const add=(selector,rect,node=new Node(doc))=>{node.rect=rect;stage.fixtures.push({selector,node});return node;};add('.vfh-center>.vfh-figure',figure.rect,figure);add('.vfh-console',{left:181.5,top:145,width:361,height:155});add('.vfh-name',{left:348,top:340,width:28,height:15});add('.vfh-scene-caption',{left:20,top:576,width:684,height:12});
 for(const x of [33,561])for(const y of [82,198,314,430])add('.vfh-node',{left:x,top:y,width:130,height:70});
 const ink=[{x:295,y:85,width:134,height:110},{x:298,y:195,width:128,height:120},{x:255,y:190,width:70,height:110},{x:399,y:190,width:70,height:110}].map(box=>({getBBox:()=>box,getScreenCTM:identity}));
 const owl={svg:{getBBox:()=>({x:255,y:85,width:214,height:230}),getScreenCTM:identity,querySelectorAll:()=>ink},getAttribute:()=>null};
 const forbidden=()=>{throw new Error('Home host owns frames, audio and network');},context=vm.createContext({requestAnimationFrame:forbidden,setTimeout:forbidden,setInterval:forbidden,fetch:forbidden,Audio:forbidden});vm.runInContext(source,context);
 const d={context,doc,stage,figure,values,owl,main:null,artCalls:0};d.art=()=>{context.VabesTeamArt={characters,svg:id=>{d.artCalls++;return '<svg><g data-part="head"></g><g data-part="gaze-left"></g><g data-part="eye-left"></g>'+(id==='03-ada'?'':'<g data-part="wing-left"></g><g data-part="wing-right"></g>')+'</svg>';}};};context.VabesMascotPreferences={read:()=>({profile:d.main?{heroId:d.main}:null})};context.VabesHomeLayout={connected:()=>true,get:()=>({}),pose:(id,p)=>p,seat:()=>null};context.VabesHomeConnections={get:()=>({path:'linked'})};d.mount=()=>context.VabesHomeAssistants.mount(stage,{figure,owl,consoleRig:{visible:true,port:(side,slot)=>({x:side==='left'?185:side==='right'?539:362,y:225+slot*8})}});return d;
}
const helperNodes=root=>root.children.filter(node=>node.getAttribute('data-helper-index')!==null);
const homeReserveLeads=new Set(['06-sofa','07-pip','08-patch']);
const reserveLead=id=>homeReserveLeads.has(id);

test('every chosen lead leaves exactly seven ranked siblings with four or five readable main-group subagents',()=>{
 const a=api();for(const hero of characters.filter(item=>item.id!=='09-adam')){const roster=a.buildRoster(characters,hero.id);assert.equal(roster.length,7);assert.equal(new Set(roster.map(r=>r.hero.id)).size,7);assert.equal(roster.some(r=>r.hero.id===hero.id),false);assert.equal(roster.filter(r=>r.kind==='medium').length,reserveLead(hero.id)?5:4);assert.equal(roster.filter(r=>r.kind==='reserve').length,reserveLead(hero.id)?2:3);for(const [rank,side]of [[2,'right'],[3,'left']]){const h=roster.find(r=>r.hero.rank===rank);if(h)assert.equal(h.side,side);}}
});

test('intentional quadrants and a small nursery fit compact desktop and320px mobile with stable flat geometry',()=>{
 const a=api();for(const width of [724,1184,292,362])for(const lead of ['01-vabes','06-sofa']){const mobile=width<650,agents=a.buildRoster(characters,lead),metrics=a.officeMetrics({width,mediumCount:agents.filter(h=>h.kind==='medium').length}),input={width,height:metrics.height,agents,obstacles:[]};const positions=a.layoutPositions(input);assert.equal(positions.length,7);assert.ok(positions.every(p=>p.available));assert.ok(positions.filter(p=>p.kind==='medium').every(p=>p.size>=88));assert.ok(positions.filter(p=>p.kind==='reserve').every(p=>p.size<=56));for(const p of positions){assert.ok(p.x-p.size/2>=8);assert.ok(p.x+p.size/2<=width-8);assert.ok(p.y-p.height/2>=8);assert.ok(p.y+p.height/2<=input.height-20);}const boxes=positions.map(p=>({left:p.x-p.size/2,top:p.y-p.height/2,width:p.size,height:p.height}));if(width>=400)for(let i=0;i<boxes.length;i++){for(let j=0;j<i;j++)assert.equal(intersects(boxes[i],boxes[j],8),false);}for(const slot of [0,1]){const l=positions.find(p=>p.kind==='medium'&&p.side==='left'&&p.slot===slot),r=positions.find(p=>p.kind==='medium'&&p.side==='right'&&p.slot===slot);assert.equal(l.x+r.x,width);assert.equal(l.y,r.y);}assert.ok(JSON.stringify(positions).length<4000);}
});

test('seven subagents lazy-load shared artwork, exclude the actual legacy/main choice, and own seven console connectors',()=>{
 const d=dom(),mounted=d.mount(),root=d.stage.children[0];assert.equal(mounted.count,7);assert.equal(helperNodes(root).length,7);assert.ok(helperNodes(root).every(n=>n.hidden));d.art();mounted.tick(0);mounted.layout();const nodes=helperNodes(root);assert.ok(nodes.every(n=>!n.hidden));assert.equal(d.artCalls,7);assert.equal(mounted.mainId,'01-vabes');assert.equal(root.getAttribute('data-connected-subagents'),'7');const links=root.children.find(n=>n.tagName==='svg').children.filter(n=>n.getAttribute('data-subagent-link')!==null);assert.equal(links.length,7);const mediumLinks=links.filter(n=>n.getAttribute('data-subagent-group')==='medium');assert.equal(mediumLinks.length,4);assert.ok(mediumLinks.every(n=>/^M [\d.\-]+ [\d.\-]+ C /.test(n.getAttribute('d'))));assert.ok(mediumLinks.every(n=>Number.isFinite(Number(n.getAttribute('data-target-x')))));
 d.doc.documentElement.lang='en';mounted.layout();assert.equal(d.artCalls,7);assert.ok(nodes.every(n=>n.getAttribute('aria-label')===characters.find(c=>c.id===n.getAttribute('data-helper-id')).nameEn));d.main='06-sofa';mounted.layout();assert.equal(mounted.mainId,'06-sofa');assert.equal(root.getAttribute('data-medium-count'),'5');assert.equal(root.getAttribute('data-reserve-count'),'2');assert.ok(helperNodes(root).every(n=>n.getAttribute('data-helper-id')!=='06-sofa'));for(let i=0;i<40;i++)mounted.layout();assert.ok(mounted.layout().every(p=>!('home' in p)));mounted.destroy();assert.equal(d.stage.children.length,0);assert.equal(d.doc.head.children.length,0);
 const e=dom();e.art();e.context.VabesMascotThemes={theme:'robot'};const legacy=e.mount();assert.equal(legacy.mainId,'03-ada');assert.ok(legacy.roster.every(h=>h.id!=='03-ada'));legacy.destroy();
});

test('host ticks drive gentle pair play and blink without inventing wings for the cyber owl',()=>{
 const d=dom();d.art();const mounted=d.mount(),root=d.stage.children[0],nodes=helperNodes(root),ada=nodes.find(n=>n.getAttribute('data-helper-id')==='03-ada');mounted.tick(0);for(let now=33;now<=6100;now+=33)mounted.tick(now);assert.equal(root.getAttribute('data-play-state'),'sparring');assert.ok(nodes.some(n=>n.querySelectorAll('[data-part]').some(p=>p.getAttribute('transform'))));assert.equal(ada.querySelectorAll('[data-part]').some(p=>p.getAttribute('data-part').startsWith('wing')),false);d.doc.hidden=true;mounted.tick(9000);assert.equal(root.getAttribute('data-play-state'),'idle');assert.ok(nodes.every(n=>n.querySelectorAll('[data-part]').every(p=>!p.getAttribute('transform'))));mounted.destroy();
});

test('one persisted switch recalls or dismisses all seven with mirrored finite transitions and no hidden event replay',()=>{
 const d=dom();d.art();let mounted=d.mount(),root=d.stage.children[0];mounted.tick(0);assert.equal(mounted.setVisible('false').error,'invalid-visibility');mounted.setVisible(false);assert.equal(mounted.transitioning,true);for(let now=33;now<1000;now+=33)mounted.tick(now);assert.equal(mounted.transitioning,false);assert.ok(helperNodes(root).every(n=>n.hidden));assert.equal(mounted.notify({kind:'work',side:'left',at:1100,route:t=>({x:200+t*100,y:300})}),false);mounted.reset();mounted.layout();assert.ok(helperNodes(root).every(n=>n.hidden));assert.equal(d.values.get('vabes.home.assistants.visible.v1'),'false');mounted.destroy();mounted=d.mount();root=d.stage.children[0];assert.equal(mounted.visible,false);mounted.tick(1000);mounted.setVisible(true);mounted.tick(1180);const nodes=helperNodes(root),l=nodes.find(n=>n.getAttribute('data-helper-side')==='left'&&n.getAttribute('data-helper-slot')==='0'),r=nodes.find(n=>n.getAttribute('data-helper-side')==='right'&&n.getAttribute('data-helper-slot')==='0');assert.equal(l.style.opacity,r.style.opacity);for(let now=1213;now<2200;now+=33)mounted.tick(now);assert.equal(mounted.transitioning,false);assert.ok(nodes.every(n=>!n.hidden));mounted.setVisible(false);mounted.tick(2201,{animate:false,owned:true});assert.ok(nodes.every(n=>n.hidden));mounted.setVisible(true);mounted.tick(2202,{animate:true,owned:false});assert.ok(nodes.every(n=>!n.hidden));d.doc.defaultView.localStorage.setItem=()=>{throw Error('blocked');};assert.equal(mounted.setVisible(false).persisted,false);d.doc.hidden=true;mounted.tick(2203);assert.ok(nodes.every(n=>n.hidden));mounted.destroy();assert.equal(mounted.setVisible(true).error,'disposed');
});

test('recorded event flights stay finite, do not replay identical events and cancel safely on hidden/cleanup',()=>{
 const d=dom();d.art();const mounted=d.mount(),root=d.stage.children[0];mounted.tick(0);const event={kind:'answer',side:'left',at:0,targetId:'project:one',route:t=>({x:230+200*t,y:300})};assert.equal(mounted.notify(event),true);assert.equal(mounted.notify(event),false);for(let now=33;now<900;now+=33)mounted.tick(now);assert.equal(helperNodes(root).filter(n=>n.getAttribute('data-flying')==='true').length,1);d.doc.hidden=true;mounted.tick(10000);assert.ok(helperNodes(root).every(n=>n.getAttribute('data-flying')==='false'));mounted.destroy();assert.equal(d.stage.children.length,0);assert.equal(d.doc.head.children.length,0);
});

test('console visibility persists independently, clears existing IK cues and exposes no hidden keys or ports',()=>{
  const d=dom(),center=new Node(d.doc);center.appendChild(d.figure);let geometry=0,resets=0;
  d.context.VabesConsoleArt={src:'data:image/png;base64,AA==',width:1916,height:821};d.context.VabesMascotMotion={attach:()=>({setConsolePress:cue=>{assert.equal(cue.amount,0);resets++;}})};
  vm.runInContext(consoleSource,d.context);const rig=d.context.VabesHomeConsole.mount(d.figure,{owl:{},onGeometry:()=>geometry++});assert.equal(geometry,0,'mount cannot call the host while its consoleRig binding is uninitialized');assert.equal(rig.visible,true);
  rig.press('left','work',100);assert.equal(rig.state.pending,1);assert.equal(rig.setVisible('false').error,'invalid-visibility');assert.equal(rig.visible,true);
  assert.equal(rig.setVisible(false).persisted,true);assert.equal(rig.visible,false);assert.equal(resets,1);assert.equal(rig.state.pending,0);assert.equal(rig.port('left'),null);assert.equal(rig.press('left','work',500),500);rig.receive('right',500);assert.equal(rig.tick(600).amount,0);assert.equal(rig.state.pending,0);
  assert.equal(d.values.get(d.context.VabesHomeConsole.visibilityStorageKey),'false');rig.destroy();const restored=d.context.VabesHomeConsole.mount(d.figure,{owl:{}});assert.equal(restored.visible,false);assert.equal(restored.setVisible(true).visible,true);restored.destroy();assert.equal(d.doc.head.children.length,0);
});


test('seated pilots keep their feet fixed to the craft while free-roaming is enabled for other agents',()=>{
 const d=dom();d.art();d.context.VabesHomeLayout={get:()=>({inSphere:false}),connected:()=>false,seat:id=>id==='hero:03-ada'?'ship:ada':null,pose:(id,base)=>base};
 const mounted=d.mount();mounted.tick(0);const pilot=helperNodes(d.stage.children[0]).find(n=>n.getAttribute('data-helper-id')==='03-ada');assert.equal(pilot.hidden,false);const before={left:pilot.style.left,top:pilot.style.top};
 for(let now=33;now<=3100;now+=33)mounted.tick(now);
 assert.equal(pilot.hidden,false);assert.equal(pilot.style.left,before.left);assert.equal(pilot.style.top,before.top);assert.equal(pilot.getAttribute('data-flying'),'false');mounted.destroy();
});
