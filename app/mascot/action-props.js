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
