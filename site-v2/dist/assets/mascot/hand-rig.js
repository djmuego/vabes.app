/* Articulated hands and short legs for the existing eight identities. Host owns time. */
(()=>{'use strict';
const rigs=new WeakMap(),ns='http://www.w3.org/2000/svg',clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
function install(svg,{natural=false,color=null}={}){
 if(typeof svg?.querySelector!=='function'||typeof svg.ownerDocument?.createElementNS!=='function')return null;if(rigs.has(svg))return rigs.get(svg);
 color=color||svg.dataset.handColor||'#9ca6ac';svg.dataset.handColor=color;const doc=svg.ownerDocument,undo=[],arms={},feet={},s=natural?.94:1,cx=natural?128:160,shoulderY=natural?166:191,hipY=natural?224:254;
 const make=(tag,attrs,parent)=>{const n=doc.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));parent?.appendChild(n);return n;};
 for(const side of ['left','right']){
  const sign=side==='left'?-1:1,x=cx+sign*(natural?49:56),ey=shoulderY+23*s,ex=x+sign*17*s,hx=x+sign*12*s,hy=shoulderY+47*s;
  let arm=svg.querySelector('[data-part="wing-'+side+'"]')||svg.querySelector('#'+(side==='left'?'left-wing':'right-wing'));
  if(arm){undo.push({node:arm,html:arm.innerHTML,transform:arm.getAttribute('transform')});arm.replaceChildren();}
  else {arm=make('g',{'data-part':'wing-'+side},null);const torso=svg.querySelector('[data-part="torso"]')||svg.querySelector('#body');if(torso?.parentNode)torso.parentNode.insertBefore(arm,torso);else svg.appendChild(arm);undo.push({node:arm,created:true});}
  arm.setAttribute('data-part','wing-'+side);arm.setAttribute('data-limb','arm');for(const[k,v]of Object.entries({armPivotX:x,armPivotY:shoulderY,armTipX:hx,armTipY:hy}))arm.dataset[k]=String(v);
  const upper=make('path',{d:'M '+x+' '+shoulderY+' Q '+(x+sign*15*s)+' '+(shoulderY+7*s)+' '+ex+' '+ey,stroke:color,'stroke-width':7*s,'stroke-linecap':'round'},arm);
  make('circle',{cx:x,cy:shoulderY,r:4*s,fill:'#e5d4b2',stroke:color,'stroke-width':1},arm);
  const forearm=make('g',{'data-part':'forearm-'+side},arm);
  const lower=make('path',{d:'M '+ex+' '+ey+' Q '+(ex+sign*2*s)+' '+(ey+12*s)+' '+hx+' '+(hy-5*s),stroke:color,'stroke-width':6*s,'stroke-linecap':'round'},forearm);
  const joint=make('circle',{cx:ex,cy:ey,r:3.4*s,fill:'#e5d4b2',stroke:color,'stroke-width':1},forearm);
  const hand=make('g',{'data-part':'hand-'+side},forearm);
  make('path',{d:'M '+(hx-6*s)+' '+(hy-6*s)+' Q '+(hx-9*s)+' '+(hy+7*s)+' '+hx+' '+(hy+8*s)+' Q '+(hx+9*s)+' '+(hy+6*s)+' '+(hx+6*s)+' '+(hy-5*s)+' Z',fill:'#eee4ce',stroke:color,'stroke-width':1.5*s},hand);
  make('path',{d:'M '+(hx-2*s)+' '+hy+' v '+(4*s)+' M '+(hx+2*s)+' '+hy+' v '+(4*s),stroke:color,'stroke-width':.9*s,'stroke-linecap':'round'},hand);
  arms[side]={node:arm,forearm,hand,upper,lower,joint,x,y:shoulderY,ex,ey,hx,hy,s};
  let foot=svg.querySelector('[data-part="feet-'+side+'"]');
  if(foot){undo.push({node:foot,html:foot.innerHTML,transform:foot.getAttribute('transform')});foot.replaceChildren();}
  else {foot=make('g',{'data-part':'feet-'+side},svg.querySelector('#body')||svg);undo.push({node:foot,created:true});}
  const footScale=natural?.79:1;
  foot.dataset.limb='leg';const fx=cx+sign*(natural?24:33),fy=hipY+15*footScale;
  const leg=make('path',{d:'M '+fx+' '+hipY+' L '+fx+' '+fy,stroke:color,'stroke-width':6*footScale,'stroke-linecap':'round','stroke-linejoin':'round','data-part':'leg-'+side},foot);
  const knee=make('circle',{cx:fx,cy:(hipY+fy)/2,r:2.5*footScale,fill:'#e2d2b2',stroke:color,'stroke-width':1},foot);
  const shoe=make('g',{'data-part':'shoe-'+side},foot);
  make('path',{d:'M '+(fx-sign*6*footScale)+' '+(fy-3*footScale)+' Q '+(fx+sign*11*footScale)+' '+(fy-5*footScale)+' '+(fx+sign*13*footScale)+' '+(fy+5*footScale)+' L '+(fx-sign*6*footScale)+' '+(fy+5*footScale)+' Z',fill:'#e2d2b2',stroke:color,'stroke-width':1.4*footScale,'stroke-linejoin':'round'},shoe);
  feet[side]={node:foot,leg,knee,shoe,x:fx,y:hipY,fy,length:fy-hipY,s:footScale};
 }
 if(natural)for(const p of svg.querySelectorAll('#body>path'))if(p.getAttribute('d')?.includes('M93 228')){undo.push({node:p,visibility:p.getAttribute('visibility')});p.setAttribute('visibility','hidden');}
 const rig={arms,feet,undo};rigs.set(svg,rig);svg.dataset.handRig='1';return rig;
}
function rotatePoint(x,y,angle){const r=angle*Math.PI/180;return {x:x*Math.cos(r)-y*Math.sin(r),y:x*Math.sin(r)+y*Math.cos(r)};}
function solveArm(a,p={},side='right',gesture=0){
 const suffix=side==='left'?'L':'R',v=clamp(p['wing'+suffix],-60,60),angle=v+clamp(p['arm'+suffix],-150,150)+gesture,elbow=-v*.45+clamp(p['elbow'+suffix],-120,120)+Math.abs(gesture)*.6,wrist=clamp(p['wrist'+suffix],-75,75)-angle*.25,stretch=1+2.5*clamp(p['reach'+suffix],0,1);
 const ex=a.x+(a.ex-a.x)*stretch,ey=a.y+(a.ey-a.y)*stretch,hx=ex+(a.hx-a.ex)*stretch,hy=ey+(a.hy-a.ey)*stretch,upper=rotatePoint(ex-a.x,ey-a.y,angle),lower=rotatePoint(hx-ex,hy-ey,angle+elbow);
 return {angle,elbow,wrist,stretch,ex,ey,hx,hy,worldElbow:{x:a.x+upper.x,y:a.y+upper.y},worldHand:{x:a.x+upper.x+lower.x,y:a.y+upper.y+lower.y}};
}
function solveLeg(a,p={},side='right'){
 const k=side==='left'?'L':'R',sign=side==='left'?-1:1,kick=clamp(p['kick'+k],0,1),angle=clamp(p['leg'+k],-130,130),lift=clamp(p['footLift'+k],0,24),slide=clamp(p['stride'+k],-24,24),v=rotatePoint(0,a.length*(1+3*kick),angle),ankle={x:a.x+v.x+slide,y:a.y+v.y-lift},dx=ankle.x-a.x,dy=ankle.y-a.y,d=Math.hypot(dx,dy),directionX=d>.00001?dx/d:0,directionY=d>.00001?dy/d:1,segment=Math.max(a.length*.51,d*.505)*(1+clamp(p['knee'+k],0,90)/90*.28),height=Math.sqrt(Math.max(0,segment*segment-d*d*.25)),knee={x:(a.x+ankle.x)/2+sign*directionY*height,y:(a.y+ankle.y)/2-sign*directionX*height};
 return {ankle,knee,angle,foot:clamp(p['foot'+k],-45,45),segment};
}
function paintArm(a,q){
  a.upper.setAttribute('d','M '+a.x+' '+a.y+' Q '+((a.x+q.ex)/2)+' '+(a.y+4*a.s)+' '+q.ex+' '+q.ey);
  a.lower.setAttribute('d','M '+q.ex+' '+q.ey+' Q '+q.hx+' '+((q.ey+q.hy)/2)+' '+q.hx+' '+(q.hy-5*a.s));a.joint.setAttribute('cx',q.ex);a.joint.setAttribute('cy',q.ey);
  a.node.setAttribute('transform','rotate('+q.angle+' '+a.x+' '+a.y+')');a.forearm.setAttribute('transform','rotate('+q.elbow+' '+q.ex+' '+q.ey+')');a.hand.setAttribute('transform','translate('+(q.hx-a.hx)+' '+(q.hy-a.hy)+') rotate('+q.wrist+' '+a.hx+' '+a.hy+')');a.current=q;
  a.node.dataset.armExtension=q.stretch.toFixed(3);a.hand.dataset.jointX=q.worldHand.x.toFixed(3);a.hand.dataset.jointY=q.worldHand.y.toFixed(3);
}
function pose(svg,p={},time=0,{moving=true,talk=0}={}){
 const rig=rigs.get(svg);if(!rig)return;if(!moving&&rig.painted)return;rig.painted=true;time=moving?Number(time)||0:0;
 for(const side of ['left','right']){const a=rig.arms[side],gesture=moving?Math.sin(time*2+(side==='left'?0:1.7))*clamp(talk,0,1)*8:0,q=solveArm(a,p,side,gesture);
  paintArm(a,q);
  const f=rig.feet[side],leg=solveLeg(f,p,side);f.node.removeAttribute('transform');f.leg.setAttribute('d','M '+f.x+' '+f.y+' L '+leg.knee.x+' '+leg.knee.y+' L '+leg.ankle.x+' '+leg.ankle.y);f.knee.setAttribute('cx',leg.knee.x);f.knee.setAttribute('cy',leg.knee.y);f.shoe.setAttribute('transform','translate('+(leg.ankle.x-f.x)+' '+(leg.ankle.y-f.fy)+') rotate('+leg.foot+' '+f.x+' '+f.fy+')');f.node.dataset.ankleX=leg.ankle.x.toFixed(3);f.node.dataset.ankleY=leg.ankle.y.toFixed(3);
 }
}
function handPosition(svg,side='right'){
 const a=rigs.get(svg)?.arms?.[side];if(!a)return null;
 try{const m=a.hand.getScreenCTM(),inv=svg.getScreenCTM().inverse(),x=m.a*a.hx+m.c*a.hy+m.e,y=m.b*a.hx+m.d*a.hy+m.f;return{x:inv.a*x+inv.c*y+inv.e,y:inv.b*x+inv.d*y+inv.f};}catch{return a.current?.worldHand||{x:a.hx,y:a.hy};}
}
function bodyProp(svg,scene,progress){
 const rig=rigs.get(svg);if(!rig)return;const device=({'working-read':'tablet','working-write':'tablet','working-think':'hologram','working-build':'hologram','working-review':'hologram','button-tap':'console','desk-type':'console','button-mash':'console'})[scene];const kind=(scene==='bubble-blaster'?'blaster':device)|| (scene?.startsWith('dumbbell')?'dumbbell':scene?.startsWith('boxing')||scene==='shadow-duck'?'boxing':scene==='juggle'?'juggle':scene==='air-guitar'?'guitar':null);
 if(!kind){rig.bodyProp?.setAttribute('visibility','hidden');return;}
 const doc=svg.ownerDocument,make=(tag,attrs,parent)=>{const n=doc.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));parent?.appendChild(n);return n;};
 if(!rig.bodyProp){rig.bodyProp=make('g',{'data-part':'body-prop','aria-hidden':'true'},svg);rig.undo.push({node:rig.bodyProp,created:true});}
 const root=rig.bodyProp,u=clamp(progress,0,1);root.setAttribute('data-body-prop',kind);root.setAttribute('visibility',u>.06&&u<.94?'visible':'hidden');
 if(root.dataset.kind!==kind){root.replaceChildren();root.dataset.kind=kind;rig.propItems=[];
  for(let i=0;i<(kind==='juggle'?3:['tablet','console','hologram','blaster'].includes(kind)?1:2);i++){const g=make('g',{'data-prop-item':i},root);rig.propItems.push(g);
   if(kind==='dumbbell')g.innerHTML='<path d="M-17 0H17" stroke="#bfa06c" stroke-width="4" stroke-linecap="round"/><rect x="-20" y="-12" width="9" height="24" rx="3" fill="#39474a" stroke="#d5bd8a" stroke-width="1.5"/><rect x="11" y="-12" width="9" height="24" rx="3" fill="#39474a" stroke="#d5bd8a" stroke-width="1.5"/><path d="M-16-9V7 M15-9V7" stroke="#b6d3d3" stroke-width="1.3"/>';
   if(kind==='boxing')g.innerHTML='<path d="M-10-3Q-13-16 0-16Q15-15 14-2L10 10H-8Z" fill="#98583f" stroke="#dfba7d" stroke-width="1.5"/><path d="M-7 9H9V15H-7Z" fill="#e1c596" stroke="#806242"/><path d="M-6-10Q3-15 8-7" stroke="#f2d6a9" stroke-width="1.4" fill="none"/>';
   if(kind==='juggle')g.innerHTML='<circle r="6" fill="'+['#d4b574','#8dbfc4','#c4afd7'][i]+'" stroke="#eee2c8"/><circle cx="-2" cy="-2" r="1.6" fill="#fff5dd"/>';
   if(kind==='blaster')g.innerHTML='<path d="M-13-10H18L26-5V3H7L2 17H-9L-6 2H-14Z" fill="#344b54" stroke="#d8be87" stroke-width="1.7"/><path d="M17-9v12M-5 3h9M-2 8h4" stroke="#a9d6d6" stroke-width="2"/><circle data-bubble="0" r="4"/><circle data-bubble="1" r="6"/><circle data-bubble="2" r="3"/>';
   if(kind==='tablet')g.innerHTML='<rect x="-25" y="-18" width="50" height="36" rx="5" fill="#253a42" stroke="#d9c18d" stroke-width="2"/><rect x="-20" y="-13" width="40" height="24" rx="2" fill="#42646e"/><path d="M-15-6H4M-15 0H15M-15 6H9" stroke="#a8dad7" stroke-width="2" stroke-linecap="round"/><circle cy="14" r="1.5" fill="#e5c88e"/><path data-device-cursor d="m10-8 1 7 5-3Z" fill="#f2daab"/>';
   if(kind==='console')g.innerHTML='<path d="M-62-12H62L72 17H-72Z" fill="#28383c" stroke="#c6ab78" stroke-width="1.7"/><path d="M-72 17v8H72v-8" fill="#17282e" stroke="#ad9467"/><rect x="-20" y="-9" width="40" height="12" rx="3" fill="#436471" stroke="#9bcece"/><g fill="#d5bd8e" stroke="#806a45"><ellipse data-console-key="left" cx="-61" cy="0" rx="9" ry="4"/><ellipse data-console-key="right" cx="61" cy="0" rx="9" ry="4"/><circle cx="-17" cy="11" r="3"/><circle cx="-6" cy="11" r="3"/><circle cx="6" cy="11" r="3"/><circle cx="17" cy="11" r="3"/></g>';
   if(kind==='hologram')g.innerHTML='<ellipse cy="25" rx="35" ry="7" fill="#293f45" stroke="#cbb180"/><path d="M-29 23-23-28H23L29 23Z" fill="#86ccce" fill-opacity=".08" stroke="#95cdd0" stroke-opacity=".45"/><g data-hologram-content fill="none" stroke="#b7e5df" stroke-width="1.3"><path d="m0-20 16 9v18L0 16-16 7v-18ZM0-20V-1m-16-10L0-1l16-10M0-1v17"/><path d="M-24 20H24" stroke-dasharray="3 3"/></g><circle data-hologram-dot cy="-1" r="2" fill="#f6d9a3"/>';
   if(kind==='guitar'&&i===0)g.innerHTML='<path d="M-4 2Q-21-10-25 5Q-27 19-11 17Q-9 27 3 23Q18 18 10 8L34-17L29-22L5 3Z" fill="#b3884d" stroke="#ead0a0" stroke-width="1.5"/><circle cx="-6" cy="10" r="5" fill="#344447"/><path d="M-10 14 31-20 M-7 17 34-17" stroke="#ebd5ae" stroke-width=".7"/>';
  }
 }
 const left=handPosition(svg,'left'),right=handPosition(svg,'right'),cx=(rig.arms.left.x+rig.arms.right.x)/2;
 for(let i=0;i<rig.propItems.length;i++){const g=rig.propItems[i];let point=i===0?left:right,rotation=0;
  if(kind==='dumbbell'&&scene==='dumbbell-curl'){g.setAttribute('visibility',i===0?'hidden':'visible');}else g.removeAttribute('visibility');
  if(kind==='juggle'){const t=((u*3.2+i/3)%1);point={x:cx+Math.cos(t*Math.PI*2)*58,y:rig.arms.right.y-45-Math.sin(t*Math.PI)*65};}
  if(kind==='blaster'){point=right;for(const bubble of g.querySelectorAll('[data-bubble]')){const phase=(u*3+Number(bubble.dataset.bubble)/3)%1;bubble.setAttribute('cx',30+phase*38);bubble.setAttribute('cy',-4-Math.sin(phase*Math.PI)*18);bubble.setAttribute('fill','#a7dfdf');bubble.setAttribute('fill-opacity','.15');bubble.setAttribute('stroke','#c1eeeb');bubble.setAttribute('opacity',String(1-phase));}}
  if(kind==='tablet'){
   point={x:right.x-24,y:right.y-12};
   const cursor=g.querySelector('[data-device-cursor]');
   const x=left.x-point.x,y=left.y-point.y,contact=x>-20&&x<20&&y>-13&&y<11;
   cursor.setAttribute('visibility',contact?'visible':'hidden');
   cursor.setAttribute('transform','translate('+(x-10)+' '+(y+8)+')');
  }
  if(kind==='console'){point={x:cx,y:rig.arms.right.y+48};for(const key of g.querySelectorAll('[data-console-key]')){const hit=(Math.sin(u*65+(key.dataset.consoleKey==='left'?0:Math.PI))*.5+.5);key.setAttribute('fill',hit>.75?'#a9ddd8':'#d5bd8e');key.setAttribute('transform','translate(0 '+(hit*1.5)+')');}}
  if(kind==='hologram'){point={x:cx,y:rig.arms.right.y+5};g.querySelector('[data-hologram-content]')?.setAttribute('transform','translate('+Math.sin(u*12)*2+' '+Math.sin(u*8)*3+')');g.querySelector('[data-hologram-dot]')?.setAttribute('transform','translate('+Math.sin(u*16)*14+' '+Math.cos(u*11)*10+')');}
  if(kind==='guitar'){g.setAttribute('visibility',i===0?'visible':'hidden');point={x:cx+3,y:rig.arms.right.y+31};rotation=-10;}
  if(point)g.setAttribute('transform','translate('+point.x+' '+point.y+') rotate('+rotation+')');
 }
}
function funProp(svg,scene,progress){
 const rig=rigs.get(svg);if(!rig)return;
 const shapes={
 'answer-arrived':'<rect x="-16" y="-11" width="32" height="22" rx="3" fill="#e5cca0" stroke="#a89060"/><path d="M-14-8 0 2 14-8 M-14 8-5 0 M14 8 5 0" stroke="#735e3f" fill="none"/>',
 'coin-trick':'<circle r="12" fill="#c3a15e" stroke="#f6df99" stroke-width="2"/><circle r="8" stroke="#8a6c35" fill="none"/><path d="M-3-5 4-5 M-1-7-1 7 M-3 0 3 0" stroke="#f9e7b3" stroke-width="1.5"/>',
 gift:'<rect x="-14" y="-7" width="28" height="22" rx="2" fill="#c8ac77" stroke="#f4e0ae"/><rect x="-16" y="-11" width="32" height="7" rx="2" fill="#e1cea2" stroke="#f5e5bf"/><path d="M0-11V15 M0-11Q-15-23-11-13Q-7-8 0-11Q15-23 11-13Q7-8 0-11" stroke="#568a96" stroke-width="3" fill="none"/>',
 dance:'<path d="M-21 5V-14L-8-17V1 M9-1V-20L23-23V-6" stroke="#e7d09b" stroke-width="3" fill="none"/><ellipse cx="-25" cy="6" rx="5" ry="4" fill="#cbb178"/><ellipse cx="-12" cy="2" rx="5" ry="4" fill="#cbb178"/><ellipse cx="5" cy="0" rx="5" ry="4" fill="#96c9cc"/><ellipse cx="19" cy="-5" rx="5" ry="4" fill="#96c9cc"/>',
 surprise:'<path d="M0-16 4-5 14-9 9 0 17 5 5 7 3 18-3 8-13 13-9 3-19 0-7-4-10-14-2-8Z" fill="#ddc68e" stroke="#fff0bf"/><path d="M0-8V2 M0 7V8" stroke="#554835" stroke-width="2.5" stroke-linecap="round"/>',
 'coffee-break':'<path d="M-12-5H10V9Q8 17-8 13Z" fill="#eadbc0" stroke="#b29561"/><path d="M10-3Q24-6 21 5Q20 11 10 8 M-6-11Q-11-16-5-22 M3-11Q-2-16 4-22" stroke="#baaa8a" fill="none" stroke-width="2"/><path d="M-17 18H17" stroke="#d3bd91" stroke-width="2" stroke-linecap="round"/>',
 'high-five':'<path d="M0-16 4-5 15-3 6 4 9 16 0 9-10 16-7 4-16-3-4-5Z" fill="#e5cb8d" stroke="#fff0c4"/><path d="M-24-9-29-13 M22-8 28-11 M-18 18-22 23" stroke="#8bc4c8" stroke-width="2" stroke-linecap="round"/>'
 };
 const shape=shapes[scene],u=clamp(progress,0,1);if(!shape){rig.funRoot?.setAttribute('visibility','hidden');return;}
 if(!rig.funRoot){rig.funRoot=svg.ownerDocument.createElementNS(ns,'g');rig.funRoot.setAttribute('aria-hidden','true');svg.appendChild(rig.funRoot);rig.undo.push({node:rig.funRoot,created:true});}
 const root=rig.funRoot;if(root.dataset.sceneProp!==scene){root.innerHTML=shape;root.dataset.sceneProp=scene;}
 root.setAttribute('visibility',u>.08&&u<.92?'visible':'hidden');const a=rig.arms.right,left=rig.arms.left,cx=(a.x+left.x)/2,top=a.y-100,k=clamp((u-.18)/.62,0,1),e=Math.sin(Math.PI*k);let x=a.hx,y=a.hy-9,scale=Math.min(1,e*3),rotation=0;
 if(scene==='coin-trick'){x=cx+Math.sin(k*Math.PI*2)*49;y=a.hy-10-e*100;rotation=k*540;}
 if(scene==='gift'){x=cx;y=a.hy-5;}
 if(scene==='answer-arrived'){x=a.hx+(1-k)*35;y=a.hy-18-e*25;rotation=-e*9;}
 if(scene==='coffee-break'){x=a.x+34;y=a.y+8-e*18;}
 if(scene==='dance'){x=cx;y=top+9+Math.sin(k*12)*4;rotation=Math.sin(k*8)*8;}
 if(scene==='surprise'){x=a.x+14;y=top-2;scale*=.9;}
 if(scene==='high-five'){x=a.x+40;y=a.y-11;scale*=.7;}
 root.setAttribute('transform','translate('+x+' '+y+') rotate('+rotation+') scale('+scale+')');
}
// Target the display in the arm parent's coordinate system. This keeps
// contact stable when the selected skin shifts or rotates its body.
const tabletScenes = new Set(['ship-tablet','ship-route','working-read','working-write']);
function guideTabletHand(svg, rig, scene, progress) {
 if (!tabletScenes.has(scene) || progress <= .07 || progress >= .93) return;
 const arm = rig.arms.left, holder = handPosition(svg,'right');
 const from = handPosition(svg,'left');
 const rootMatrix = svg.getScreenCTM(), parentMatrix = arm.node.parentNode.getScreenCTM?.();
 if (!holder || !from || !rootMatrix || !parentMatrix) return;
 const phase = clamp((progress-.07)/.12,0,1)*clamp((.93-progress)/.12,0,1);
 const tap = Math.sin(progress*Math.PI*6);
 const goalX = holder.x - 27 + 6*tap;
 const goalY = holder.y - 15 + 4*Math.cos(progress*Math.PI*6);
 const x = from.x + (goalX-from.x)*phase;
 const y = from.y + (goalY-from.y)*phase;
 const m = parentMatrix.inverse().multiply(rootMatrix);
 const dx = m.a*x+m.c*y+m.e-arm.x, dy = m.b*x+m.d*y+m.f-arm.y;
 const upper = Math.hypot(arm.ex-arm.x,arm.ey-arm.y);
 const lower = Math.hypot(arm.hx-arm.ex,arm.hy-arm.ey);
 const distance = Math.max(.001,Math.hypot(dx,dy));
 const reach = clamp((distance/(upper+lower)*1.04-1)/2.5,0,1);
 const stretch = 1+2.5*reach;
 const a = upper*stretch, b = lower*stretch, d = Math.min(distance,a+b-.001);
 const radians = Math.atan2(dy,dx)+Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));
 const elbowX = a*Math.cos(radians), elbowY = a*Math.sin(radians);
 const wristRadians = Math.atan2(dy-elbowY,dx-elbowX);
 const degrees = 180/Math.PI;
 const q = solveArm(arm,{armL:radians*degrees-Math.atan2(arm.ey-arm.y,arm.ex-arm.x)*degrees,reachL:reach},'left');
 q.elbow = wristRadians*degrees - Math.atan2(arm.hy-arm.ey,arm.hx-arm.ex)*degrees - q.angle;
 q.wrist = -q.angle-q.elbow;
 q.worldHand = {x:arm.x+dx,y:arm.y+dy};
 paintArm(arm,q);
}
const foregroundScenes = new Set([
 'ship-tablet','ship-route','working-read','working-write','desk-type','button-tap','button-mash',
 'ship-buttons-calm','ship-buttons-rush','ship-buttons-lazy','ship-lever','ship-joystick',
 'ship-launch','ship-receive','ship-signal-left','ship-signal-right','ship-signal-both'
]);
function paintForegroundHands(svg, rig, scene, progress) {
 if (!foregroundScenes.has(scene) || progress <= .07 || progress >= .93) {
  if (rig.foreground?.getAttribute('visibility') === 'visible') {
   rig.foreground.setAttribute('visibility','hidden');
   for (const arm of Object.values(rig.arms)) arm.hand.removeAttribute('visibility');
  }
  return;
 }
 if (!rig.foreground) {
  const layer = svg.ownerDocument.createElementNS(ns,'g');
  layer.setAttribute('data-part','foreground-hands');
  layer.setAttribute('aria-hidden','true');
  layer.setAttribute('pointer-events','none');
  rig.foreground = layer;
  rig.undo.push({node:layer,created:true});
  for (const side of ['left','right']) {
   const palm = rig.arms[side].hand.cloneNode(true);
   palm.removeAttribute('data-part');
   palm.dataset.foregroundHand = side;
   layer.appendChild(palm);
  }
 }
 if (svg.lastElementChild !== rig.foreground) svg.appendChild(rig.foreground);
 rig.foreground.setAttribute('visibility','visible');
 const rootMatrix = svg.getScreenCTM();
 if (!rootMatrix) return;
 const inverse = rootMatrix.inverse();
 for (const palm of rig.foreground.children) {
  const hand = rig.arms[palm.dataset.foregroundHand].hand;
  const matrix = hand.getScreenCTM();
  if (!matrix) continue;
  hand.setAttribute('visibility','hidden');
  const {a,b,c,d,e,f} = inverse.multiply(matrix);
  palm.setAttribute('transform', 'matrix('+[a,b,c,d,e,f].join(' ')+')');
 }
}
function prop(svg,scene,progress,options={}){
 const actionRig=rigs.get(svg);if(actionRig)guideTabletHand(svg,actionRig,scene,progress);
 if(actionRig)globalThis.VabesActionProps?.draw(svg,scene,progress,{left:handPosition(svg,'left'),right:handPosition(svg,'right'),cx:(actionRig.arms.left.x+actionRig.arms.right.x)/2,shoulderY:actionRig.arms.right.y,hipY:actionRig.feet.right.y,aim:options.aim||null});
 bodyProp(svg,scene,progress);
 funProp(svg,scene,progress);
 const rig=rigs.get(svg);if(!rig)return;paintForegroundHands(svg,rig,scene,progress);let ball=rig.ball;
 if(!ball){ball=svg.ownerDocument.createElementNS(ns,'g');ball.setAttribute('data-part','paper-ball');ball.setAttribute('aria-hidden','true');ball.innerHTML='<circle r="4.5" fill="#ede5d3" stroke="#ac9773" stroke-width=".8"/><path d="M-3-1 0-3 2 0-1 2 2 3" stroke="#b5a387" stroke-width=".7" fill="none"/>';svg.appendChild(ball);rig.ball=ball;rig.undo.push({node:ball,created:true});}
 const u=clamp(progress,0,1),catching=scene==='catch',active=(scene==='paper-toss'||catching)&&u>.12&&u<.86;ball.setAttribute('visibility',active?'visible':'hidden');if(!active)return;
 if(catching&&options.aim){const hand=handPosition(svg,'left'),aim=options.aim,box=svg.viewBox?.baseVal,minX=(box?.x||0)+10,maxX=(box?.x||0)+(box?.width||304)-10,minY=(box?.y||0)+10,maxY=(box?.y||0)+(box?.height||304)-10,k=clamp((u-.2)/.5,0,1),origin={x:clamp(hand.x+(Number(aim.x)||0)*110,minX,maxX),y:clamp(hand.y+(Number(aim.y)||0)*110,minY,maxY)},x=origin.x+(hand.x-origin.x)*k,y=origin.y+(hand.y-origin.y)*k-Math.sin(Math.PI*k)*14;ball.setAttribute('transform','translate('+x+' '+y+') rotate('+(k*220)+')');return;}
 const a=rig.arms[catching?'left':'right'],k=clamp((u-.2)/.5,0,1),t=catching?1-k:k,edge=svg.viewBox?.baseVal?.x+12||12,x=a.hx+(edge-a.hx)*t,y=a.hy-12-Math.sin(Math.PI*t)*65;
 ball.setAttribute('transform','translate('+x+' '+y+') rotate('+(t*270)+')');
}
function markup(source,hero){if(typeof document==='undefined')return source;const t=document.createElement('template');t.innerHTML=source;const svg=t.content.firstElementChild;if(!svg)return source;install(svg,{natural:hero?.sourceAppearanceId==='natural',color:hero?.color});return svg.outerHTML;}
function destroy(svg){globalThis.VabesActionProps?.destroy(svg);const r=rigs.get(svg);if(!r)return;for(const u of r.undo.reverse()){if(u.created)u.node.remove();else if('html'in u){u.node.innerHTML=u.html;if(u.transform===null)u.node.removeAttribute('transform');else u.node.setAttribute('transform',u.transform);}else if(u.visibility===null)u.node.removeAttribute('visibility');else u.node.setAttribute('visibility',u.visibility);u.node.removeAttribute('data-limb');}delete svg.dataset.handRig;rigs.delete(svg);}
globalThis.VabesHandRig=Object.freeze({install,pose,prop,markup,destroy,solveArm,solveLeg,handPosition,version:2});
})();
