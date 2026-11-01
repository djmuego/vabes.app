/* Preview scene partners share the preview host's clock; no timers, audio or live jobs. */
(()=>{'use strict';
 const ns='http://www.w3.org/2000/svg',clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
 function create(container){
  const art=globalThis.VabesTeamArt,motion=globalThis.VabesMascotMotion,rig=globalThis.VabesHandRig;if(!container||!art||!motion||!rig)return {step(){},hide(){},destroy(){}};
  const layer=document.createElement('div');layer.className='scene-partners';layer.hidden=true;layer.setAttribute('aria-hidden','true');container.append(layer);
  const guests=['07-pip','08-patch'].map((id,i)=>{const node=document.createElement('div');node.className='scene-partner';node.dataset.partner=id;node.innerHTML=art.svg(id,'preview-partner-'+i);const svg=node.querySelector('svg');rig.install(svg);const group=document.createElementNS(ns,'g');group.setAttribute('data-partner-root','');for(const child of [...svg.children])if(!['defs','style','title','desc'].includes(child.localName))group.append(child);svg.append(group);const label=document.createElement('span');label.textContent=id==='07-pip'?'Pip':'Patch';node.append(label);layer.append(node);return {node,svg,group,head:svg.querySelector('[data-part="head"]'),headBase:svg.querySelector('[data-part="head"]')?.getAttribute('transform')||'',director:new motion.MotionDirector({theme:'natural',demo:true,character:'playful'}),side:i};});
  const item=document.createElement('span');item.className='partner-prop';layer.append(item);let lastId=null,previous=0;
  function hide(){layer.hidden=true;lastId=null;previous=0;}
  function step(state,time,moving){
   const active=state.active&&/^twins-/.test(state.id||'');if(!active){hide();return;}if(!moving)return;
   const u=state.progress,h=ease(u/.15)*(1-ease((u-.85)/.15)),width=container.clientWidth,cx=width/2,ground=container.clientHeight-50,id=state.id;
   layer.hidden=false;layer.style.opacity=String(h);layer.dataset.scene=id;
   if(lastId!==id){for(const g of guests)g.director.play(id==='twins-spar'?'boxing-combo':'walk-cycle',{loop:true,intensity:1,speed:id==='twins-chase'?1.3:1});lastId=id;previous=time;}
   const dt=Math.min(.05,Math.max(.001,time-previous));previous=time;
   for(const g of guests){const i=g.side,side=i===0?-1:1,p=g.director.step(dt,{mood:'happy'},true);let x=cx+side*Math.min(112,width*.31),bounce=0;
    if(id==='twins-spar'){x=cx+side*(Math.min(112,width*.31)-ease(u/.3)*64);bounce=Math.abs(Math.sin(time*7+i))*(-2);}
    if(id==='twins-prank'){x+=Math.sin(time*4+i)*5;if(i===1){p.headTilt+=Math.sin(time*3)*8;p.armL=70*h;p.elbowL=70*h;p.reachL=.4*h;}}
    if(id==='twins-chase'){x=cx+Math.sin(u*Math.PI*2)*Math.min(85,width*.23)+side*38;bounce=-Math.abs(Math.sin(time*8+i))*3;}
    g.node.style.transform='translate('+(x-42)+'px,'+(ground-84+bounce)+'px)';g.group.setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+p.roll+' 160 260)');rig.pose(g.svg,p,time,{moving:true});rig.prop(g.svg,id==='twins-spar'?'boxing-combo':null,u);if(g.head)g.head.setAttribute('transform',g.headBase+' rotate('+p.headTilt+' 160 145)');
   }
   item.hidden=id==='twins-spar';item.dataset.kind=id==='twins-chase'?'cookie':'paper';const k=clamp((u-.28)/.42,0,1),x=id==='twins-chase'?cx+Math.sin(u*Math.PI*2)*Math.min(85,width*.23)+65:cx-90+k*180,y=id==='twins-chase'?ground-40:ground-45-Math.sin(k*Math.PI)*100;item.style.transform='translate('+x+'px,'+y+'px) rotate('+(k*400)+'deg)';
  }
  return {step,hide,destroy(){for(const g of guests)rig.destroy(g.svg);layer.remove();}};
 }
 globalThis.VabesScenePartners=Object.freeze({create});
})();

/* A route presentation follows measured anchors without reconnecting the custom element. */
(()=>{'use strict';
 function create(owl,figure){let live=false,home=null,ghost=null,previousVisibility='';const ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
  function reset(){if(live){owl.style.visibility=previousVisibility;delete owl.vabesPresentationVisible;}ghost?.remove();ghost=null;live=false;home=null;}
  function step(state,moving){if(state.id!=='menu-patrol'||!state.active){reset();return;}if(!moving)return;
   if(!live){home=owl.getBoundingClientRect();previousVisibility=owl.style.visibility;ghost=document.createElement('div');ghost.className='avatar-route';ghost.setAttribute('aria-hidden','true');Object.assign(ghost.style,{position:'fixed',left:'0',top:'0',width:home.width+'px',height:home.height+'px',transformOrigin:'0 0',zIndex:'1000',pointerEvents:'none'});document.body.append(ghost);owl.style.visibility='hidden';owl.vabesPresentationVisible=true;live=true;}
   const source=owl.shadowRoot?.querySelector('svg.vmt-art')||owl.svg;if(source){ghost.innerHTML=source.outerHTML;const svg=ghost.firstElementChild;Object.assign(svg.style,{width:'100%',height:'100%',overflow:'visible'});}
   const u=state.progress,k=u<.38?ease(u/.38):u>.62?1-ease((u-.62)/.38):1,base=figure.getBoundingClientRect(),logo=document.querySelector('.wordmark')?.getBoundingClientRect(),size=home.width,homeX=base.left+base.width/2-size/2,homeY=base.bottom-20-size,targetX=Math.max(8,Math.min(innerWidth-size*.33-8,(logo?.right||80)+8)),targetY=Math.max(8,Math.min(36,logo?.top||16)),scale=1-k*.67,x=homeX+(targetX-homeX)*k,y=homeY+(targetY-homeY)*k;
   ghost.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  }
  return {step,reset,destroy:reset,get active(){return live;}};
 }
 globalThis.VabesSceneTravel=Object.freeze({create});
})();
