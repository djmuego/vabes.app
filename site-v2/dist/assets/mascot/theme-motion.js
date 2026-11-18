/* VABES_ACTION_PROPS_START */
/* Skin-independent SVG props. The owning character supplies time and measured hand joints. */
(()=>{'use strict';
 const ns='http://www.w3.org/2000/svg',states=new WeakMap(),clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0)),ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const registry=Object.freeze({
  'sphere-sleepy':'sleepy','sphere-sleep':'sleep','sphere-dive':'sphere','ship-signal-left':'signal-left','ship-signal-right':'signal-right','ship-signal-both':'signal-both','attention-flag':'attention','ship-tablet':'tablet','ship-lever':'lever','ship-radar':'radar','ship-aura-check':'aura','ship-receive':'receiver','ship-route':'chart','ship-shield':'shield','ship-dodge':'parcel','ship-repair':'spanner','ship-joystick':'joystick','ship-launch':'launch','ship-docking':'delivery','ship-dish':'dish','ship-buttons-calm':'buttons','ship-buttons-rush':'buttons','ship-buttons-lazy':'buttons','ship-limit':'timer','ship-reconnect':'cable',
  'twins-spar':'snow-left','twins-prank':'snow-right','twins-chase':'cola','prop-blaster':'blaster','prop-comb':'comb','prop-camera':'camera','prop-listen':'listen','prop-water':'water','prop-fishing':'fishing','prop-umbrella':'umbrella','prop-magnifier':'magnifier','prop-coffee':'coffee','prop-paperplane':'plane','prop-magic':'magic','prop-clean':'clean'
 });
 const shapes={
  flag:'<path d="M0 3V-66" stroke="#c8b18b" stroke-width="2.5"/><path data-flag-cloth d="M0-64Q20-72 40-62T78-62V-28Q58-20 39-30T0-30Z" fill="#73aeb6" stroke="#e6cea0"/><path d="M30-55v18m0 6v2" stroke="#f2e7c9" stroke-width="3"/>',
  siren:'<path d="M-9-14H8L28-23V2L8-6H-9Z" fill="#42616b"/><path d="M-5-5v10h7V-7" fill="#b9a37b"/><path d="M-8-16h17v-5q-8-12-17 0Z" fill="#c89b66"/><path data-beacon d="m-14-25-8-6m23-2v-10m13 17 9-6" stroke="#d9d2a2" stroke-width="2"/><path data-siren-wave d="M33-19q7 9 0 18m6-24q12 14 0 28" fill="none" stroke="#b2dfe0"/>',
  cola:'<path d="M-10-35h8v9l5 8V2q-7 5-14 0v-20l4-8v-9Z" fill="#553d2b"/><path d="M-10-35h8v5h-8ZM-12-12H2V-2H-12Z" fill="#c7ac77"/><path d="M-8-9h6M-8-6h4" stroke="#6d5337"/><path d="M-9-23v7" stroke="#b28b5f"/>',
  tablet:'<rect x="-47" y="-30" width="48" height="34" rx="5" fill="#293f48"/><rect x="-42" y="-25" width="38" height="22" rx="2" fill="#436776"/><path d="M-37-19H-12M-37-13H-19M-37-7H-14" stroke="#b2e4df"/><circle cx="-23" cy="1" r="1" fill="#e5cf9e"/><path data-swipe d="m-13-20 1 7 4-3Z" fill="#f1d7a3"/>',
  radar:'<rect x="-44" y="-37" width="44" height="40" rx="5" fill="#253e45"/><circle cx="-22" cy="-17" r="16" fill="#365a63"/><path d="M-38-17h32M-22-33v32" stroke="#a8d8d2" stroke-opacity=".4"/><circle cx="-22" cy="-17" r="8" fill="none" stroke="#9bd9d3" stroke-opacity=".5"/><path data-radar-sweep d="M-22-17v-16" stroke="#d1ece2" stroke-width="2"/><circle data-radar-dot cx="-14" cy="-23" r="2" fill="#f2d291"/>',
  chart:'<rect x="-48" y="-33" width="49" height="37" rx="5" fill="#293f48"/><path d="M-41-27h35v23h-35ZM-31-27v23m13-23v23M-41-15h35" stroke="#759b9e" stroke-width=".7"/><path data-route-path d="m-38-8 11-14 9 9 9-11" fill="none" stroke="#b9e4da" stroke-width="2" stroke-dasharray="55"/><circle cx="-9" cy="-24" r="2" fill="#f3d399"/>',
  scanner:'<rect x="-8" y="-22" width="16" height="26" rx="4" fill="#314c55"/><rect x="-4" y="-18" width="8" height="10" rx="1" fill="#a6d8d9"/><circle cy="-3" r="2" fill="#e4c997"/>',
  spanner:'<path d="m-2 2 19-23c-5-8 0-15 6-16l-2 9 6 3 5-7c4 8 0 14-8 13L7 7Z" fill="#91a8ad"/><path d="m0 2 5 3" stroke="#f1d2a1" stroke-width="2"/>',
  comb:'<path d="M-28-9H2V-4H-28ZM-26-4V6m5-10V6m5-10V6m5-10V6m5-10V6" fill="#c9ad78" stroke="#f1d7a2" stroke-width="2" stroke-linecap="round"/>',
  camera:'<path d="M-35-19h8l3-5h14l4 5h8V4h-37Z" fill="#2b4149"/><rect x="-32" y="-16" width="9" height="7" rx="2" fill="#96c8cc"/><circle cx="-11" cy="-8" r="10" fill="#566d73"/><circle cx="-11" cy="-8" r="6" fill="#a4d9da"/><circle data-camera-led cx="-27" cy="-3" r="2" fill="#e8cb8f"/>',
  listen:'<path d="M-14-12h14L-2 3H-12Z" fill="#e5d6b7"/><path d="M0-10c11-2 10 10-2 9" fill="none" stroke-width="2"/><path data-signal-wave d="M-22-13q-8 8 0 16m-5-21q-12 13 0 26" fill="none" stroke="#b1dcd8"/>',
  water:'<path d="M-18-21H3L6 1H-17Z" fill="#476471"/><path d="M-15-20c-9-17 12-22 15-2M5-15l15-10 4 4L8-7" fill="none" stroke-width="4"/><path d="m19-26 7 8" stroke="#e7cc98" stroke-width="3"/>',
  fishing:'<path d="M0 1-13-62" stroke="#c5ad7b" stroke-width="3"/><path d="m-13-62 9 2" stroke="#f2d5a3"/><circle cx="-1" cy="-6" r="5" fill="#415c65"/><path d="M-6-6H4" stroke="#e7d4b0"/>',
  umbrella:'<path d="M0 1v-46M0 1q0 9-7 7" stroke="#d0b67f" stroke-width="2.5" fill="none"/><path d="M-35-39Q0-78 35-39q-12-8-23 0-12-8-24 0-11-8-23 0Z" fill="#426775"/><path d="M0-62Q-14-55-12-39M0-62q14 7 12 23" fill="none" stroke="#a6d4d3"/>',
  magnifier:'<path d="M0 0-14-17" stroke="#cbb180" stroke-width="5"/><circle cx="-24" cy="-28" r="17" fill="#9cdae2" fill-opacity=".15" stroke-width="3"/><path d="m-31-34 5-5" stroke="#d6f0e9" stroke-width="2"/>',
  coffee:'<path d="M-19-20H0L-2 0h-15Z" fill="#e5d9be"/><path d="M0-17c13-3 11 12-2 10M-13-26q-6-5 0-10M-6-27q-6-5 0-10" fill="none" stroke-width="2"/>',
  plane:'<path d="m-25-12 40 7-31 14 2-13Z" fill="#e8e1ce"/><path d="m-25-12 11 8L15-5m-29 1-2 13" fill="none" stroke="#9b916f"/>',
  magic:'<path d="M0 0-20-32" stroke="#607d8b" stroke-width="4"/><path d="m-20-39 2 5 6 1-5 3 1 6-4-4-5 3 2-6-4-4 6 1Z" fill="#eed69e"/>',
  clean:'<path d="m0 1-16-23" stroke="#ae946b" stroke-width="4"/><path d="m-24-36 20 7-5 15-21-8Z" fill="#8eb9ba"/><path d="m-27-31 19 7m-20-3 18 7" stroke="#c9e2d5"/>',
  blaster:'<path d="M-11-10H18L26-4V3H7L2 15H-8L-5 1H-12Z" fill="#354b55"/><path d="M17-9V3M-3 4H3" stroke="#a7d7db" stroke-width="2"/><circle cx="21" cy="-3" r="2" fill="#d7f1ed"/>',
  dish:'<path d="M0 1v-20M-13 2h26" stroke-width="3"/><path d="M-23-45Q-15-13 14-25Z" fill="#445c67"/><path d="M-19-43Q-9-21 12-27" fill="none" stroke="#a8d9de"/><path d="m-9-33 17-17" stroke-width="2"/><circle cx="10" cy="-52" r="3" fill="#c1e7df"/>',
  cable:'<path d="M-14-7H1V2h-15ZM-12-7v-6m10 6v-6" fill="#3c5966"/><path d="M-7 3q-2 20-24 17" fill="none" stroke="#a8b8bc" stroke-width="3"/>',
  timer:'<rect x="-32" y="-38" width="32" height="41" rx="5" fill="#2c4650"/><path d="M-26-32h20M-26-5h20m-18-26c0 15 16 12 16 25m-16 0c0-13 16-10 16-25" fill="none"/><path data-timer-sand d="m-23-29 14 0-7 11Z" fill="#e8ce97"/><circle cx="-16" cy="-1" r="1" fill="#a8d8da"/>'
 };
 function node(doc,tag,attrs={},parent){const n=doc.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));parent?.append(n);return n;}
 function markup(n,source){if(n.__actionMarkup!==source){n.innerHTML=source;n.__actionMarkup=source;}}
 function item(state,kind,anchor='right',key=kind){let n=state.items.get(key);if(!n){n=node(state.root.ownerDocument,'g',{'data-item':key,'data-device':kind,'data-attach':anchor,stroke:'#c8b18b','stroke-width':1.4,'stroke-linejoin':'round','stroke-linecap':'round'},state.root);n.innerHTML=shapes[kind]||'';state.items.set(key,n);}return n;}
 function position(n,p,angle=0){n.setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+angle+')');}
 function makeDots(s,count,type='spark'){for(let i=0;i<count;i++)item(s,type,'stage',type+i);}
 function draw(svg,scene,progress,ctx){
  const kind=registry[scene];let s=states.get(svg);if(!kind){if(s)s.root.hidden=true,s.root.setAttribute('visibility','hidden');return false;}
  if(!s){s={root:node(svg.ownerDocument,'g',{'data-part':'action-props','aria-hidden':'true'},svg),items:new Map(),scene:null};states.set(svg,s);}
  const u=clamp(progress,0,1),h=ease((u-.035)/.09)*ease((.97-u)/.09),{left,right,cx,shoulderY,hipY}=ctx,top=shoulderY-133,ground=hipY+16,phase=u*Math.PI*2;
  s.root.removeAttribute('hidden');s.root.setAttribute('visibility',h>.001?'visible':'hidden');s.root.setAttribute('opacity',h);s.root.dataset.actionProp=scene;s.root.dataset.device=kind;
  if(s.scene!==scene||u<(s.lastProgress||0)-.03){s.root.replaceChildren();s.items.clear();s.scene=scene;s.releaseOrigin=null;}s.lastProgress=u;
  const hand=type=>{const g=item(s,type);position(g,right);return g;},stage=(type,key=type)=>item(s,type,'stage',key);
  if(['tablet','radar','chart','spanner','comb','camera','listen','water','fishing','umbrella','magnifier','coffee','plane','magic','clean','blaster','dish','cable','timer','cola'].includes(kind)){
   const g=hand(kind);let angle=0;
   if(kind==='tablet'||kind==='chart'){
    position(g,{x:right.x,y:right.y});
    const swipe=g.querySelector('[data-swipe]');
    if(swipe){
     const x=left.x-right.x,y=left.y-right.y,contact=x>-43&&x<-4&&y>-25&&y<-3;
     swipe.setAttribute('visibility',contact?'visible':'hidden');
     swipe.setAttribute('transform','translate('+(x+13)+' '+(y+20)+')');
    }
    g.querySelector('[data-route-path]')?.setAttribute('stroke-dashoffset',String(55*(1-ease((u-.15)/.65))));
   }
   if(kind==='radar'){g.querySelector('[data-radar-sweep]').setAttribute('transform','rotate('+(u*720)+' -22 -17)');g.querySelector('[data-radar-dot]').setAttribute('opacity',String(.35+.65*Math.max(0,Math.sin(u*30))));}
   if(kind==='spanner')angle=Math.sin(u*45)*18;
   if(kind==='comb')angle=-30+Math.sin(u*24)*12;
   if(kind==='camera')g.querySelector('[data-camera-led]').setAttribute('opacity',Math.sin(u*45)>0?'1':'.25');
   if(kind==='listen')g.querySelector('[data-signal-wave]').setAttribute('opacity',String(.3+.7*Math.abs(Math.sin(u*20))));
   if(kind==='water')angle=-12-Math.sin(u*Math.PI)*20;
   if(kind==='cola')angle=Math.sin(u*18)*12;
   if(kind==='coffee')angle=-Math.sin(u*Math.PI)*18;
   if(kind==='clean')angle=Math.sin(u*35)*24;
   if(kind==='dish')angle=Math.sin(u*14)*(u<.6?12:2);
   if(!['tablet','chart'].includes(kind))position(g,right,angle);
   if(kind==='magnifier'){const pixel=stage('pixel');markup(pixel,'<rect x="-4" y="-4" width="8" height="8" fill="#cfbe91" stroke="#f7e8c4"/>');position(pixel,{x:right.x-24,y:right.y-28});}
   if(kind==='timer'){g.querySelector('[data-timer-sand]').setAttribute('transform','translate(-16 -18) scale(1 '+(.4+.6*(1-u))+') translate(16 18)');}
   if(kind==='dish'||kind==='cable'){for(let i=0;i<3;i++){const wave=stage('signal','signal'+i);markup(wave,'<path d="M-6 8Q-14 0-6-8" fill="none" stroke="#a9dce0" stroke-width="1.7"/>');position(wave,{x:right.x-24-i*7,y:right.y-38},0);wave.setAttribute('opacity',String((.2+.8*Math.sin((u*4+i/3)%1*Math.PI))*h));}const led=stage('lock');markup(led,'<circle r="5" fill="#a9d9cf"/><path d="m-3 0 2 2 4-4" fill="none" stroke="#365259"/>');position(led,{x:right.x+12,y:right.y-34});led.setAttribute('opacity',String(ease((u-.58)/.14)));}
  }
  if(kind==='snow-left'||kind==='snow-right'){
   const side=kind==='snow-left'?'left':'right',p=side==='left'?left:right;if(u>=.39&&!s.releaseOrigin)s.releaseOrigin={...p};const origin=s.releaseOrigin||p,aim=ctx.aim||{x:side==='left'?-1:1,y:0},k=clamp((u-.39)/.47,0,1),box=svg.viewBox?.baseVal,minX=(box?.x||0)+12,maxX=(box?.x||0)+(box?.width||304)-12,minY=(box?.y||0)+12,maxY=Math.min(ground+8,(box?.y||0)+(box?.height||304)-12),target={x:clamp(origin.x+aim.x*110,minX,maxX),y:clamp(origin.y+aim.y*105,minY,maxY)},ball=stage('snowball');markup(ball,'<circle r="6" fill="#f0f5ef" stroke="#a6cbd3"/><path d="m-3-1 3-3 2 3-3 3" stroke="#c3d8db" fill="none"/>');position(ball,u<.39?p:{x:origin.x+(target.x-origin.x)*k,y:clamp(origin.y+(target.y-origin.y)*k-Math.sin(k*Math.PI)*27,minY,maxY)},k*270);ball.setAttribute('opacity',String(k>.9?1-ease((k-.9)/.1):1));
   if(k>.7){for(let i=0;i<4;i++){const flake=stage('snowflake','snowflake'+i),q=clamp((k-.7)/.3,0,1);markup(flake,'<circle r="1.5" fill="#cfe6e8"/>');position(flake,{x:target.x+Math.cos(i*1.57)*q*12,y:target.y+Math.sin(i*1.57)*q*12});flake.setAttribute('opacity',String(1-q));}}
  }
  if(['buttons','launch','lever','joystick','receiver','signal-left','signal-right','signal-both'].includes(kind)){
   const desk=stage('console');markup(desk,'<path d="M-71-12H71L81 12H-81Z" fill="#2b3d45" stroke="#c8b18b"/><path d="M-81 12v7H81v-7" fill="#1f323b" stroke="#ad946d"/><rect x="-26" y="-9" width="52" height="11" rx="2" fill="#4e7782" stroke="#a2d5d5"/>');position(desk,{x:cx,y:shoulderY+49});
   for(let i=0;i<12;i++){const bank=i<6?-1:1,index=i%6,row=Math.floor(index/3),x=cx+bank*(39+(index%3)*14),y=shoulderY+47+row*8,press=scene==='ship-buttons-lazy'?Math.max(0,Math.sin(u*12-2)):scene==='ship-buttons-calm'?Math.max(0,Math.sin(u*18)):Math.max(0,Math.sin(u*80+i));const button=stage('key','key'+i);markup(button,'<ellipse rx="5" ry="2.5" stroke="#b99e6d"/>');const activeBank=kind==='signal-left'?bank<0:kind==='signal-right'?bank>0:kind==='signal-both'?(u<.46?bank<0:bank>0):true;button.firstElementChild.setAttribute('fill',activeBank&&press>.64?'#bbe8de':'#d5c39e');position(button,{x,y:y+press});}
   if(kind==='lever'||kind==='joystick'){const base={x:cx+53,y:shoulderY+52},link=stage('lever');markup(link,'<ellipse rx="14" ry="5" fill="#293f48" stroke="#c8b18b"/><path stroke="#abc0c4" stroke-width="5"/><circle data-contact-right r="7" fill="#d5bc8d" stroke="#715f46"/>');link.children[0].setAttribute('cx',base.x);link.children[0].setAttribute('cy',base.y);link.children[1].setAttribute('d','M'+base.x+' '+base.y+'L'+right.x+' '+right.y);link.children[2].setAttribute('cx',right.x);link.children[2].setAttribute('cy',right.y);}
   if(kind==='receiver'||kind==='launch'){const k=clamp((u-.15)/.7,0,1),start=kind==='receiver'?cx+116:right.x,end=kind==='receiver'?right.x:cx-112,x=start+(end-start)*k,packet=stage('packet');markup(packet,'<rect x="-9" y="-6" width="18" height="12" rx="2" fill="#a7d9dd" stroke="#d9ece4"/><path d="m-7-4 7 5 7-5" fill="none" stroke="#3e636f"/>');position(packet,{x,y:shoulderY+26-Math.sin(k*Math.PI)*16},Math.sin(k*Math.PI)*7);}
  }
  if(kind==='cable'){const port=stage('port');markup(port,'<rect x="-10" y="-4" width="20" height="9" rx="2" fill="#263e48" stroke="#bfac86"/><path d="M-4-2v5m8-5v5" stroke="#a8dbde"/>');position(port,{x:cx+53,y:shoulderY+31});}
  if(kind==='signal-left'||kind==='signal-right'||kind==='signal-both'){
   const isLeft=kind==='signal-left'||kind==='signal-both'&&u<.46,local=kind==='signal-both'?(u<.46?u/.46:(u-.46)/.54):u,k=clamp((local-.05)/.32,0,1),end=isLeft?left:right,start=cx+(isLeft?-116:116),packet=stage('direction-packet');markup(packet,'<rect x="-6" y="-4" width="12" height="8" rx="2" fill="#a6e0dd" stroke="#dce8d7"/><path d="M-4 0h8" stroke="#3e636b"/>');position(packet,{x:start+(end.x-start)*k,y:shoulderY+26+(end.y-shoulderY-26)*k-Math.sin(k*Math.PI)*8});packet.setAttribute('opacity',String(1-ease((k-.8)/.2)));s.root.dataset.signalSide=isLeft?'left':'right';
  }
  if(kind==='attention'){
   const flag=item(s,'flag','left');position(flag,left,Math.sin(u*34)*7);const ripple=Math.sin(u*32)*5;flag.querySelector('[data-flag-cloth]').setAttribute('d','M0-64Q20 '+(-70+ripple)+' 40-62T78 '+(-62-ripple*.5)+'V-28Q58 '+(-20-ripple)+' 39-30T0-30Z');const siren=hand('siren'),flash=.28+.72*Math.sin(u*12)**2;siren.querySelector('[data-beacon]').setAttribute('opacity',String(flash));siren.querySelector('[data-siren-wave]').setAttribute('opacity',String(flash));
  }
  if(kind==='sleep'||kind==='sleepy'){
   for(let i=0;i<3;i++){const z=stage('zzz','zzz'+i),q=(u*.8+i/3)%1;markup(z,'<path d="M-5-5H5L-5 5H5" fill="none" stroke="#d3c39d" stroke-width="1.7"/>');position(z,{x:cx-58-i*8,y:top+17-q*22});z.setAttribute('opacity',String((kind==='sleepy'?.6:1)*Math.sin(q*Math.PI)));}
  }
  if(kind==='sphere'){
   const portal=stage('portal');markup(portal,'<ellipse rx="63" ry="10" fill="#9cdde2" fill-opacity=".08" stroke="#a4d5db" stroke-opacity=".7"/><ellipse rx="45" ry="6" fill="none" stroke="#e2d09f" stroke-dasharray="5 7"/>');position(portal,{x:cx,y:ground+7});const activity=clamp((u-.16)/.24,0,1)*(1-clamp((u-.65)/.24,0,1));portal.setAttribute('opacity',String(.3+.7*activity));for(let i=0;i<4;i++){const spark=stage('spark','spark'+i),q=(u*2+i/4)%1;markup(spark,'<circle r="2" fill="#b2e5df"/>');position(spark,{x:cx+Math.cos(i*1.57)*42,y:ground+7-Math.sin(q*Math.PI)*22*activity});spark.setAttribute('opacity',String(Math.sin(q*Math.PI)*activity));}
  }
  if(kind==='aura'){
   hand('scanner');const ring=stage('aura');markup(ring,'<ellipse rx="58" ry="10" fill="#9fdae1" fill-opacity=".05" stroke="#9dd1d6" stroke-opacity=".5"/><ellipse rx="42" ry="6" fill="none" stroke="#a3dce0" stroke-dasharray="6 8"/>');position(ring,{x:cx,y:ground+7});ring.setAttribute('opacity',String(.45+.45*Math.sin(u*18)**2));
   const beam=stage('scan');markup(beam,'<path fill="#a5dce1" fill-opacity=".05" stroke="#9bd1d7" stroke-opacity=".22"/>');beam.firstElementChild.setAttribute('d','M'+right.x+' '+(right.y+3)+'L'+(cx-40)+' '+(ground+7)+'L'+(cx+40)+' '+(ground+7)+'Z');
  }
  if(kind==='shield'){
   const g=stage('shield');markup(g,'<path d="M0-30 23-18 20 13 0 30-20 13-23-18Z" fill="#9ed9dd" fill-opacity=".16" stroke="#b8e5e2" stroke-width="2"/><path d="m-10-1 7 8 15-19" stroke="#dcefe5" stroke-width="2" fill="none"/>');position(g,{x:right.x+8,y:right.y-12});const p=stage('incoming');markup(p,'<circle r="5" fill="#ddc08b"/><path d="M6 0h12" stroke="#a6dce2"/>');const k=clamp((u-.1)/.7,0,1);position(p,{x:cx+110-k*50,y:right.y-12-Math.max(0,k-.5)*90});
  }
  if(kind==='parcel'||kind==='delivery'){
   const pack=stage('package');markup(pack,'<path d="m-14-9 14-7 14 7v18L0 16-14 9Z" fill="#a98a56" stroke="#e2c493"/><path d="m-14-9 14 7 14-7M0-2v18m-8-29 14 7" fill="none" stroke="#f0dbad"/>');const k=ease((u-.1)/.74);position(pack,kind==='parcel'?{x:cx-116+232*k,y:top+7-Math.sin(k*Math.PI)*9}:{x:right.x+(1-k)*74,y:right.y-15-Math.sin(k*Math.PI)*24},kind==='parcel'?u*340:Math.sin(k*Math.PI)*8);
  }
  if(['blaster','water','coffee','magic','clean','umbrella'].includes(kind)){
   const count=kind==='blaster'?6:kind==='umbrella'?7:5;for(let i=0;i<count;i++){const q=(u*(kind==='blaster'?4:2.2)+i/count)%1,particle=stage('particle','particle'+i);let x=right.x,y=right.y,mark='<circle r="2" fill="#b5e7e1"/>';
    if(kind==='blaster'){x+=29+q*34;y-=7+Math.sin(q*Math.PI)*12;mark='<path d="m-2-2 4 4m-4 0 4-4" stroke="#ead59f"/>';}
    if(kind==='water'){x+=22+q*8;y+=-22+q*47;mark='<path d="M0-3Q-4 2 0 3Q4 2 0-3Z" fill="#a1d7dc" stroke="none"/>';}
    if(kind==='coffee'){x-=12+Math.sin(q*Math.PI)*6;y-=27+Math.sin(q*Math.PI)*15;mark='<circle r="2.5" fill="#b99764" stroke="#e3c694"/>';}
    if(kind==='magic'){x-=20+Math.cos(q*6.28)*18;y-=35+Math.sin(q*6.28)*18;mark='<path d="M0-4v8m-4-4h8" stroke="#f0d39e"/>';}
    if(kind==='clean'){x-=20+Math.sin(q*8)*15;y-=24+Math.cos(q*7)*9;mark='<circle r="2" fill="#a4c8cd"/>';}
    if(kind==='umbrella'){x+=-28+i*9;y+=-78+q*36;mark='<path d="m2-4-3 7" stroke="#a4d2db"/>';}
    markup(particle,mark);position(particle,{x,y});particle.setAttribute('opacity',String(Math.sin(q*Math.PI)*h));
   }
  }
  if(kind==='fishing'){
   const k=(.5-.5*Math.cos(u*Math.PI*2)),line=stage('fishing-line'),target={x:cx-57,y:ground+6-k*34};markup(line,'<path fill="none" stroke="#b1d6d7" stroke-width=".8"/><path fill="none" stroke="#d5bf91"/>');line.children[0].setAttribute('d','M'+(right.x-13)+' '+(right.y-62)+'Q'+(cx-55)+' '+(right.y-61)+' '+target.x+' '+target.y);line.children[1].setAttribute('d','M'+target.x+' '+target.y+'q-7 12 2 8');const idea=stage('caught-idea');markup(idea,'<path d="m0-7 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#e7cf98"/>');position(idea,{x:target.x,y:target.y+7});idea.setAttribute('opacity',String(ease((u-.42)/.2)));}
  if(kind==='plane'){
   const plane=s.items.get('plane'),k=ease((u-.28)/.58),box=svg.viewBox?.baseVal,maxX=(box?.x||0)+(box?.width||304)-18;if(u>=.28&&!s.releaseOrigin)s.releaseOrigin={...right};const origin=s.releaseOrigin||right;position(plane,{x:origin.x+(maxX-origin.x)*k,y:origin.y-Math.sin(k*Math.PI)*30},-k*15);
  }
  if(kind==='water'){const plant=stage('plant');markup(plant,'<path d="M-9 0H9L6 15H-6Z" fill="#a08b6b"/><path d="M0 0v-15q-13-12-15-4 0 8 15 10m0-5q9-14 15-8-1 8-15 13" fill="#83b9aa" stroke="#bed6b9"/>');position(plant,{x:Math.min(cx+95,right.x+30),y:ground-8});}
  return true;
 }
 function destroy(svg){const s=states.get(svg);s?.root.remove();states.delete(svg);}
 globalThis.VabesActionProps=Object.freeze({draw,destroy,registry,version:1});
})();

/* VABES_ACTION_PROPS_END */
/* VABES_DISPLAY_WING_DEPENDENCY_START */
if(!globalThis.VabesDisplayWingMotion){
/* Generated by tools/build-display-wing-motion.mjs — do not edit by hand. */
(() => {
/** W103 display-wing rig constants and SVG structure checks. */

const WING_SCREEN_IDLE_OPACITY = 0.18;
const WING_SCREEN_ACTIVE_OPACITY = 1;
const GESTURE_FLASH_MS = 160;
const GESTURE_RETURN_MS = 280;
const COMMAND_PULSE_MS = 180;
const COMMAND_SIGNAL_TRAVEL_MS = 240;

const DISPLAY_WING_PARTS = Object.freeze([
  'wing-screen',
  'wing-screen-content',
  'accessory',
]);

/**
 * @param {string} svgMarkup theme fragment or full SVG
 * @returns {{ ok: true } | { ok: false, reason: string }}
 */
function validateDisplayWingRigMarkup(svgMarkup) {
  const src = String(svgMarkup ?? '');
  if (!src.includes('data-part="wing-left"')) {
    return { ok: false, reason: 'missing wing-left anchor' };
  }
  for (const part of DISPLAY_WING_PARTS) {
    const needle = `data-part="${part}"`;
    const first = src.indexOf(needle);
    if (first < 0) return { ok: false, reason: `missing ${part}` };
    if (src.indexOf(needle, first + needle.length) >= 0) {
      return { ok: false, reason: `duplicate ${part}` };
    }
  }
  const wingLeftOpen = src.indexOf('<g data-part="wing-left"');
  const screenOpen = src.indexOf('<g data-part="wing-screen"');
  const wingRightOpen = src.indexOf('<g data-part="wing-right"');
  if (wingLeftOpen < 0 || screenOpen < 0 || wingRightOpen < 0) {
    return { ok: false, reason: 'wing groups not found' };
  }
  if (!(wingLeftOpen < screenOpen && screenOpen < wingRightOpen)) {
    return { ok: false, reason: 'wing-screen must nest under wing-left before wing-right' };
  }
  const contentOpen = src.indexOf('<g data-part="wing-screen-content"');
  if (!(screenOpen < contentOpen)) {
    return { ok: false, reason: 'wing-screen-content must nest under wing-screen' };
  }
  return { ok: true };
}

/**
 * Hologram hover theme display-wing SVG (nested under wing-left).
 * @param {{ accent?: string }} [opts]
 */
function hologramDisplayWingMarkup(opts = {}) {
  const accent = opts.accent ?? '#a0f2f9';
  return `<g data-part="wing-screen" opacity="${WING_SCREEN_IDLE_OPACITY}">
   <rect x="98" y="188" width="34" height="22" rx="3" fill="${accent}" fill-opacity=".35" stroke="#d2d8f3" stroke-width=".8"/>
   <g data-part="wing-screen-content" clip-path="inset(0)">
    <path d="M102 194H128" stroke="#e0eaff" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M102 199H120" stroke="#e0eaff" stroke-width="1" stroke-linecap="round" opacity=".85"/>
    <path d="M102 204H124" stroke="#e0eaff" stroke-width="1" stroke-linecap="round" opacity=".7"/>
    <path d="M124 206L128 203L128 209Z" fill="#7dffb2" stroke="#5ecf96" stroke-width=".6"/>
   </g>
  </g>`;
}

/** Small chest accessory group for hologram torso. */
function hologramAccessoryMarkup() {
  return `<g data-part="accessory"><circle cx="160" cy="188" r="4.5" fill="none" stroke="#ffce6b" stroke-width="1.1" opacity=".85"/><path d="M160 184L162 190L160 192L158 190Z" fill="#ffce6b" fill-opacity=".55"/></g>`;
}

/** W103 display-wing pointer gesture classification (visual contract only). */

const TAP_MAX_OFFSET_PX = 8;
const TAP_MAX_MS = 350;
const SWIPE_MIN_PATH_PX = 32;
const SWIPE_MIN_MS = 100;
const SWIPE_MAX_MS = 600;
const SWIPE_CONTENT_SHIFT_PX = 12;

/**
 * @param {{ downX: number, downY: number, upX: number, upY: number, elapsedMs: number }} input
 * @returns {{ type: 'tap', part: 'wing-screen' } | null}
 */
function classifyTap(input) {
  const { downX, downY, upX, upY, elapsedMs } = input;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > TAP_MAX_MS) return null;
  const dist = Math.hypot(upX - downX, upY - downY);
  if (dist > TAP_MAX_OFFSET_PX) return null;
  return { type: 'tap', part: 'wing-screen' };
}

/**
 * @param {{ dx: number, dy: number, pathPx: number, elapsedMs: number }} input
 * @returns {{ type: 'swipe', part: 'wing-screen', direction: 'left'|'right'|'up'|'down' } | null}
 */
function classifySwipe(input) {
  const { dx, dy, pathPx, elapsedMs } = input;
  if (!Number.isFinite(pathPx) || pathPx < SWIPE_MIN_PATH_PX) return null;
  if (!Number.isFinite(elapsedMs) || elapsedMs < SWIPE_MIN_MS || elapsedMs > SWIPE_MAX_MS) return null;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax === 0 && ay === 0) return null;
  let direction;
  if (ax >= ay) direction = dx < 0 ? 'left' : 'right';
  else direction = dy < 0 ? 'up' : 'down';
  return { type: 'swipe', part: 'wing-screen', direction };
}

/**
 * Command gestures never originate from pointer input.
 * @param {'tap'|'swipe'|'command'|string} gestureType
 * @returns {boolean}
 */
function pointerMayEmitGesture(gestureType) {
  return gestureType === 'tap' || gestureType === 'swipe';
}

/** W103 display-wing opacity, flash and content shift timing. */

/**
 * @returns {{
 *   trigger: (type: 'tap'|'swipe'|'command', nowMs: number, swipeDirection?: string) => void,
 *   sample: (nowMs: number, opts?: { workActive?: boolean }) => {
 *     wingScreenOpacity: number,
 *     contentTranslateX: number,
 *     commandPulse: boolean,
 *   },
 * }}
 */
function createDisplayWingVisualState() {
  let activeUntil = 0;
  let flashUntil = 0;
  let commandPulseUntil = 0;
  let contentShiftX = 0;

  return {
    trigger(type, nowMs, swipeDirection) {
      if (!Number.isFinite(nowMs)) return;
      if (type === 'command') {
        commandPulseUntil = nowMs + COMMAND_PULSE_MS;
      }
      flashUntil = nowMs + GESTURE_FLASH_MS;
      activeUntil = nowMs + GESTURE_RETURN_MS;
      if (type === 'swipe' && swipeDirection === 'left') {
        contentShiftX = -SWIPE_CONTENT_SHIFT_PX;
      } else if (type === 'swipe' && swipeDirection === 'right') {
        contentShiftX = SWIPE_CONTENT_SHIFT_PX;
      } else if (type !== 'swipe') {
        contentShiftX = 0;
      }
    },
    sample(nowMs, opts = {}) {
      const workActive = opts.workActive === true;
      const inGesture = nowMs < activeUntil;
      const flash = nowMs < flashUntil;
      const commandPulse = nowMs < commandPulseUntil;
      const bright = flash || inGesture || commandPulse;
      const wingScreenOpacity =
        bright || workActive ? WING_SCREEN_ACTIVE_OPACITY : WING_SCREEN_IDLE_OPACITY;
      const contentTranslateX = inGesture ? contentShiftX : 0;
      return { wingScreenOpacity, contentTranslateX, commandPulse };
    },
  };
}

/** Applies sampled display-wing visuals to theme SVG part nodes. */

/**
 * @param {Record<string, { setAttribute: (name: string, value: string) => void, removeAttribute?: (name: string) => void }>} parts
 * @param {{ wingScreenOpacity: number, contentTranslateX: number }} visual
 */
function applyDisplayWingVisualToParts(parts, visual) {
  const screen = parts?.['wing-screen'];
  const content = parts?.['wing-screen-content'];
  if (screen) {
    screen.setAttribute('opacity', String(visual.wingScreenOpacity));
  }
  if (content) {
    const tx = visual.contentTranslateX;
    if (tx) content.setAttribute('transform', `translate(${tx} 0)`);
    else content.removeAttribute?.('transform');
  }
}

/**
 * Frame hook for theme-motion / home renderer (one call per draw).
 * @param {Record<string, unknown>} parts
 * @param {ReturnType<import('./display-wing-visual.mjs').createDisplayWingVisualState>} visualState
 * @param {number} nowMs
 * @param {{ workActive?: boolean }} [opts]
 */
function integrateDisplayWingFrame(parts, visualState, nowMs, opts = {}) {
  if (!parts || !visualState) return null;
  const visual = visualState.sample(nowMs, opts);
  applyDisplayWingVisualToParts(parts, visual);
  return visual;
}

globalThis.VabesDisplayWingMotion = Object.freeze({
  createDisplayWingVisualState,
  applyDisplayWingVisualToParts,
  integrateDisplayWingFrame,
  WING_SCREEN_IDLE_OPACITY,
  WING_SCREEN_ACTIVE_OPACITY,
});
})();

}
/* VABES_DISPLAY_WING_DEPENDENCY_END */
/* VABES_HAND_RIG_START */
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

/* VABES_HAND_RIG_END */
/* Independent theme adapter: host animation remains the sole frame authority. */
(() => {
  'use strict';
  const validThemes=new Set(['natural','robot','hologram','hologram-classic']);
  const adapters=new WeakMap();let serial=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
  const smooth=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));
  const pointer={inside:false,x:0,y:0,at:-Infinity};
  let listening=false,attachmentCount=0;
  const pointerMove=e=>{if(e.pointerType==='touch')return;pointer.inside=true;pointer.x=e.clientX;pointer.y=e.clientY;pointer.at=performance.now();};
  const pointerLeave=()=>{pointer.inside=false;};
  const pointerVisibility=()=>{if(document.hidden)pointerLeave();};
  function watchPointer() {
    if(listening||typeof document==='undefined')return;listening=true;
    document.addEventListener('pointermove',pointerMove,{passive:true});
    document.addEventListener('pointerleave',pointerLeave);
    globalThis.addEventListener?.('blur',pointerLeave);
    document.addEventListener('visibilitychange',pointerVisibility);
  }
  function unwatchPointer(){if(!listening||attachmentCount)return;listening=false;document.removeEventListener?.('pointermove',pointerMove);document.removeEventListener?.('pointerleave',pointerLeave);document.removeEventListener?.('visibilitychange',pointerVisibility);globalThis.removeEventListener?.('blur',pointerLeave);pointerLeave();}
  const sceneDefinitions = [
    ['takeoff','Взлёт и возвращение','Take off and return','flight',5.8],
    ['hover','Держаться в воздухе','Hold in the air','flight',4.8],
    ['glide-left','Полёт влево','Glide left','flight',5.4],
    ['glide-right','Полёт вправо','Glide right','flight',5.4],
    ['land','Мягкая посадка','Soft landing','flight',4.6],
    ['land-from-above','Посадка сверху','Land from above','flight',5.2],
    ['hop','Маленький прыжок','Small hop','flight',2.0],
    ['step-left','Шаги влево','Step left','flight',3.2],
    ['step-right','Шаги вправо','Step right','flight',3.2],
    ['turn-left','Посмотреть влево','Look left','life',2.8],
    ['turn-right','Посмотреть вправо','Look right','life',2.8],
    ['working-read','Читает и сопоставляет','Read and compare','work',4.6],
    ['working-write','Формулирует ответ','Compose an answer','work',4.4],
    ['working-think','Обдумывает план','Think through a plan','work',5.2],
    ['working-build','Собирает по шагам','Build step by step','work',4.8],
    ['working-review','Проверяет результат','Review the result','work',5.0],
    ['listening','Внимательно слушает','Listen carefully','conversation',4.4],
    ['speaking','Разговаривает','Speak','conversation',4.6],
    ['explaining-left','Объясняет слева','Explain on the left','conversation',4.8],
    ['explaining-right','Объясняет справа','Explain on the right','conversation',4.8],
    ['agree','Согласна','Agree','conversation',2.6],
    ['disagree','Предлагает перепроверить','Suggest a second look','conversation',3.2],
    ['gentle-mentor','Доброжелательная подсказка','Gentle guidance','conversation',4.4],
    ['curious','Любопытствует','Be curious','life',3.4],
    ['bored','Скучает в ожидании','Wait with a little boredom','life',4.6],
    ['playful','Играет и выглядывает','Playful peek','life',3.0],
    ['preen','Проверяет пёрышки','Inspect feathers','life',3.8],
    ['stretch','Потягивается','Stretch','life',3.0],
    ['nap','Дремлет','Doze','life',5.4],
    ['wake','Просыпается','Wake up','life',2.8],
    ['invite','Приглашает продолжить','Invite the next step','life',3.8],
    ['celebrate','Радуется результату','Celebrate a result','life',3.2],
    ['button-tap','Нажимает кнопку','Tap a button','work',3.2],
    ['desk-type','Печатает двумя руками','Type with both hands','work',4.6],
    ['hand-wave','Машет рукой','Wave hello','conversation',3.2],
    ['hand-shrug','Разводит руками','A little shrug','conversation',3.0],
    ['point-left','Показывает налево','Point left','conversation',3.4],
    ['point-right','Показывает направо','Point right','conversation',3.4],
    ['return-attention','О, вы вернулись!','Welcome back','life',3.6],
    ['paper-toss','Бросает бумажный комочек','Toss a paper ball','life',3.8],
    ['catch','Ловит и прячет','Catch and hide','life',3.6],
    ['answer-arrived','Получен новый ответ','A new answer arrives','conversation',3.6],
    ['coin-trick','Фокус с монеткой','A coin trick','life',4.2],
    ['gift','Маленький подарок','A little gift','life',3.8],
    ['dance','Победный танец','A victory dance','life',4.8],
    ['surprise','Вот это поворот!','What a surprise!','life',3.0],
    ['coffee-break','Кофейная пауза','A coffee break','life',4.5],
    ['high-five','Дай пять!','High five!','conversation',3.4],
    ["arms-up","Руки выше головы","Hands above the head","body",4.6],
    ["big-wave","Большое приветствие","A big hello","body",4.2],
    ["dumbbell-curl","Гантель: ещё один повтор","One more dumbbell curl","body",6],
    ["dumbbell-press","Жим гантелей вверх","Dumbbells overhead","body",6],
    ["boxing-jab","Бокс: пробный джеб","A practice jab","body",4.2],
    ["boxing-combo","Бокс: смешная комбинация","A playful boxing combo","body",5.8],
    ["shadow-duck","Уклон и хитрый взгляд","Duck and a cheeky glance","body",4.6],
    ["victory-flex","Смотрите, какие мышцы!","Look at those muscles!","body",4.2],
    ["warmup-shoulders","Разминает плечи","Shoulder warm-up","body",4.8],
    ["side-stretch","Тянется в стороны","Side-to-side stretch","body",5.2],
    ["squats","Три бодрых приседания","Three cheerful squats","body",5.8],
    ["march","Марш на месте","March in place","body",5],
    ["sneaky-walk","Крадётся за печеньем","Sneaking toward a cookie","body",5.6],
    ["tiptoe","На цыпочках","On tiptoe","body",4.8],
    ["robot-dance","Робот: танец по клеточкам","The robot dance","body",5.2],
    ["disco-dance","Диско под свою музыку","Disco to an imaginary beat","body",5.6],
    ["air-guitar","Воздушная гитара","Air guitar","body",5.4],
    ["juggle","Жонглирует идеями","Juggling ideas","body",6],
    ["balance","Баланс на одной лапке","One-foot balance","body",4.8],
    ["silly-bow","Артистичный поклон","A theatrical bow","body",4.2],
    ["facepalm","Ну как же так…","Oh, really…","body",3.8],
    ["peekaboo","Ку-ку! Я здесь","Peekaboo!","body",4.6],
    ["walk-cycle","Прогулка туда и обратно","A little walk and back","body",6],
    ["taekwondo-kick","Тхэквондо: высокий удар","Taekwondo high kick","body",5],
    ["karate-block","Карате: блок и поклон","Karate block and bow","body",4.8],
    ["jumping-jacks","Прыжки со звёздочкой","Jumping jacks","body",5.4],
    ["button-mash","Пульт: очень важные кнопки","Very important buttons","body",4.8],
    ["twins-spar","Бросает снежок влево","Throw a snowball left","props",7],
    ["twins-prank","Снежок направо","Throw a snowball right","props",7.2],
    ["twins-chase","Кола и бодрый танец","Cola and a cheerful dance","props",7.4],
    ["menu-patrol","К логотипу и обратно","To the logo and back","body",9],
    ["bubble-blaster","Бластер мыльных пузырей","Bubble blaster","body",5.4],
    ["ship-tablet","Проверяет планшет","Checking the tablet","ship",5.2],
    ["ship-lever","Переводит рычаг","Moving the lever","ship",4.8],
    ["ship-radar","Сканирует радар","Scanning the radar","ship",5.6],
    ["ship-aura-check","Проверяет энергию внизу","Checking the energy below","ship",4.8],
    ["ship-receive","Принимает сигнал","Receiving a signal","ship",5.2],
    ["ship-route","Прокладывает маршрут","Plotting a route","ship",5.8],
    ["ship-shield","Поднимает защиту","Raising the shield","ship",4.8],
    ["ship-dodge","Уворачивается у пульта","Dodging beside the console","ship",4.4],
    ["ship-repair","Подкручивает крепление","Repairing a fitting","ship",5.6],
    ["ship-joystick","Управляет джойстиком","Steering the joystick","ship",5.4],
    ["ship-launch","Готовится к старту","Preparing for launch","ship",4.8],
    ["ship-docking","Мягко стыкуется","A gentle docking","ship",5.4],
    ["prop-blaster","Бластер конфетти","Confetti blaster","props",5.6],
    ["prop-comb","Причёсывает хохолок","Combing the crest","props",4.8],
    ["prop-camera","Ловит удачный кадр","Finding the perfect shot","props",5.2],
    ["prop-listen","Прислушивается","Listening closely","props",4.8],
    ["prop-water","Поливает маленький росток","Watering a little sprout","props",5.6],
    ["prop-fishing","Ловит хорошую идею","Fishing for a good idea","props",6.2],
    ["prop-umbrella","Раскрывает зонт","Opening an umbrella","props",5.2],
    ["prop-magnifier","Изучает деталь","Inspecting a detail","props",5.2],
    ["prop-coffee","Делает глоток кофе","Taking a coffee sip","props",5.2],
    ["prop-paperplane","Запускает самолётик","Launching a paper plane","props",5.4],
    ["prop-magic","Показывает маленький фокус","A little magic trick","props",5.2],
    ["prop-clean","Протирает пульт","Polishing the console","props",5.2],
    ["ship-dish","Ловит сигнал тарелкой","Catching a satellite signal","ship",6.2],
    ["ship-buttons-calm","Спокойно нажимает кнопки","Calm button presses","ship",5],
    ["ship-buttons-rush","Торопится у пульта","Rushed button presses","ship",4.8],
    ["ship-buttons-lazy","Лениво нажимает кнопку","A lazy button press","ship",5.6],
    ["ship-limit","Терпеливо ждёт лимит","Waiting for a limit","ship",5.2],
    ["ship-reconnect","Восстанавливает соединение","Reconnecting the cable","ship",5.8],
    ["sphere-sleepy","Клонится ко сну","Getting sleepy","ship",5.4],
    ["sphere-sleep","Спит у сферы","Sleeping by the sphere","ship",6.4],
    ["sphere-dive","Ныряет в сферу и возвращается","Diving into the sphere and returning","ship",7.2],
    ["ship-signal-left","Сигнал слева","Signal from the left","ship",4.8],
    ["ship-signal-right","Сигнал справа","Signal from the right","ship",4.8],
    ["ship-signal-both","Сигналы с двух сторон","Signals from both sides","ship",5.2],
    ["attention-flag","Флаг внимания","Attention flag","ship",6],
    ['oops','Ой, попробуем иначе','Oops, try another way','life',2.8]
  ];
  const flightPhases=Object.freeze([{id:'anticipation',at:0},{id:'extension',at:.15},{id:'launch',at:.23},{id:'powered',at:.38},{id:'glide',at:.62},{id:'approach',at:.76},{id:'contact',at:.87},{id:'settle',at:.92}].map(Object.freeze));
  const scenes=Object.freeze(sceneDefinitions.map(([id,ru,en,group,duration])=>Object.freeze({id,ru,en,group,duration,loopable:id!=='wake',phases:group==='flight'&&!id.startsWith('step')&&id!=='hop'?flightPhases:Object.freeze([{id:'prepare',at:0},{id:'action',at:.18},{id:'hold',at:.4},{id:'recover',at:.78}].map(Object.freeze))})));
  const sceneMap=new Map(scenes.map(s=>[s.id,s]));
  const channelLimits=Object.freeze({x:48,y:38,roll:7,headYaw:1,headPitch:1,headTilt:10,eyeX:1,eyeY:1,eyeClose:.94,brow:3,wingL:60,wingR:60,armL:150,armR:150,elbowL:120,elbowR:120,wristL:75,wristR:75,reachL:1,reachR:1,bodySquash:.18,bodyTwist:10,footL:45,footR:45,footLiftL:24,footLiftR:24,strideL:24,strideR:24,legL:130,legR:130,kneeL:90,kneeR:90,kickL:1,kickR:1,crouch:6,flight:1,talk:1,pulse:1,dive:1,vanish:1});
  const neutral=()=>Object.fromEntries(Object.keys(channelLimits).map(k=>[k,0]));
  const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  const ramp=(u,a,b)=>ease((u-a)/(b-a));
  const windowed=(u,a,b,c,d)=>ramp(u,a,b)*(1-ramp(u,c,d));
  const pulse=u=>Math.sin(Math.PI*clamp(u,0,1))**2;
  function sampleBodyScene(id,u,t){
    const p=neutral(),h=windowed(u,.02,.15,.84,1),e=pulse(u),beat=Math.sin(t*Math.PI*2),sway=Math.sin(t*3),rep=(.5-.5*Math.cos(t*3.1))*h;
    const raised=(amount=1)=>{p.armL=105*amount*h;p.armR=-105*amount*h;p.elbowL=95*amount*h;p.elbowR=-95*amount*h;p.reachL=amount*h;p.reachR=amount*h;};
    if(id==='arms-up'){raised();p.headPitch=-.12*h;p.footL=-2*h;p.footR=2*h;p.bodySquash=-.035*h;}
    if(id==='big-wave'){raised(.92);p.armL=15*h;p.elbowL=0;p.reachL=.05*h;p.wristR=45*Math.sin(t*9)*h;p.headTilt=-3*h;p.y=-1.2*e;}
    if(id==='dumbbell-curl'){p.armR=-12*h;p.elbowR=-(10+100*rep)*h;p.reachR=.18*h;p.wristR=10*h;p.armL=12*h;p.headTilt=-3*rep;p.eyeY=.35*h;p.eyeClose=.18*rep;p.crouch=rep;p.bodyTwist=2*rep;}
    if(id==='dumbbell-press'){const lift=(.5-.5*Math.cos(t*2.5));raised(lift);p.armL+=16*h*(1-lift);p.armR-=16*h*(1-lift);p.elbowL+=30*h*(1-lift);p.elbowR-=30*h*(1-lift);p.reachL+=.13*h*(1-lift);p.reachR+=.13*h*(1-lift);p.crouch=1.8*h*(1-lift);p.eyeClose=.2*h*lift;p.bodySquash=.03*h*(1-lift);}
    if(id==='boxing-jab'||id==='boxing-combo'){const b=id==='boxing-jab'?pulse((u-.23)/.34):Math.max(0,Math.sin(t*6))**3,other=id==='boxing-combo'?Math.max(0,-Math.sin(t*6))**3:0;p.armL=(15+35*b)*h;p.armR=-(15+35*other)*h;p.elbowL=(10+45*b)*h;p.elbowR=-(10+45*other)*h;p.reachL=.32*b*h;p.reachR=.32*other*h;p.wristL=-10*b*h;p.wristR=10*other*h;p.x=(other-b)*5*h;p.roll=(other-b)*2*h;p.bodyTwist=(b-other)*5*h;p.y=-Math.abs(sway)*1.6*h;p.eyeX=-.5*b*h+.5*other*h;p.footLiftL=Math.max(0,beat)*h;p.footLiftR=Math.max(0,-beat)*h;}
    if(id==='shadow-duck'){const duck=pulse((u-.22)/.48);p.armL=65*h;p.armR=-65*h;p.elbowL=45*h;p.elbowR=-45*h;p.reachL=.2*h;p.reachR=.2*h;p.y=8*duck;p.crouch=5*duck;p.roll=-5*duck;p.bodySquash=.14*duck;p.eyeX=.7*duck;p.headTilt=4*duck;}
    if(id==='victory-flex'){p.armL=70*h;p.armR=-70*h;p.elbowL=90*h;p.elbowR=-90*h;p.reachL=.55*h;p.reachR=.55*h;p.bodyTwist=sway*3*h;p.headTilt=-sway*3*h;p.eyeClose=.18*h;}
    if(id==='warmup-shoulders'){p.armL=(30+Math.sin(t*4)*35)*h;p.armR=(-30+Math.cos(t*4)*35)*h;p.elbowL=40*h;p.elbowR=-40*h;p.reachL=.25*h;p.reachR=.25*h;p.roll=Math.sin(t*2)*2*h;p.headTilt=-Math.sin(t*2)*2*h;}
    if(id==='side-stretch'){raised(.8);p.roll=sway*5*h;p.headTilt=sway*3*h;p.bodyTwist=sway*5*h;p.x=sway*3*h;p.reachL+=Math.max(0,sway)*.2*h;p.reachR+=Math.max(0,-sway)*.2*h;}
    if(id==='squats'){const q=(.5-.5*Math.cos(t*3.2))*h;p.y=q*7;p.crouch=q*5;p.bodySquash=.15*q;p.armL=38*h;p.armR=-38*h;p.elbowL=40*h;p.elbowR=-40*h;p.reachL=.22*h;p.reachR=.22*h;p.headPitch=.2*q;}
    if(['march','sneaky-walk','tiptoe','walk-cycle','menu-patrol'].includes(id)){
      const sneak=id==='sneaky-walk',tip=id==='tiptoe',phase=t*(sneak?5:7),pace=Math.sin(phase)*h,liftL=Math.max(0,Math.sin(phase)),liftR=Math.max(0,-Math.sin(phase));
      p.x=id==='march'?Math.sin(phase)*2*h:Math.sin(u*Math.PI*2)*(sneak?34:45)*h;p.y=-Math.abs(Math.sin(phase))*(tip?2:1.4)*h;
      p.strideL=Math.cos(phase)*7*h;p.strideR=-Math.cos(phase)*7*h;p.footLiftL=liftL*(tip?6:8)*h;p.footLiftR=liftR*(tip?6:8)*h;
      p.kneeL=liftL*45*h;p.kneeR=liftR*45*h;p.footL=-Math.cos(phase)*11*h;p.footR=Math.cos(phase)*11*h;
      p.armL=-pace*26;p.armR=pace*26;p.elbowL=(18+liftR*20)*h;p.elbowR=-(18+liftL*20)*h;p.roll=pace*2;p.bodyTwist=pace*3;p.headYaw=Math.cos(u*Math.PI*2)*.35*h;p.eyeX=p.headYaw*1.4;
      if(sneak){p.crouch=2.4*h;p.eyeClose=.15*h;p.bodySquash=.05*h;}if(tip){p.elbowL=50*h;p.elbowR=-50*h;p.armL=40*h;p.armR=-40*h;}
    }
    if(id==='robot-dance'){const tick=Math.tanh(Math.sin(t*5)*4)*h;p.armL=(45+tick*35)*h;p.armR=(-45+tick*35)*h;p.elbowL=75*h;p.elbowR=-75*h;p.reachL=.25*h;p.reachR=.25*h;p.headYaw=tick*.35;p.bodyTwist=tick*6;p.x=tick*3;p.footL=tick*4;p.footR=-tick*4;}
    if(id==='disco-dance'){raised(.8);p.armL+=sway*20*h;p.armR+=sway*20*h;p.wristL=beat*30*h;p.wristR=-beat*30*h;p.reachL=.55*h;p.reachR=.9*h;p.x=sway*5*h;p.roll=-sway*5*h;p.y=-Math.abs(beat)*3*h;p.footLiftL=Math.max(0,beat)*4*h;p.footLiftR=Math.max(0,-beat)*4*h;p.bodyTwist=sway*5*h;}
    if(id==='air-guitar'){p.armL=26*h;p.elbowL=80*h;p.reachL=.35*h;p.armR=(-10+Math.sin(t*16)*15)*h;p.elbowR=-30*h;p.reachR=.25*h;p.headTilt=Math.sin(t*5)*4*h;p.bodyTwist=sway*4*h;p.roll=sway*3*h;p.y=-Math.abs(beat)*2*h;}
    if(id==='juggle'){p.armL=(30+sway*12)*h;p.armR=(-30+sway*12)*h;p.elbowL=45*h;p.elbowR=-45*h;p.reachL=.25*h;p.reachR=.25*h;p.eyeX=Math.sin(t*4)*.65*h;p.eyeY=-.4*h;p.headYaw=p.eyeX*.4;p.headTilt=sway*3*h;}
    if(id==='balance'){p.armL=65*h;p.armR=-65*h;p.elbowL=15*h;p.elbowR=-15*h;p.reachL=.3*h;p.reachR=.3*h;p.footLiftR=7*h;p.footR=10*h;p.roll=sway*4*h;p.x=-4*h;p.headTilt=-sway*4*h;p.eyeY=.3*h;}
    if(id==='silly-bow'){p.headPitch=.8*h;p.headTilt=3*h;p.crouch=4*h;p.y=3*h;p.bodySquash=.12*h;p.armL=-18*h;p.armR=18*h;p.elbowL=25*h;p.elbowR=-25*h;p.eyeClose=.6*h;}
    if(id==='facepalm'||id==='peekaboo'){p.armR=-90*h;p.elbowR=-95*h;p.reachR=.25*h;p.wristR=40*h;p.headTilt=-5*h;p.eyeClose=.65*h;if(id==='peekaboo'){p.armL=90*h;p.elbowL=95*h;p.reachL=.25*h;p.wristL=-40*h;const peek=pulse((u-.5)/.26);p.eyeClose*=1-peek;p.armL*=1-peek*.45;p.armR*=1-peek*.45;p.headTilt=peek*5;}}
    if(id==='taekwondo-kick'){const k=pulse((u-.2)/.48),wind=windowed(u,.04,.17,.26,.36);p.kickR=k;p.legR=-115*k;p.footR=-25*k;p.kneeR=40*wind;p.footLiftR=6*wind;p.strideL=-3*k;p.x=-8*k;p.roll=-5*k;p.armL=65*h;p.armR=-40*h;p.elbowL=70*h;p.elbowR=-70*h;p.reachL=.25*h;p.reachR=.2*h;p.headTilt=4*k;p.eyeClose=.18*k;}
    if(id==='karate-block'){const b=pulse((u-.16)/.58);p.armL=80*b;p.elbowL=90*b;p.reachL=.35*b;p.armR=-40*b;p.elbowR=-65*b;p.reachR=.2*b;p.strideL=-7*h;p.strideR=7*h;p.crouch=3*b;p.headYaw=-.45*b;p.headPitch=.7*pulse((u-.73)/.25);p.bodyTwist=6*b;}
    if(id==='jumping-jacks'){const j=(.5-.5*Math.cos(t*5))*h;raised(j*.87);p.y=-12*j;p.strideL=-12*j;p.strideR=12*j;p.footL=-15*j;p.footR=15*j;p.kneeL=20*(1-j)*h;p.kneeR=p.kneeL;p.crouch=3*(1-j)*h;p.eyeClose=.18*j;}
    if(id==='button-mash'){const b=Math.sin(t*16)*h;p.armL=(8+b*9)*h;p.armR=(-8+b*9)*h;p.elbowL=20*h;p.elbowR=-20*h;p.headPitch=.22*h;p.eyeY=.4*h;p.footLiftL=Math.max(0,b)*2;p.footLiftR=Math.max(0,-b)*2;p.bodyTwist=b*2;}
    if(id==='bubble-blaster'){const b=Math.max(0,Math.sin(t*9))*h;p.armR=-(15+b*4)*h;p.elbowR=-(35+b*7)*h;p.reachR=.08*h;p.wristR=-10*h;p.headTilt=-3*h;p.eyeX=.6*h;p.bodyTwist=-b*2;p.x=-b*2;}
    return p;
  }
  // Solo props are timed poses only; the host supplies objects and real state cues.
  function sampleSoloScene(id,u,t,aim=null){
    const p=neutral(),h=windowed(u,.02,.16,.82,1),hold=windowed(u,.08,.23,.72,.94),tap=(at,width)=>pulse((u-at)/width),beat=Math.sin(t*5),slow=Math.sin(t*1.6);
    switch(id){
      case 'twins-spar':case 'twins-prank':{
        const left=id==='twins-spar',wind=windowed(u,.07,.2,.29,.38),release=tap(.28,.34),track=windowed(u,.45,.57,.76,.96),sign=left?-1:1,ax=aim?.x??sign,ay=aim?.y??-.15;
        const arm=(8*wind-64*release-24*hold+ay*8*release)*h,elbow=(-25-18*wind+15*release)*h,reach=(.08+.32*release)*h;
        if(left){p.armL=-arm;p.elbowL=-elbow;p.reachL=reach;p.wristL=35*release;p.armR=-7*h;}else{p.armR=arm;p.elbowR=elbow;p.reachR=reach;p.wristR=-35*release;p.armL=7*h;}
        p.bodyTwist=sign*(-3*wind+5*release);p.x=sign*3*release;p.roll=sign*1.8*release;p.kneeL=6*wind;p.kneeR=3*release;p.crouch=1.2*wind;p.eyeX=.86*ax*track;p.eyeY=.75*ay*track;p.headYaw=.5*ax*track;p.headPitch=.3*ay*track;break;}
      case 'twins-chase':{
        const bounce=Math.sin(t*5)*hold;p.armR=-18*h;p.elbowR=-22*h;p.reachR=.05*h;p.wristR=8*hold;p.armL=(15+10*bounce)*h;p.elbowL=25*hold;p.x=Math.sin(t*3)*4*hold;p.y=-Math.abs(bounce)*2;p.roll=2*bounce;p.bodyTwist=3*bounce;p.kneeL=6*Math.max(0,bounce);p.kneeR=6*Math.max(0,-bounce);p.footL=5*bounce;p.footR=-5*bounce;p.footLiftL=3*Math.max(0,bounce);p.footLiftR=3*Math.max(0,-bounce);p.headTilt=-3*bounce;p.eyeClose=.22*hold;break;}
      case 'sphere-sleepy':{
        const droop=(.5+.5*Math.sin(t*1.35))*hold,blink=(.5+.5*Math.sin(t*2.1))**3*hold;p.eyeClose=.32*hold+.55*blink;p.headPitch=.25*hold+.27*droop;p.headTilt=-3*hold;p.eyeY=.44*hold;p.crouch=.65*droop;p.bodySquash=.018*Math.sin(t*1.2)*hold;p.armR=2*hold;break;}
      case 'sphere-sleep':{
        const breath=Math.sin(t*1.05)*hold;p.eyeClose=.94*hold;p.headPitch=.6*hold;p.headTilt=-4*hold;p.eyeY=.5*hold;p.crouch=.9*hold;p.bodySquash=.025*breath;p.y=.5*breath;p.armL=-2*hold;p.armR=2*hold;break;}
      case 'sphere-dive':{
        const anticipate=windowed(u,.02,.1,.15,.23),returning=windowed(u,.59,.69,.84,.95),settle=tap(.88,.12);p.dive=windowed(u,.15,.38,.6,.84);p.vanish=windowed(u,.33,.4,.58,.64);p.crouch=2.8*anticipate+1.3*settle;p.headPitch=.46*anticipate-.3*returning;p.eyeY=.65*anticipate-.5*returning;p.eyeClose=.25*anticipate;p.y=-8*tap(.7,.25);p.armL=20*anticipate+(22+8*Math.sin(t*14))*returning;p.armR=-p.armL;p.elbowL=25*returning;p.elbowR=-25*returning;p.reachL=.12*returning;p.reachR=.12*returning;p.flight=returning;p.footLiftL=4*returning;p.footLiftR=4*returning;p.bodySquash=.07*anticipate+.035*settle;p.pulse=.4*returning;break;}
      case 'ship-signal-left':case 'ship-signal-right':{
        const left=id==='ship-signal-left',sign=left?-1:1,press=tap(.24,.22)+.7*tap(.6,.19);if(left){p.armL=-(3+7*press)*h;p.elbowL=-8*press;p.wristL=10*press;p.armR=1*h;}else{p.armR=(3+7*press)*h;p.elbowR=8*press;p.wristR=-10*press;p.armL=-1*h;}p.eyeX=sign*.75*hold;p.headYaw=sign*.42*hold;p.headTilt=sign*2*hold;p.eyeY=.32*hold;p.headPitch=.18*hold;p.bodyTwist=sign*1.5*press;p.kneeL=left?3*press:0;p.kneeR=left?0:3*press;p.pulse=.45*press;break;}
      case 'ship-signal-both':{
        const left=tap(.2,.24),right=tap(.5,.24),look=(-1+2*ramp(u,.39,.6))*hold;p.armL=-(3+8*left)*h;p.armR=(3+8*right)*h;p.elbowL=-9*left;p.elbowR=9*right;p.wristL=12*left;p.wristR=-12*right;p.eyeX=.68*look;p.headYaw=.4*look;p.eyeY=.4*hold;p.headPitch=.2*hold;p.bodyTwist=2*(right-left);p.kneeL=3*left;p.kneeR=3*right;p.pulse=.4*(left+right);break;}
      case 'attention-flag':{
        const wave=Math.sin(t*7)*hold,signal=(.5+.5*Math.sin(t*8))*hold;p.armL=(100+5*wave)*h;p.elbowL=(85+3*wave)*h;p.reachL=.45*h;p.wristL=25*wave;p.armR=5*h;p.elbowR=8*hold;p.wristR=12*Math.sin(t*4)*hold;p.eyeX=-.12*hold;p.eyeY=-.15*hold;p.headTilt=2.2*wave;p.brow=-.8*hold;p.x=1.5*Math.sin(t*2)*hold;p.pulse=.7*signal;p.kneeR=3*signal;break;}
      case 'ship-tablet':{
        const scroll=windowed(u,.3,.39,.62,.72);p.armL=(-69-8*scroll)*h;p.elbowL=-18*h;p.reachL=.20*h;p.armR=14*h;p.elbowR=24*h;p.wristR=(-12+18*Math.sin(t*3))*scroll;p.eyeY=.58*h;p.eyeX=Math.sin(t*1.7)*.23*hold;p.headPitch=.32*h;p.headYaw=p.eyeX*.4;p.kneeL=3*hold;break;}
      case 'ship-lever':{
        const pull=windowed(u,.25,.42,.59,.76);p.armR=(12+26*pull)*h;p.elbowR=(8+24*pull)*h;p.wristR=-18*pull;p.armL=-7*h;p.x=-3*pull;p.bodyTwist=-4*pull;p.crouch=1.5*pull;p.kneeR=8*pull;p.eyeY=.45*h;p.headPitch=.22*h;break;}
      case 'ship-radar':{
        const sweep=Math.sin((u-.15)*Math.PI*3)*hold;p.armR=7*h;p.elbowR=12*h;p.wristR=20*sweep;p.eyeX=.8*sweep;p.headYaw=.58*sweep;p.headTilt=-2*hold;p.eyeY=.12*h;p.pulse=.35*tap(.57,.17);p.bodyTwist=2*sweep;break;}
      case 'ship-aura-check':{
        const look=windowed(u,.1,.3,.68,.94);p.headPitch=.78*look;p.eyeY=.95*look;p.headTilt=-3*look;p.armR=-16*h;p.elbowR=-34*h;p.reachR=.12*h;p.wristR=18*look;p.armL=7*h;p.crouch=2.3*look;p.y=1.7*look;p.bodySquash=.055*look;p.kneeL=6*look;p.kneeR=4*look;p.pulse=.3*tap(.53,.22);break;}
      case 'ship-receive':{
        const caught=tap(.48,.28);p.armR=(-32+17*caught)*h;p.elbowR=-32*h;p.reachR=.16*h;p.wristR=22*caught;p.armL=-7*h;p.eyeX=.65*hold;p.eyeY=-.15*hold;p.headYaw=.34*hold;p.headTilt=-3*caught;p.y=-1.6*caught;p.eyeClose=.22*caught;p.pulse=.6*caught;break;}
      case 'ship-route':{
        const trace=Math.sin(t*2)*hold;p.armR=14*h;p.elbowR=(18+10*trace)*h;p.wristR=28*trace;p.armL=(-68-6*trace)*h;p.elbowL=-18*h;p.reachL=.21*h;p.eyeX=.5*trace;p.eyeY=.48*h;p.headYaw=.3*trace;p.headPitch=.24*h;p.bodyTwist=2*trace;p.strideL=-1.5*hold;break;}
      case 'ship-shield':{
        const brace=windowed(u,.2,.34,.66,.84);p.armL=43*brace;p.armR=-43*brace;p.elbowL=37*brace;p.elbowR=-37*brace;p.reachL=.2*brace;p.reachR=.2*brace;p.strideL=-5*brace;p.strideR=5*brace;p.kneeL=12*brace;p.kneeR=12*brace;p.crouch=2*brace;p.headPitch=-.16*hold;p.brow=-1.2*hold;p.pulse=.45*brace;break;}
      case 'ship-dodge':{
        const duck=tap(.22,.5);p.x=-9*duck;p.y=5*duck;p.roll=-6*duck;p.crouch=4*duck;p.bodySquash=.12*duck;p.kneeL=20*duck;p.kneeR=12*duck;p.armL=22*duck;p.armR=-18*duck;p.elbowL=25*duck;p.elbowR=-30*duck;p.eyeX=.8*duck;p.headYaw=.35*duck;p.headTilt=4*duck;break;}
      case 'ship-repair':{
        const turn=Math.sin(t*9)*hold,finish=tap(.68,.2);p.armR=22*h;p.elbowR=38*h;p.wristR=38*turn;p.armL=-10*h;p.elbowL=-20*h;p.headPitch=.43*h;p.eyeY=.65*h;p.headTilt=-2*h;p.bodyTwist=turn;p.crouch=.8*hold;p.eyeClose=.18*finish;p.pulse=.35*finish;break;}
      case 'ship-joystick':{
        const steer=Math.sin((u-.15)*Math.PI*2)*hold;p.armR=(10+18*steer)*h;p.elbowR=(6+14*steer)*h;p.wristR=-20*steer;p.armL=-4*h;p.x=3.2*steer;p.roll=2.2*steer;p.bodyTwist=3*steer;p.headYaw=.3*steer;p.eyeX=.55*steer;p.eyeY=.16*hold;p.kneeL=4*Math.max(0,steer);p.kneeR=4*Math.max(0,-steer);break;}
      case 'ship-launch':{
        const press=tap(.18,.22),rise=tap(.43,.45);p.armR=(3+9*press)*h;p.elbowR=10*press;p.wristR=-10*press;p.headPitch=.3*press-.25*rise;p.eyeY=.5*press-.6*rise;p.crouch=2*press;p.kneeL=12*press;p.kneeR=12*press;p.y=-4.5*rise;p.bodySquash=.06*press-.025*rise;p.armL=8*rise;p.pulse=.65*rise;break;}
      case 'ship-docking':{
        const contact=tap(.6,.21);p.armL=-6*h;p.armR=9*h;p.elbowL=-12*hold;p.elbowR=17*hold;p.wristR=8*Math.sin(t*2)*hold;p.headPitch=.34*hold;p.eyeY=.58*hold;p.eyeX=.12*Math.sin(t*2)*hold;p.y=1.2*contact;p.crouch=1.6*contact;p.bodySquash=.045*contact;p.kneeR=7*contact;p.headTilt=-2*tap(.78,.2);break;}
      case 'prop-blaster':{
        const shot=Math.max(0,Math.sin(t*6.4))**6*hold;p.armR=(-30+8*shot)*h;p.elbowR=(-31+10*shot)*h;p.reachR=.32*h;p.wristR=(-10+16*shot)*h;p.armL=12*h;p.x=-3.6*shot;p.roll=-2*shot;p.bodyTwist=-3*shot;p.kneeL=9*shot;p.eyeX=.72*hold;p.headYaw=.4*hold;p.eyeClose=.22*shot;p.pulse=.55*shot;break;}
      case 'prop-comb':{
        const brush=Math.sin(t*7)*hold;p.armR=(-110+3*brush)*h;p.elbowR=(-106+2*brush)*h;p.reachR=.87*h;p.wristR=28*brush;p.armL=-5*h;p.headTilt=-4*hold;p.headPitch=-.12*hold;p.eyeY=-.45*hold;p.eyeClose=.14*hold;p.bodyTwist=-1.5*hold;break;}
      case 'prop-camera':{
        const shutter=tap(.54,.15);p.armR=12*h;p.elbowR=20*h;p.armL=-14*h;p.elbowL=-25*h;p.wristR=8*shutter;p.headYaw=.18*hold;p.eyeY=.35*h-.3*shutter;p.headPitch=.18*h;p.eyeClose=.52*shutter;p.y=-.7*shutter;p.pulse=.5*shutter;p.kneeL=2*hold;break;}
      case 'prop-listen':{
        const nod=tap(.62,.22);p.armR=-73*h;p.elbowR=-43*h;p.reachR=.14*h;p.wristR=-12*hold;p.headTilt=6*hold;p.headYaw=.24*hold;p.eyeX=.42*hold;p.eyeY=-.16*hold;p.headPitch=.2*nod;p.eyeClose=.12*nod;p.armL=-3*h;break;}
      case 'prop-water':{
        const pour=windowed(u,.3,.43,.63,.8);p.armR=(-14-10*pour)*h;p.elbowR=(-28-8*pour)*h;p.reachR=.22*h;p.wristR=50*pour;p.headPitch=.48*hold;p.eyeY=.76*hold;p.headYaw=.2*hold;p.x=1.5*pour;p.roll=2*pour;p.kneeR=5*pour;p.armL=5*h;break;}
      case 'prop-fishing':{
        const cast=tap(.15,.28),tug=tap(.6,.22);p.armR=(-22-22*cast+18*tug)*h;p.elbowR=(-20-35*cast+20*tug)*h;p.reachR=(.18+.22*cast)*h;p.wristR=(-30*cast+25*tug)*h;p.armL=8*h;p.headPitch=-.18*cast+.18*tug;p.eyeX=.72*hold;p.eyeY=-.35*cast+.4*tug;p.headYaw=.38*hold;p.bodyTwist=3*cast-4*tug;p.x=2*cast-3*tug;p.kneeL=8*tug;break;}
      case 'prop-umbrella':{
        const open=tap(.26,.28);p.armR=-100*h;p.elbowR=-85*h;p.reachR=.45*h;p.wristR=-10*hold+14*open;p.armL=9*h;p.headPitch=-.22*hold;p.eyeY=-.6*hold;p.headTilt=2*hold;p.eyeClose=.18*open;p.y=-1.1*open;p.bodyTwist=1.5*hold;break;}
      case 'prop-magnifier':{
        const inspect=Math.sin(t*2.4)*hold;p.armR=-25*h;p.elbowR=-42*h;p.reachR=.1*h;p.wristR=18*inspect;p.headYaw=.4*hold;p.headPitch=.35*hold;p.eyeX=.58*hold;p.eyeY=.5*hold;p.headTilt=5*inspect;p.x=2*hold;p.crouch=.7*hold;break;}
      case 'prop-coffee':{
        const sip=windowed(u,.29,.42,.6,.77);p.armR=(10-27*sip)*h;p.elbowR=(12-36*sip)*h;p.wristR=-25*sip;p.armL=-6*h;p.headPitch=-.16*sip+.18*hold;p.eyeClose=.48*sip;p.headTilt=-2*hold;p.bodySquash=.025*slow*hold;p.kneeL=3*hold;break;}
      case 'prop-paperplane':{
        const wind=windowed(u,.08,.22,.31,.4),release=tap(.36,.32),track=windowed(u,.43,.57,.75,.95);p.armR=(-8-33*wind-30*release)*h;p.elbowR=(-15-30*wind+25*release)*h;p.reachR=(.08+.45*release)*h;p.wristR=-35*release;p.armL=8*hold;p.bodyTwist=-3*wind+5*release;p.x=3*release;p.kneeL=7*wind;p.eyeX=.9*track;p.eyeY=-.5*track;p.headYaw=.56*track;p.headPitch=-.2*track;break;}
      case 'prop-magic':{
        const flourish=Math.sin(t*4)*hold,spark=tap(.48,.24);p.armR=(-40+15*flourish)*h;p.elbowR=-37*h;p.reachR=.16*h;p.wristR=42*flourish;p.armL=18*hold;p.elbowL=20*hold;p.eyeX=.45*flourish;p.eyeY=-.35*hold;p.headTilt=-3*flourish;p.y=-1.5*spark;p.pulse=.7*spark;break;}
      case 'prop-clean':{
        const wipe=Math.sin(t*5)*hold;p.armR=(8+16*wipe)*h;p.elbowR=(12+12*wipe)*h;p.wristR=-22*wipe;p.armL=-8*h;p.headPitch=.4*hold;p.eyeY=.64*hold;p.eyeX=.2*wipe;p.bodyTwist=3*wipe;p.x=1.7*wipe;p.kneeR=5*Math.max(0,wipe);p.kneeL=5*Math.max(0,-wipe);break;}
      case 'ship-dish':{
        const scan=Math.sin(t*2.1)*hold,caught=tap(.66,.23);p.armR=(-72+5*scan)*h;p.elbowR=-54*h;p.reachR=.3*h;p.wristR=26*scan;p.headYaw=.55*scan;p.eyeX=.78*scan;p.eyeY=-.6*hold;p.headPitch=-.2*hold;p.headTilt=-3*caught;p.eyeClose=.26*caught;p.y=-1.6*caught;p.pulse=.65*caught;break;}
      case 'ship-buttons-calm':{
        const press=tap(.28,.2)+tap(.59,.2);p.armR=(3+6*press)*h;p.elbowR=7*press;p.wristR=-9*press;p.armL=-2*h;p.eyeY=.5*hold;p.headPitch=.25*hold;p.headTilt=-1*hold;p.kneeL=2*press;p.bodySquash=.015*press;break;}
      case 'ship-buttons-rush':{
        const alt=Math.sin(t*16)*hold,l=Math.max(0,alt),r=Math.max(0,-alt);p.armL=(-2-9*l)*h;p.armR=(2+9*r)*h;p.elbowL=-11*l;p.elbowR=11*r;p.wristL=12*l;p.wristR=-12*r;p.headPitch=.38*hold;p.eyeY=.72*hold;p.eyeX=.25*alt;p.brow=-2*hold;p.bodyTwist=3*alt;p.x=1.6*alt;p.roll=1.5*alt;p.kneeL=5*l;p.kneeR=5*r;break;}
      case 'ship-buttons-lazy':{
        const press=tap(.43,.38);p.armR=(1+10*press)*h;p.elbowR=6*press;p.wristR=-5*press;p.eyeClose=.52*hold;p.headPitch=.42*hold;p.headTilt=5*hold;p.eyeY=.34*hold;p.crouch=.9*hold;p.bodySquash=.035*hold;p.armL=-1*h;break;}
      case 'ship-limit':{
        const glance=windowed(u,.23,.4,.58,.75),breath=Math.sin(t*1.25)*hold;p.armL=-9*h;p.elbowL=-24*h;p.wristL=14*glance;p.eyeX=-.42*glance;p.eyeY=.45*glance;p.headYaw=-.2*glance;p.headPitch=.28*glance;p.headTilt=-3*hold;p.eyeClose=.27*hold;p.bodySquash=.025*breath;p.y=.45*breath;p.armR=2*h;break;}
      case 'ship-reconnect':{
        const plug=windowed(u,.25,.4,.53,.66),relief=tap(.65,.28);p.armR=(12+14*plug)*h;p.elbowR=(16+18*plug)*h;p.wristR=22*Math.sin(t*7)*plug;p.armL=-8*h;p.elbowL=-18*plug;p.headPitch=.44*hold-.2*relief;p.eyeY=.65*hold-.4*relief;p.bodyTwist=-3*plug;p.crouch=1.2*plug;p.kneeR=8*plug;p.eyeClose=.3*relief;p.headTilt=-2*relief;p.pulse=.5*relief;break;}
    }
    return p;
  }
  function sampleScene(id,u,t,aim=null) {
    const group=sceneMap.get(id)?.group;
    if(group==='ship'||group==='props')return sampleSoloScene(id,u,t,aim);
    if(group==='body'||group==='duo')return sampleBodyScene(id,u,t);
    const p=neutral(),e=pulse(u),hold=windowed(u,0,.22,.76,1),peek=windowed(u,.04,.23,.63,.96),dir=id.endsWith('left')?-1:1;
    if(['takeoff','hover','glide-left','glide-right','land','land-from-above'].includes(id)) {
      const h=id==='land-from-above'?38:id==='hover'?24:32;
      const lift=ramp(u,.23,.43)*(1-ramp(u,.76,.87));
      p.y=-h*lift;p.crouch=2.6*windowed(u,0,.12,.19,.25)+2*pulse((u-.87)/.13);
      p.flight=windowed(u,.15,.28,.84,.95);
      const ph=(t*3.35)%1,stroke=ph<.42?55-67*ease(ph/.42):-12+67*ease((ph-.42)/.58);
      const powered=windowed(u,.16,.27,.59,.7),glide=windowed(u,.58,.67,.78,.87);
      p.wingL=stroke*powered+33*glide;p.wingR=-p.wingL;
      p.y-=Math.sin(t*3.35*Math.PI*2-.4)*.8*powered;
      p.footL=5*windowed(u,.25,.43,.7,.82)-3*windowed(u,.76,.84,.89,.95);p.footR=-p.footL;
      if(id.startsWith('glide')){p.x=dir*24*e;const facing=1-2*ramp(u,.44,.61);p.roll=dir*5*facing*windowed(u,.3,.48,.74,.9);p.eyeX=dir*.65*facing*windowed(u,.02,.15,.83,.98);p.headYaw=dir*.4*facing*peek;}
      else if(id==='hover'){p.x=Math.sin(t*1.35)*3*lift;p.roll=Math.sin(t*1.1)*1.6*lift;}
      else if(id==='land'||id==='land-from-above'){p.headPitch=.32*windowed(u,.62,.76,.88,.98);p.eyeY=.5*windowed(u,.5,.7,.85,.98);}
      if(id==='land'||id==='land-from-above'){
        const high=id==='land-from-above'?38:26,raised=windowed(u,.02,.25,.38,.87);
        p.y=-high*raised;p.x=id==='land'?-15*windowed(u,.08,.28,.43,.84):0;
        p.flight=windowed(u,.02,.18,.85,.94);p.crouch=1.8*pulse((u-.87)/.13);
        const beats=windowed(u,.02,.13,.24,.34),brake=windowed(u,.52,.69,.86,.94);
        p.wingL=stroke*beats+42*brake;p.wingR=-p.wingL;
        p.footL=3*windowed(u,.18,.3,.56,.68)-3*windowed(u,.65,.8,.88,.96);p.footR=-p.footL;
      }
      p.pulse=p.flight*.5;
    } else if(id==='hop') {
      p.crouch=2.7*windowed(u,0,.16,.23,.31)+2*pulse((u-.71)/.29);
      p.y=-12*pulse((u-.25)/.5);p.wingL=21*windowed(u,.18,.3,.57,.75);p.wingR=-p.wingL;p.flight=.6*windowed(u,.25,.36,.57,.75);
      p.footL=4*windowed(u,.32,.42,.56,.69);p.footR=-p.footL;p.eyeY=-.3*windowed(u,.05,.2,.5,.8);
    } else if(id.startsWith('step-')) {
      const step=windowed(u,.12,.23,.86,.98),feet=Math.sin((u-.12)/.86*Math.PI*8)*step;
      p.x=dir*15*pulse((u-.12)/.86);p.y=-Math.abs(feet)*1.8;p.roll=feet*1.5;p.footL=feet*5;p.footR=-p.footL;
      p.eyeX=dir*.5*(1-2*ramp(u,.49,.61))*windowed(u,.02,.16,.84,.99);p.headYaw=p.eyeX*.6;
    } else if(['button-tap','desk-type','hand-wave','hand-shrug','point-left','point-right','return-attention','paper-toss','catch'].includes(id)) {
      const h=windowed(u,.02,.18,.74,.98),beat=Math.sin(t*8)*h;
      if(id==='button-tap'){p.wingR=-23*h-8*beat;p.headPitch=.25*h;p.eyeY=.5*h;}
      if(id==='desk-type'){p.wingL=18*h+beat*8;p.wingR=-18*h+beat*8;p.headPitch=.2*h;p.eyeY=.4*h;p.footL=Math.sin(t*3)*h;}
      if(id==='hand-wave'||id==='return-attention'){p.wingR=(-42+Math.sin(t*8)*12)*h;p.headTilt=-3*h;p.eyeY=-.2*h;p.eyeClose=id==='return-attention'?.45*pulse((u-.55)/.16):0;}
      if(id==='hand-shrug'){p.wingL=37*h;p.wingR=-37*h;p.crouch=.8*h;p.brow=-1.8*h;p.headTilt=4*h;}
      if(id==='point-left'||id==='point-right'){const left=id==='point-left';p.wingL=left?51*h:0;p.wingR=left?0:-51*h;p.headYaw=(left?-.45:.45)*h;p.eyeX=(left?-.65:.65)*h;}
      if(id==='paper-toss'){p.wingR=(-15-35*Math.sin(u*Math.PI*2))*h;p.headYaw=-.4*h;p.eyeX=-.6*h;p.footL=-2*h;}
      if(id==='catch'){p.wingL=32*h;p.wingR=-32*h;p.crouch=2*pulse((u-.4)/.35);p.headPitch=.3*h;p.eyeY=.4*h;if(aim){p.eyeX=.7*aim.x*h;p.eyeY=.7*aim.y*h;p.headYaw=.4*aim.x*h;p.headPitch=.3*aim.y*h;}}
    } else if(['answer-arrived','coin-trick','gift','dance','surprise','coffee-break','high-five'].includes(id)) {
      const h=windowed(u,.03,.2,.76,.99),beat=Math.sin(t*5)*h;
      if(id==='answer-arrived'){p.wingL=26*h;p.wingR=-14*h;p.headYaw=.3*h;p.eyeX=.5*h;p.headTilt=-2*h;}
      if(id==='coin-trick'){p.wingR=(-30+Math.sin(t*4)*15)*h;p.eyeX=Math.sin(u*Math.PI*2)*.55*h;p.eyeY=-.35*h;p.headTilt=Math.sin(t*2)*3*h;}
      if(id==='gift'){p.wingL=32*h;p.wingR=-32*h;p.eyeY=.3*h;p.headPitch=.18*h;p.crouch=.6*h;}
      if(id==='dance'){p.x=Math.sin(t*3)*4*h;p.y=-(Math.sin(t*5)**2)*3*h;p.roll=beat*3;p.wingL=(25+Math.sin(t*4)*16)*h;p.wingR=(-25+Math.cos(t*4)*16)*h;p.footL=beat*5;p.footR=-beat*5;p.footLiftL=Math.max(0,beat)*3;p.footLiftR=Math.max(0,-beat)*3;p.headTilt=-beat*2;}
      if(id==='surprise'){p.brow=-2.8*h;p.y=-2*e;p.headPitch=-.25*h;p.wingL=22*h;p.wingR=-22*h;p.eyeClose=.55*pulse((u-.6)/.18);}
      if(id==='coffee-break'){p.wingR=-46*h;p.headPitch=.18*h;p.eyeClose=.3*h;p.wingL=9*h;}
      if(id==='high-five'){p.wingR=-56*h;p.y=-2*e;p.headTilt=-3*h;p.eyeX=.35*h;}
    } else if(id.startsWith('turn-')) {p.eyeX=dir*.8*windowed(u,0,.13,.72,.91);p.headYaw=dir*.65*windowed(u,.1,.32,.71,1);p.headTilt=dir*3*peek;}
    else if(id==='working-read'){const look=-.43+.86*ramp(u,.41,.59);p.eyeX=look*hold;p.eyeY=.4*hold;p.headPitch=.24*hold;p.headYaw=look*.5*hold;p.headTilt=-2*e;p.armL=-66*hold;p.elbowL=-16*hold;p.reachL=.17*hold;}
    else if(id==='working-write'){p.eyeX=Math.sin(t*2.2)*.13*hold;p.eyeY=.55*hold;p.headPitch=.3*hold;p.headTilt=Math.sin(t*2.2)*1.2*e;p.wingR=-9*hold;p.armL=(-67-6*Math.sin(t*3))*hold;p.elbowL=-16*hold;p.reachL=.17*hold;p.footL=Math.sin(t*2.2)*.7*e;}
    else if(id==='working-think'){p.eyeX=-.55*windowed(u,0,.22,.5,.75);p.eyeY=-.6*peek;p.headYaw=-.28*peek;p.headTilt=-5*peek;p.headPitch=-.25*peek;p.pulse=.28*e;}
    else if(id==='working-build'){const beat=pulse((u*3)%1)*e;p.eyeY=.3*hold;p.headPitch=.16*hold+beat*.12;p.wingL=12*beat;p.wingR=-7*hold;p.crouch=.7*beat;p.pulse=.45*beat;}
    else if(id==='working-review'){p.eyeX=(-.55+1.1*ramp(u,.24,.39)-.55*ramp(u,.57,.73))*hold;p.eyeY=.25*hold;p.headYaw=p.eyeX*.55;p.headTilt=2*e;p.headPitch=.12*hold+.18*pulse((u-.68)/.24);}
    else if(id==='listening'){p.headTilt=3.5*peek;p.headPitch=.16*pulse((u-.65)/.29);p.eyeClose=.18*pulse((u-.79)/.14);p.wingR=-3*hold;}
    else if(id==='speaking'){p.headTilt=Math.sin(t*1.7)*1.5*e;p.headPitch=Math.sin(t*2.1)*.12*e;p.wingR=-7*windowed(u,.2,.35,.55,.75);}
    else if(id.startsWith('explaining-')){p.eyeX=dir*.6*windowed(u,.02,.15,.45,.68);p.headYaw=dir*.38*windowed(u,.1,.27,.53,.77);p.headTilt=dir*2.2*e;if(dir<0)p.wingL=27*windowed(u,.18,.37,.62,.86);else p.wingR=-27*windowed(u,.18,.37,.62,.86);p.pulse=.3*e;}
    else if(id==='agree'){p.headPitch=Math.sin(u*Math.PI*4)*.3*e;p.eyeClose=.22*e;p.headTilt=-1.4*e;}
    else if(id==='disagree'){p.headYaw=Math.sin(u*Math.PI*4)*.32*e;p.headTilt=2*e;p.wingL=8*hold;p.wingR=-8*hold;}
    else if(id==='gentle-mentor'){p.headPitch=.23*pulse((u-.18)/.6);p.headTilt=-2*e;p.eyeClose=.12*e;p.wingL=13*windowed(u,.32,.5,.72,.93);p.wingR=-8*hold;p.y=-1.2*e;}
    else if(id==='curious'){p.eyeX=Math.sin(t*1.6)*.65*peek;p.eyeY=-.3*e;p.headTilt=6*peek;p.headYaw=p.eyeX*.45;p.y=-1.2*e;}
    else if(id==='bored'){p.eyeClose=.35*hold;p.eyeY=.38*hold;p.headTilt=4*hold;p.headPitch=.28*hold;p.wingL=-3*hold;p.wingR=3*hold;p.crouch=.8*e;}
    else if(id==='playful'){p.headTilt=Math.sin(t*3.3)*5*e;p.eyeX=Math.sin(t*2.4)*.65*hold;p.x=Math.sin(t*2.4)*3*e;p.wingL=10*pulse((u-.16)/.3);p.wingR=-10*pulse((u-.5)/.3);}
    else if(id==='preen'){const peck=Math.sin(t*6)**2*windowed(u,.28,.4,.62,.78);p.headTilt=-9*peek;p.headYaw=-.5*peek;p.headPitch=.65*peek+peck*.08;p.eyeY=.65*peek;p.eyeX=-.48*peek;p.wingL=16*peek;p.brow=1*e;}
    else if(id==='stretch'){p.crouch=1.5*windowed(u,0,.12,.16,.25);p.y=-3*windowed(u,.18,.37,.62,.88);p.wingL=35*windowed(u,.13,.36,.62,.9);p.wingR=-p.wingL;p.eyeClose=.4*e;p.headPitch=-.2*e;}
    else if(id==='nap'){p.eyeClose=.93*windowed(u,.02,.19,.77,.96);p.headPitch=.45*windowed(u,.12,.3,.82,1);p.headTilt=-4*e;p.crouch=1.2*hold;}
    else if(id==='wake'){p.eyeClose=.8*(1-ramp(u,0,.3))*(1-ramp(u,.7,1));p.headTilt=-3*(1-ramp(u,0,.6));p.headPitch=.3*(1-ramp(u,0,.65));p.wingL=16*windowed(u,.2,.42,.56,.82);p.wingR=-p.wingL;p.y=-2*e;}
    else if(id==='invite'){p.eyeY=-.18*peek;p.headPitch=.25*pulse((u-.22)/.57);p.wingR=-25*windowed(u,.2,.4,.64,.86);p.headTilt=-2*e;p.pulse=.45*e;}
    else if(id==='celebrate'){p.y=-3*e;p.eyeClose=.4*e;p.wingL=(14+Math.sin(t*4)*6)*hold;p.wingR=-p.wingL;p.headTilt=Math.sin(t*2.5)*2.5*e;p.pulse=.65*e;}
    else if(id==='oops'){p.headTilt=-7*peek;p.eyeY=.3*hold;p.eyeX=.25*hold;p.eyeClose=.22*e;p.wingL=12*windowed(u,.35,.5,.65,.85);}
    if(id.startsWith('step-')){p.footLiftL=Math.max(0,p.footL)*.6;p.footLiftR=Math.max(0,p.footR)*.6;}
    else{p.footLiftL=Math.max(0,p.footL)*.6;p.footLiftR=Math.max(0,-p.footR)*.6;}
    return p;
  }
  const observedSceneMap=Object.freeze({"planning":"ship-route","analysis":"ship-radar","coding":"ship-buttons-calm","architecture":"ship-route","testing":"ship-tablet","debugging":"ship-repair","review":"ship-tablet","documentation":"ship-tablet"});
  const cueScenes=Object.freeze({"incoming":"ship-receive","work":"ship-tablet","scan":"ship-radar","aura":"ship-aura-check","repair":"ship-repair","route":"ship-route","send":"prop-paperplane","receive":"ship-receive","connectionlost":"ship-reconnect","reconnected":"ship-receive","limit":"ship-limit","retry":"ship-reconnect","error":"ship-repair","ownerquestion":"attention-flag","reviewchanges":"ship-tablet","complete":"celebrate","owner-question":"attention-flag","guard":"ship-shield","stuck":"ship-repair","powerdown":"ship-aura-check","provider-limit":"ship-limit","iteration-cap":"ship-limit","phase-planning":"ship-route","phase-analysis":"ship-radar","phase-coding":"ship-buttons-calm","phase-testing":"ship-tablet","phase-review":"ship-tablet","phase-documentation":"ship-tablet","phase-debugging":"ship-repair","snowball-left":"twins-spar","snowball-right":"twins-prank","snowball-up":"twins-prank","snowball-down":"twins-prank","snowball-catch":"catch","sleepy":"sphere-sleepy","sleep":"sphere-sleep","sphere-dive":"sphere-dive","signal-left":"ship-signal-left","signal-right":"ship-signal-right","signal-both":"ship-signal-both","attention":"attention-flag"});
  const cueAim=Object.freeze({"snowball-left":{"x":-1,"y":-0.15},"snowball-right":{"x":1,"y":-0.15},"snowball-up":{"x":0,"y":-1},"snowball-down":{"x":0,"y":1},"snowball-catch":{"x":0,"y":-0.6}});
  const cleanAim=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Number.isFinite(value.x)&&Number.isFinite(value.y)?{x:clamp(value.x,-1,1),y:clamp(value.y,-1,1)}:null;
  class MotionDirector {
    constructor(options={}){this.theme=options.theme||'natural';this.character='balanced';this.aim=null;this.ambient=false;this.demo=false;this.activity=null;this.observedPresentation=null;this.listening=false;this.listenAmount=0;this.listenAge=0;this.pointerQuiet=20;this.clock=0;this.elapsed=0;this.sequence=0;this.active=false;this.id=null;this.pose=neutral();this.from=neutral();this.age=0;this.stopping=false;this.wait=0;this.talk=0;this.configure(options);}
    configure(options={}){if(validThemes.has(options.theme))this.theme=options.theme;if(['calm','balanced','playful'].includes(options.character))this.character=options.character;if(typeof options.ambient==='boolean')this.ambient=options.ambient;if(typeof options.managed==='boolean')this.managed=options.managed;if(typeof options.demo==='boolean')this.demo=options.demo;if('activity' in options){const next=typeof options.activity==='string'&&Object.prototype.hasOwnProperty.call(observedSceneMap,options.activity)?options.activity:null;if(next!==this.activity){this.activity=next;this.observedPresentation=null;}}if(typeof options.listening==='boolean'){if(options.listening&&!this.listening)this.listenAge=0;this.listening=options.listening;}return this.read();}
    play(id,options={}){const scene=sceneMap.get(id);if(!scene)return false;this.id=id;this.scene=scene;this.elapsed=0;this.age=0;this.from={...this.pose};this.active=true;this.stopping=false;this.liveImpulse=options.liveImpulse===true;this.loop=options.loop===true&&scene.loopable;this.aim=cleanAim(options.aim);this.speed=clamp(options.speed??1,.5,1.5);this.intensity=clamp(options.intensity??1,.2,1);this.sequence++;return true;}
    playCue(cue,options={}){if(typeof cue!=='string'||!Object.prototype.hasOwnProperty.call(cueScenes,cue))return false;return this.play(cueScenes[cue],{...options,aim:Object.prototype.hasOwnProperty.call(options,'aim')?options.aim:cueAim[cue]});}
    stop(){if(this.stopping||!this.active)return;this.from={...this.pose};this.stopping=true;this.stopAge=0;this.active=true;}
    step(dt,input={},moving=true){
      if(validThemes.has(input.theme))this.theme=input.theme;
      if(input.reduced===true){this.observedPresentation=null;this.aim=null;this.pose=neutral();this.active=false;this.stopping=false;this.id=null;this.scene=null;this.elapsed=0;this.wait=0;this.talk=0;return {...this.pose};}
      if(!moving)return {...this.pose};
      dt=Number.isFinite(dt)&&dt>0?Math.min(dt,.05):0;if(!dt)return {...this.pose};
      this.observedPresentation=null;this.clock+=dt;this.wait+=dt;this.talk=smooth(this.talk,clamp(input.talk,0,1),24,dt);
      const listening=input.listening===true||this.listening;this.listenAmount=smooth(this.listenAmount,listening?1:0,6,dt);if(listening)this.listenAge+=dt;
      const urgent=input.waiting===true||['alert','attention'].includes(input.mood),social=this.talk>.06||listening;
      if(!this.demo&&!this.managed&&input.attention>.6){if(this.pointerQuiet>18&&!this.active&&!urgent&&!social)this.play('return-attention',{intensity:.65});this.pointerQuiet=0;}else this.pointerQuiet+=dt;
      if(!this.demo&&this.active&&!this.stopping&&((urgent&&!this.liveImpulse)||(social&&this.scene?.group!=='conversation')))this.stop();
      if(this.stopping){this.stopAge+=dt;const k=1-ease(this.stopAge/.45);this.pose=Object.fromEntries(Object.entries(this.from).map(([key,v])=>[key,v*k]));if(this.stopAge>=.45){this.active=false;this.stopping=false;this.id=null;this.scene=null;this.elapsed=0;this.wait=0;this.pose=neutral();this.aim=null;}this.pose.talk=this.talk;return {...this.pose};}
      let p=neutral();
      if(this.active){
        this.age+=dt;this.elapsed+=dt*this.speed;const duration=this.scene.duration;
        if(this.elapsed>=duration){if(this.loop){this.elapsed%=duration;this.age=1;}else{this.elapsed=duration;this.active=false;}}
        p=sampleScene(this.id,Math.min(1,this.elapsed/duration),this.elapsed,this.aim);
        const strength=this.intensity*({calm:.68,balanced:.86,playful:1}[this.character]),blend=ease(this.age/.22);
        for(const key of Object.keys(p))p[key]*=key==='dive'||key==='vanish'||(key==='eyeClose'&&['sphere-sleepy','sphere-sleep'].includes(this.id))?1:['body','duo','ship','props'].includes(this.scene.group)&&/^(arm|elbow|wrist|reach|leg|knee|kick|stride|foot)/.test(key)?(.9+.1*strength):strength;
        if(!this.active){p=neutral();this.wait=0;this.aim=null;}
      }else{
        const working=['working','thinking','reviewing'].includes(input.mood),t=this.clock;
        const observed=observedSceneMap[this.activity];
        if(observed&&this.talk<.025&&!listening&&!['alert','attention','offline','resting'].includes(input.mood)&&input.waiting!==true){const progress=(t%7)/7,small=sampleScene(observed,progress,progress*sceneMap.get(observed).duration);for(const key of ['headYaw','headPitch','headTilt','eyeX','eyeY','wingL','wingR','armL','armR','elbowL','elbowR','wristL','wristR','reachL','reachR','pulse'])p[key]=small[key]*.28;this.observedPresentation={id:observed,activity:this.activity};}
        if(this.listenAmount>.002){p.headTilt=3*this.listenAmount;p.eyeClose=.05*this.listenAmount;p.headPitch=.12*pulse((this.listenAge-.7)/.75)*this.listenAmount;p.wingL=0;p.wingR=0;}
        if(this.ambient&&this.wait>12&&!working&&!social&&this.talk<.02&&input.waiting!==true&&clamp(input.attention,0,1)<.25&&!['alert','attention','offline','resting'].includes(input.mood)){const choices=this.character==='playful'?['ship-dish','prop-magic','ship-buttons-rush','prop-camera','ship-radar','prop-paperplane','prop-blaster','ship-joystick']:['ship-tablet','ship-buttons-calm','ship-aura-check','prop-clean','ship-limit','ship-dish','ship-buttons-lazy','prop-coffee'];this.play(choices[this.sequence%choices.length],{intensity:.45});this.wait=0;}
      }
      const shape=this.theme,tempo=shape==='robot'?.7:shape==='hologram'?.85:shape==='hologram-classic'?.72:1;
      p.headTilt*=tempo;p.roll*=tempo;
      if(shape==='robot'){p.y=Math.max(-9,p.y*.24);p.flight=0;p.pulse=Math.max(p.pulse,Math.max(Math.abs(p.wingL),Math.abs(p.wingR))/90);p.headPitch+=Math.abs(p.wingL+p.wingR)*.003;p.footL*=.75;p.footR*=.75;}
      if(shape==='hologram'){p.wingL*=.8;p.wingR*=.8;p.headYaw*=.85;}
      if(shape==='hologram-classic'){p.y*=.8;p.pulse=Math.max(p.pulse,Math.max(Math.abs(p.wingL),Math.abs(p.wingR))/80);p.crouch*=.2;}
      if(this.active&&this.scene){const blend=ease(this.age/.22);for(const key of Object.keys(p))p[key]=this.from[key]*(1-blend)+p[key]*blend;}
      // Live audio supplies the mouth envelope; body gestures never invent speech.
      p.talk=this.talk;
      if(this.talk>.025){p.headPitch+=Math.sin(this.clock*2.1)*.11*this.talk;p.headTilt+=Math.sin(this.clock*1.35)*1.4*this.talk;p.pulse=Math.max(p.pulse,this.talk*.35);if(shape==='natural'||shape==='hologram')p.wingR-=Math.max(0,Math.sin(this.clock*1.8))*5*this.talk;}
      for(const [key,limit] of Object.entries(channelLimits))p[key]=clamp(p[key],key==='dive'||key==='vanish'||key.startsWith('reach')||key.startsWith('kick')||key.startsWith('knee')||key==='footLiftL'||key==='footLiftR'||key==='eyeClose'||key==='talk'||key==='pulse'||key==='flight'||key==='crouch'?0:-limit,limit);
      this.pose=p;return {...p};
    }
    presentation(){if((this.active||this.stopping)&&this.scene)return {id:this.id,progress:clamp(this.elapsed/this.scene.duration,0,1)};const item=this.observedPresentation;return item&&item.activity===this.activity&&!this.listening&&this.talk<.025?{id:item.id,progress:(this.clock%7)/7}:{id:null,progress:0};}
    read(){const progress=this.scene?clamp(this.elapsed/this.scene.duration,0,1):0;let phase=this.stopping?'recover':this.active?'prepare':this.id?'complete':'idle';if(this.active&&!this.stopping)for(const entry of this.scene.phases)if(progress+1e-9>=entry.at)phase=entry.id;return {id:this.id,phase,progress,elapsed:this.elapsed,active:this.active,sequence:this.sequence,aim:this.aim?{...this.aim}:null,pose:{...this.pose}};}
  }
  function createMotionRoot(svg){
    const doc=svg.ownerDocument;if(!doc?.createElementNS)return {setAttribute(){},remove(){}};
    const root=doc.createElementNS('http://www.w3.org/2000/svg','g');root.setAttribute('data-vmt-motion-root','');
    for(const node of [...svg.children])if(!['defs','style','title','desc'].includes(node.localName)&&!['shadow','anchor-light'].includes(node.getAttribute?.('data-part')))root.append(node);
    svg.append(root);return root;
  }
  const rootTransform=(p,cx,cy,scale=1)=>`translate(${(p.x*scale).toFixed(3)} ${((p.y+150*clamp(p.dive,0,1))*scale).toFixed(3)}) rotate(${p.roll.toFixed(3)} ${cx} ${cy}) translate(${cx} ${cy}) scale(${(1+(p.bodySquash||0)*.4-Math.abs(p.bodyTwist||0)*.005).toFixed(4)} ${(1-(p.bodySquash||0)*.65).toFixed(4)}) translate(${-cx} ${-cy})`;
  class Pose {
    constructor(seed=0){this.seed=Number.isFinite(seed)?seed:0;this.x=0;this.y=0;this.eyeX=0;this.eyeY=0;this.tilt=0;this.breath=0;this.talk=0;this.initial=true;this.motionTime=0;this.eventAge=Infinity;this.eventMood=null;this.eventWaiting=false;this.eventRevision=0;this.seenLive=false;this.hover=0;this.segmentShift=0;this.glide=0;}
    step(time,dt,input={},moving=true) {
      dt=clamp(dt,.001,.08);time=Number.isFinite(Number(time))?Number(time):0;
      const mood=input.mood||'calm',rest=mood==='resting',joy=mood==='happy',question=mood==='attention'||input.waiting===true;
      const targetX=clamp(input.x,-1,1),targetY=clamp(input.y,-1,1);
      const base={thinking:-6,attention:5,alert:2,bored:8,offline:-5,happy:-3,resting:-2}[mood]||0;
      const staticMode=input.reduced===true;
      const aimX=staticMode?0:targetX,aimY=staticMode?0:targetY;
      const clock=this.motionTime;
      const tilt=clamp(base+aimX*3+(moving?Math.sin(clock*(rest?.35:.65)+this.seed)*(rest?.35:.75):0),-12,12);
      if(this.initial||staticMode){this.x=aimX*.4;this.y=aimY*.4;this.eyeX=aimX;this.eyeY=aimY;this.tilt=base;this.initial=false;}
      else if(moving){this.eyeX=smooth(this.eyeX,aimX,13,dt);this.eyeY=smooth(this.eyeY,aimY,13,dt);this.x=smooth(this.x,aimX,3.1,dt);this.y=smooth(this.y,aimY,3.1,dt);this.tilt=smooth(this.tilt,tilt,3.5,dt);}
      const cycle=(clock+this.seed)%(4.5+(this.seed%1)),blink=moving&&!staticMode?Math.pow(Math.max(0,1-Math.abs(cycle-.11)/.11),.7):0;
      const closed=rest?.84:joy?.48:0;
      const eyeOpen=clamp(1-Math.max(blink,closed),.025,1);
      const live=moving&&!staticMode;
      this.breath=live?Math.sin(clock*(rest?.65:1.2))*(rest?.45:.7):0;
      this.talk=live?smooth(this.talk,clamp(input.talk,0,1),28,dt):0;
      const hologram=globalThis.VabesThemeArt?.capabilities(input.theme)?.hover===true,revision=Number(input.eventRevision)||0;
      const changed=this.eventMood!==mood||(input.waiting===true&&!this.eventWaiting);
      if(hologram&&((this.seenLive&&changed&&(['attention','happy','alert','thinking'].includes(mood)||input.waiting===true))||revision!==this.eventRevision))this.eventAge=0;
      this.eventMood=mood;this.eventWaiting=input.waiting===true;this.eventRevision=revision;
      if(live){this.motionTime+=dt;this.eventAge+=dt;this.seenLive=true;}
      const lightPulse=hologram&&live&&this.eventAge<1.65?Math.pow(Math.sin(Math.PI*this.eventAge/1.65),2):0;
      if(staticMode){this.hover=0;this.segmentShift=0;this.glide=0;this.eventAge=Infinity;}
      else if(hologram&&live){
        this.glide=smooth(this.glide,clamp(input.flight,0,1),4,dt);
        this.hover=Math.sin(this.motionTime*.66+this.seed)*.9-lightPulse*(joy?2.2:1.4)-this.glide*.7;
        this.segmentShift=Math.sin(this.motionTime*(mood==='thinking'?.9:.55)+this.seed)*(mood==='thinking'?.85:.35);
      }
      const lightStrength=hologram?clamp(.82+(joy?.06:mood==='alert'?.03:0)+(live?Math.sin(this.motionTime*.8)*.035:0)+lightPulse*.1,.7,1):1;
      return {hover:hologram?this.hover:0,lightPulse,lightStrength,segmentShift:hologram?this.segmentShift:0,glide:hologram?this.glide:0,talk:this.talk,x:this.x,y:this.y,eyeX:this.eyeX,eyeY:this.eyeY,tilt:this.tilt,eyeOpen,
        lift:Math.min(0,this.y)*3.6,breath:this.breath,
        nod:live&&question?Math.sin(clock*1.55)*.8:0,
        core:live?.83+.17*Math.sin(clock*(question?2.5:1.3)):1,
        shimmer:live?.58+.15*Math.sin(clock*1.1):.68,
        foot:live&&question?Math.sin(clock*1.55)*.45:0,
        plume:live?Math.sin(clock*.85)*(question?2.2:.65):0,
        flow:live?Math.sin(clock*.65)*7:0,joy,mood};
    }
  }
  const rigPoint=(point,x,y)=>({x:Number.isFinite(point?.x)?point.x:x,y:Number.isFinite(point?.y)?point.y:y});
  class Renderer {
    constructor(container,theme,options={}) {
      this.container=container;this.document=container.ownerDocument;this.options=options;this.displayWingVisual=options.displayWingVisual??null;this.pose=new Pose(++serial*.271);this.frames=0;
      const markup=globalThis.VabesThemeArt?.svg(theme,'vmt-'+serial);
      if(!markup)throw new Error('Unsupported mascot theme');
      const template=this.document.createElement('template');template.innerHTML=markup;this.svg=template.content.firstElementChild;
      if(!this.svg)throw new Error('Missing mascot art');
      globalThis.VabesHandRig?.install(this.svg);
      this.parts=Object.fromEntries([...this.svg.querySelectorAll('[data-part]')].map(el=>[el.dataset.part,el]));
      this.capabilities=globalThis.VabesThemeArt?.capabilities(theme);
      if(!this.capabilities)throw new Error('Missing mascot capabilities');
      for(const name of this.capabilities.requiredParts)if(!this.parts[name])throw new Error('Incomplete mascot rig');
      const cap=this.capabilities;
      // Optional artwork geometry keeps shared motion attached to each rig's joints.
      this.rig={head:rigPoint(cap.headPivot,160,158),yaw:rigPoint(cap.headYawPivot,160,140),torso:rigPoint(cap.torsoPivot,160,257),torsoScene:rigPoint(cap.torsoScenePivot||cap.torsoPivot,160,267),root:rigPoint(cap.rootPivot,160,266),beak:rigPoint(cap.beakPivot,160,132),eyes:{},feet:{},feetScene:{},wings:{}};
      for(const side of ['left','right']){
        const left=side==='left';
        this.rig.eyes[side]=rigPoint(cap.eyes?.[side],theme==='robot'?(left?111:209):(left?113:207),119);
        this.rig.feet[side]=rigPoint(cap.footPivots?.[side],left?114:207,274);
        this.rig.feetScene[side]=rigPoint(cap.footScenePivots?.[side],theme==='robot'?(left?114:207):(left?131:189),265);
        this.rig.wings[side]=rigPoint(cap.wingPivots?.[side],left?119:201,170);
      }
      this.eventRevision=0;this.motionRoot=createMotionRoot(this.svg);
      this.theme=theme;container.append(this.svg);this.draw(0,1,{},false);
    }
    attr(name,key,value){const part=this.parts[name];if(part&&part.getAttribute(key)!==String(value))part.setAttribute(key,String(value));}
    transform(name,value){this.attr(name,'transform',value);}
    draw(time,dt,input,moving,scene=neutral()) {
      const p=this.pose.step(time,dt,{...input,theme:this.theme,eventRevision:this.eventRevision},moving),f=n=>Number(n).toFixed(3),rig=this.rig;this.frames++;
      this.transform('head-lift',`translate(0 ${f(p.lift+p.breath-p.nod)})`);
      this.transform('head-yaw',`translate(${f(p.x*4)} 0) translate(${rig.yaw.x} ${rig.yaw.y}) scale(${f(1-Math.abs(p.x)*.12)} ${f(1-Math.max(0,-p.y)*.025)}) translate(${-rig.yaw.x} ${-rig.yaw.y})`);
      this.transform('head',`rotate(${f(p.tilt)} ${rig.head.x} ${rig.head.y})`);
      this.transform('torso',`translate(0 ${f(p.breath*.45)}) translate(${rig.torso.x} ${rig.torso.y}) scale(${f(1-p.breath*.0014)} ${f(1+p.breath*.0025)}) translate(${-rig.torso.x} ${-rig.torso.y})`);
      if(this.capabilities.feet)for(const side of ['left','right']){const pivot=rig.feet[side];this.transform('feet-'+side,`rotate(${f(side==='left'?p.foot:-p.foot)} ${pivot.x} ${pivot.y})`);}
      const eyeScale=f(p.eyeOpen),gaze=`translate(${f(p.eyeX*5.5)} ${f(p.eyeY*6.2)})`;
      for(const side of ['left','right']){
        const {x,y}=rig.eyes[side];
        this.transform('eye-'+side,`translate(${x} ${y}) scale(1 ${eyeScale}) translate(${-x} ${-y})`);
        this.transform('gaze-'+side,gaze);this.attr('lid-'+side,'opacity',p.eyeOpen<.14?'1':p.joy?'.22':'0');
        const brow=(p.mood==='alert'?-2:p.mood==='thinking'?(side==='left'?-2:1):0);
        this.transform('brow-'+side,`translate(0 ${brow})`);
      }
      this.transform('jaw',`translate(0 ${f(p.talk*4)})`);this.attr('mouth','opacity',f(p.talk*.75));
      this.transform('beak',`translate(${rig.beak.x} ${rig.beak.y}) scale(1 ${f(1+p.talk*.05)}) translate(${-rig.beak.x} ${-rig.beak.y})`);
      this.attr('core','opacity',f(p.core));this.attr('core-halo','opacity',f(p.core*.32));
      this.attr('light-flow','opacity',f(p.shimmer));this.transform('light-flow',`translate(0 ${f(p.flow)})`);
      this.attr('sparkle','opacity',f(p.shimmer));this.attr('aura','opacity',f(.65+p.core*.25));
      if(this.capabilities.hover){
        this.transform('hover',`translate(0 ${f(p.hover)}) rotate(${f(p.glide*1.6)} 160 213)`);
        this.transform('head-lift',`translate(0 ${f(p.lift+p.breath*.25-p.lightPulse*.6)})`);
        this.transform('torso',`translate(0 ${f(p.breath*.08)})`);
        this.transform('segment-upper',`translate(0 ${f(p.segmentShift)})`);
        this.transform('segment-lower',`translate(0 ${f(-p.segmentShift*.65)})`);
        this.transform('light-flow',`translate(0 ${f(p.segmentShift*.5)})`);
        this.attr('light-flow','opacity',f(.8+p.lightPulse*.18));
        this.attr('light-segments','opacity',f(p.lightStrength));
        this.attr('body-core','opacity',f(.94+p.lightPulse*.06));
        this.attr('signal-light','opacity',f(p.lightPulse*.7));
        this.attr('signal-light','stroke',p.mood==='alert'?'#f5c4be':'#b6f8ff');
        this.attr('anchor-light','opacity',f(.38+p.lightPulse*.22+p.glide*.12));
      }
      // Scene deltas are composed over freshly generated rig transforms each frame.
      const c={...scene},gazeWeight=1-clamp(input.attention,0,1)*.85;for(const key of ['eyeX','eyeY','headYaw','headTilt'])c[key]*=gazeWeight;
      const append=(name,value)=>{const part=this.parts[name];if(part)part.setAttribute('transform',(part.getAttribute('transform')||'')+' '+value);};
      this.motionRoot.setAttribute('transform',rootTransform(c,rig.root.x,rig.root.y));
      this.motionRoot.setAttribute('opacity',String(1-clamp(c.vanish,0,1)));
      append('head-lift',`translate(0 ${f(c.headPitch*4+c.crouch)})`);
      append('torso',`translate(${rig.torsoScene.x} ${rig.torsoScene.y}) scale(1 ${f(1-c.crouch*.008)}) translate(${-rig.torsoScene.x} ${-rig.torsoScene.y})`);
      append('head-yaw',`translate(${f(c.headYaw*4)} 0)`);
      append('head',`rotate(${f(c.headTilt+c.headYaw*2)} ${rig.head.x} ${rig.head.y})`);
      for(const side of ['left','right']){
        const {x,y}=rig.eyes[side];
        append('eye-'+side,`translate(${x} ${y}) scale(1 ${f(1-c.eyeClose)}) translate(${-x} ${-y})`);
        append('gaze-'+side,`translate(${f(c.eyeX*5.5)} ${f(c.eyeY*6.2)})`);
        append('brow-'+side,`translate(0 ${f(c.brow)})`);
      }
      if(this.capabilities.wings===true||this.theme==='hologram'){
        for(const side of ['left','right']){const pivot=rig.wings[side];this.transform('wing-'+side,`rotate(${f(side==='left'?c.wingL:c.wingR)} ${pivot.x} ${pivot.y})`);}
      }
      if(this.capabilities.feet)for(const side of ['left','right']){const pivot=rig.feetScene[side],left=side==='left';append('feet-'+side,`translate(0 ${f(-(left?c.footLiftL:c.footLiftR))}) rotate(${f(left?c.footL:c.footR)} ${pivot.x} ${pivot.y})`);}
      if(this.capabilities.hover){append('segment-upper',`translate(0 ${f(-c.pulse*.8)})`);append('segment-lower',`translate(0 ${f(c.pulse*.8)})`);this.attr('signal-light','opacity',f(Math.min(.8,p.lightPulse*.7+c.pulse*.4)));}
      if(this.theme==='robot'){this.attr('core','opacity',f(Math.min(1,p.core+c.pulse*.18)));this.attr('core-halo','opacity',f(p.core*.32+c.pulse*.15));}
      if(this.displayWingVisual&&this.parts['wing-screen']){const wing=globalThis.VabesDisplayWingMotion;if(wing?.integrateDisplayWingFrame)wing.integrateDisplayWingFrame(this.parts,this.displayWingVisual,performance.now(),{workActive:input.workActive===true});}
      globalThis.VabesHandRig?.pose(this.svg,c,time,{moving,talk:p.talk});
      this.svg.dataset.mood=p.mood;return p;
    }
    pulse(){if(this.capabilities.hover)this.eventRevision++;}
    get anchors(){return {head:{x:160,y:112,top:35,left:60,right:255},hoverOffset:this.capabilities.hover?this.pose.hover:0,viewBox:320};}
    destroy(){this.svg.remove();}
  }
  function naturalRig(owl){
    const svg=owl.svg,parts=owl.parts||{},root=createMotionRoot(svg),bodyBase=parts.body?.getAttribute('transform')||'',feet=[];
    let footOriginal=null,footVisibility=null;
    globalThis.VabesHandRig?.install(svg,{natural:true,color:'#bca174'});
    const source=parts.body?.querySelector?.('path:last-child');
    if(source&&source.getAttribute('d')?.includes('M142')){
      footOriginal=source;footVisibility=source.getAttribute('visibility');
      const outlines=source.getAttribute('d').split(/ (?=M142)/);
      if(outlines.length===2)for(const d of outlines){const clone=source.cloneNode(true);clone.removeAttribute('id');clone.setAttribute('d',d);parts.body.append(clone);feet.push(clone);}
      if(feet.length===2)source.setAttribute('visibility','hidden');
    }
    const append=(name,value)=>{const part=parts[name];if(part)part.setAttribute('transform',(part.getAttribute('transform')||'')+' '+value);};
    return {
      apply(p,attention=0,time=0,moving=true){
        const gazeWeight=1-clamp(attention,0,1)*.85;
        root.setAttribute('transform',rootTransform(p,128,235,.95));
        root.setAttribute('opacity',String(1-clamp(p.vanish,0,1)));
        append('head',`translate(${(p.headYaw*3*gazeWeight).toFixed(3)} ${(p.headPitch*4+p.crouch*.95).toFixed(3)}) rotate(${((p.headTilt+p.headYaw*2)*gazeWeight).toFixed(3)} 128 150)`);
        append('left-wing',`translate(0 ${(p.crouch*.95).toFixed(3)}) rotate(${p.wingL.toFixed(3)} 78 133)`);append('right-wing',`translate(0 ${(p.crouch*.95).toFixed(3)}) rotate(${p.wingR.toFixed(3)} 178 133)`);
        append('pupils',`translate(${(p.eyeX*5.4*gazeWeight).toFixed(3)} ${(p.eyeY*4.2*gazeWeight).toFixed(3)})`);
        append('eyes',`translate(0 100) scale(1 ${(1-p.eyeClose).toFixed(3)}) translate(0 -100)`);
        append('brows',`translate(0 ${p.brow.toFixed(3)})`);
        if(p.eyeClose>.75)parts.lids?.setAttribute('opacity','1');
        parts.body?.setAttribute('transform',bodyBase+` translate(128 232) scale(1 ${(1-p.crouch*.003).toFixed(4)}) translate(-128 -232)`);
        globalThis.VabesHandRig?.pose(svg,p,time,{moving,talk:p.talk});
        for(let i=0;i<feet.length;i++){const f=i===0?p.footL:p.footR,lift=i===0?p.footLiftL:p.footLiftR;feet[i].setAttribute('transform',`translate(0 ${(-lift*.95).toFixed(3)}) rotate(${f.toFixed(3)} ${i===0?104:153} 233)`);}
      },
      destroy(){
        globalThis.VabesHandRig?.destroy(svg);
        for(const foot of feet)foot.remove();if(footOriginal){if(footVisibility===null)footOriginal.removeAttribute('visibility');else footOriginal.setAttribute('visibility',footVisibility);}
        if(parts.body){if(bodyBase)parts.body.setAttribute('transform',bodyBase);else parts.body.removeAttribute('transform');}
        if(root.parentNode){for(const child of [...root.childNodes])root.parentNode.insertBefore(child,root);root.remove();}
      }
    };
  }
  function applyConsolePress(parts,theme,cue){
    const amount=clamp(cue.amount,0,1);if(!amount)return;
    if(cue.hands){for(const side of ['left','right'])if(cue.hands[side]?.amount>0)applyConsolePress(parts,theme,{side,...cue.hands[side]});return;}
    const left=cue.side==='left',part=parts[theme==='natural'?(left?'left-wing':'right-wing'):(left?'wing-left':'wing-right')];
    const append=(node,value)=>{if(node)node.setAttribute('transform',(node.getAttribute('transform')||'')+' '+value);};
    if(part){
      const pivot=part.dataset.armPivotX?{x:Number(part.dataset.armPivotX),y:Number(part.dataset.armPivotY)}:theme==='natural'?{x:left?78:178,y:133}:{x:left?119:201,y:170};
      const tip=part.dataset.armTipX?{x:Number(part.dataset.armTipX),y:Number(part.dataset.armTipY)}:theme==='natural'?{x:left?36:220,y:217}:{x:left?123:197,y:258};
      let angle=left?-7:7,extension=1.04;
      try{
        const matrix=part.getScreenCTM?.();
        if(matrix&&cue.point){const inverse=matrix.inverse(),target={x:inverse.a*cue.point.x+inverse.c*cue.point.y+inverse.e,y:inverse.b*cue.point.x+inverse.d*cue.point.y+inverse.f},ax=tip.x-pivot.x,ay=tip.y-pivot.y,bx=target.x-pivot.x,by=target.y-pivot.y;angle=(Math.atan2(by,bx)-Math.atan2(ay,ax))*180/Math.PI;angle=(angle+540)%360-180;angle=clamp(angle,-42,42);extension=clamp(Math.hypot(bx,by)/Math.hypot(ax,ay),.94,1.24);}
      }catch{}
      append(part,`translate(${pivot.x} ${pivot.y}) rotate(${(angle*amount).toFixed(3)}) scale(${(1+(extension-1)*amount).toFixed(4)}) translate(${-pivot.x} ${-pivot.y})`);
    }
    const hx=theme==='natural'?128:160,hy=theme==='natural'?150:158;
    append(parts.head,`rotate(${((left?-.8:.8)*amount).toFixed(3)} ${hx} ${hy})`);
    for(const name of ['core','signal-light']){const node=parts[name];if(node){const base=Number(node.getAttribute('opacity'))||0;node.setAttribute('opacity',String(Math.min(1,base+amount*.2)));}}
  }
  function attach(owl,options={}) {
    if(adapters.has(owl))return adapters.get(owl);
    if(!owl?.shadowRoot||typeof owl.draw!=='function'||!owl.svg||!owl.button)return null;
    watchPointer();
    const natural=owl.svg,originalDraw=owl.draw,director=new MotionDirector(),naturalScene=naturalRig(owl);
    const displayWingVisual=globalThis.VabesDisplayWingMotion?.createDisplayWingVisualState?.()??null;
    let displayWingRuntime=null,detachDisplayWing=null;
    function syncDisplayWingBinding(candidate){
      detachDisplayWing?.();detachDisplayWing=null;
      if(!candidate?.parts?.['wing-screen'])return;
      const bind=globalThis.VabesDisplayWingBind;
      if(!bind?.createDisplayWingRuntime||!bind.attachDisplayWingProductionBinding)return;
      displayWingRuntime=bind.createDisplayWingRuntime();
      candidate.displayWingVisual=displayWingRuntime.visual;
      detachDisplayWing=bind.attachDisplayWingProductionBinding({wingScreenPart:candidate.parts['wing-screen'],runtime:displayWingRuntime,owlId:options.owlId||'vabes',getWorkActive:()=>input().workActive});
    }
    let renderer=null,theme='natural',destroyed=false,rendered=false,lastResult,consoleRequest={side:'left',amount:0},consoleApplied={side:'left',amount:0,allowed:false};
    const style=owl.ownerDocument.createElement('style');style.textContent='.owl{position:relative}.vmt-art{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}:host([data-mascot-theme="hologram"]),:host([data-mascot-theme="hologram-classic"]){--vfh-hop:0px!important}:host([data-mascot-theme]) .owl>svg:not(.vmt-art){visibility:hidden}';
    owl.shadowRoot.append(style);
    function input() {
      const rect=owl.getBoundingClientRect();let x=0,y=0;
      if(options.getGaze){const target=options.getGaze();x=target?.x||0;y=target?.y||0;}
      else if(owl.extPointer&&performance.now()-owl.extPointer.at<180){x=owl.extPointer.x;y=owl.extPointer.y;}
      else if(pointer.inside&&rect.width&&performance.now()-pointer.at<4500){x=Math.tanh((pointer.x-rect.left-rect.width*.5)/Math.max(140,rect.width*1.5));y=Math.tanh((pointer.y-rect.top-rect.height*.4)/Math.max(140,rect.height*1.3));}
      const talk=owl.talkTarget??owl.talkLevel??0;
      return {x,y,mood:owl.mood,waiting:owl.waitingForOwner,attention:Math.max(owl.attn||0,pointer.inside&&performance.now()-pointer.at<1300?1:0),talk,flight:owl.flight||0,reduced:owl.reduced?.matches===true,workActive:!!(director.active||director.listening||talk>.05)};
    }
    const wrapper=function(time,dt,moving){
      const visible=!this.hidden&&!this.ownerDocument.hidden&&(this.onScreen!==false||this.vabesPresentationVisible===true);
      const state=input(),live=moving===true&&visible&&!options.isPaused?.();
      const sampleInput={...state,theme};
      let scene;
      if(live&&director.managed&&director.active&&dt>.05){
        let remaining=Math.min(dt,.5);
        while(remaining>.05&&director.active){scene=director.step(.05,sampleInput,true);remaining-=.05;}
        if(director.active)scene=director.step(remaining,sampleInput,true);
      }else scene=director.step(dt,sampleInput,live);
      const presentation=director.presentation();
      const consoleAllowed=live&&!state.reduced&&!director.active&&!director.listening&&state.talk<.025&&state.flight<.03&&!this.liftInfo;
      consoleApplied={...consoleRequest,amount:consoleAllowed?consoleRequest.amount:0,allowed:consoleAllowed};
      if(director.demo&&!live&&!state.reduced&&rendered)return lastResult;
      if(theme==='natural'||!renderer){
        const competing=director.active?{idle:this.idle,liftInfo:this.liftInfo,waveUntil:this.waveUntil,walkX:this.walkX}:null;
        if(competing){this.idle=null;this.liftInfo=null;this.waveUntil=0;this.walkX=0;}
        let result;try{result=originalDraw.call(this,time,dt,live&&!state.reduced);}finally{if(competing)Object.assign(this,competing);}
        naturalScene.apply(scene,this.attn,time,live);globalThis.VabesHandRig?.prop(this.svg,presentation.id,presentation.progress,{aim:director.read().aim});applyConsolePress(this.parts||{},'natural',consoleApplied);rendered=true;lastResult=result;globalThis.VabesCompanionFollow?.onFrame?.(this,time*1000,{moving:live,sceneId:director.id});return result;
      }
      rendered=true;lastResult=renderer.draw(time,dt,state,live,scene);applyConsolePress(renderer.parts,theme,consoleApplied);globalThis.VabesHandRig?.prop(renderer.svg,presentation.id,presentation.progress,{aim:director.read().aim});globalThis.VabesCompanionFollow?.onFrame?.(this,time*1000,{moving:live,sceneId:director.id});return lastResult;
    };
    owl.draw=wrapper;
    function wake(seconds){if(owl.getAttribute('motion')==='off'||owl.reduced?.matches)return;owl.activeUntil=Math.max(owl.activeUntil||0,performance.now()/1000+seconds);if(!owl.raf)owl.syncAnimation?.();}
    const api={
      director,
      setConsolePress(cue={}){if(destroyed)return;const clean=entry=>{const point=entry?.point;return {amount:clamp(entry?.amount,0,1),point:point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:point.x,y:point.y}:null};};consoleRequest={side:cue.side==='left'?'left':'right',...clean(cue)};if(cue.hands)consoleRequest.hands={left:clean(cue.hands.left),right:clean(cue.hands.right)};},
      get consoleCue(){return {...consoleApplied,point:consoleApplied.point?{...consoleApplied.point}:null};},
      play(id,settings={}){if(destroyed)return false;const played=director.play(id,settings);if(played)wake(sceneMap.get(id).duration/(director.speed||1)+.6);return played;},
      playCue(cue,settings={}){if(destroyed)return false;const played=director.playCue(cue,settings);if(played)wake(director.scene.duration/(director.speed||1)+.6);return played;},
      stop(){if(destroyed)return;director.stop();wake(.6);},
      configure(settings={}){if(destroyed)return;const was=director.listening,result=director.configure(settings);if(was!==director.listening)wake(1.2);return result;},
      setTheme(next){
        if(destroyed)return false;
        if(!validThemes.has(next))next='natural';
        if(next===theme)return true;
        let candidate=null;
        if(next!=='natural')try{candidate=new Renderer(owl.button,next,{displayWingVisual:displayWingRuntime?.visual??displayWingVisual});}catch{next='natural';}
        renderer?.destroy();renderer=candidate;theme=next;rendered=false;director.configure({theme});
        syncDisplayWingBinding(renderer);
        if(theme==='natural')owl.removeAttribute('data-mascot-theme');else owl.setAttribute('data-mascot-theme',theme);
        owl.draw(performance.now()/1000,.016,false);
        options.onChange?.(theme);return theme===arguments[0];
      },
      get theme(){return theme;},get renderer(){return renderer;},
      destroy(){if(destroyed)return;destroyed=true;detachDisplayWing?.();detachDisplayWing=null;displayWingRuntime=null;const owned=owl.draw===wrapper;if(owned)owl.draw=originalDraw;renderer?.destroy();naturalScene.destroy();style.remove();if(owned)owl.removeAttribute('data-mascot-theme');adapters.delete(owl);attachmentCount--;unwatchPointer();if(owned&&owl.isConnected)originalDraw.call(owl,performance.now()/1000,1,false);}
    };
    adapters.set(owl,api);attachmentCount++;return api;
  }
  globalThis.VabesMascotMotion=Object.freeze({Pose,Renderer,MotionDirector,scenes,channelLimits,cues:cueScenes,attach,validThemes:[...validThemes],version:3});
})();
