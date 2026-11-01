/* Role-specific helper presentation on the host clock; no worker or timer authority. */
(()=>{'use strict';if(globalThis.VabesCrewMotion)return;
const states=new WeakMap(),PRIMARY={
 '04-ori':['ship-route','prop-coffee'],
 '03-ada':['ship-docking','prop-coffee'],
 '05-evi':['ship-receive','prop-magic'],
 '02-bid':['ship-dish','prop-coffee']
};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
function seed(id){let n=0;for(const c of String(id))n=(n*31+c.charCodeAt(0))>>>0;return n;}
function svgOf(node){return node?.querySelector?.('svg')||null;}
function director(){const Type=globalThis.VabesMascotMotion?.MotionDirector;return typeof Type==='function'?new Type({theme:'natural',character:'playful',ambient:false,demo:true}):null;}
function clearProps(svg){if(svg)globalThis.VabesHandRig?.prop?.(svg,null,0);}
function reset(node){const state=node&&states.get(node);if(!state)return false;clearProps(state.svg);states.delete(node);return true;}
function roleScenes(heroId,role,node){if(PRIMARY[heroId])return PRIMARY[heroId];if(node?.dataset?.helperKind==='reserve'||role==='reserve')return ['prop-magic','prop-coffee'];return null;}
function apply(node,heroId,time,{active=false,role='',visiting=false,reduced=false}={}){
 const motionReduced=reduced||!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 if(!node||typeof heroId!=='string'||!Number.isFinite(time)||!active||node.hidden||globalThis.document?.hidden||motionReduced)return false;
 const layout=globalThis.VabesHomeLayout,id='hero:'+heroId,svg=svgOf(node),seated=!!layout?.seat?.(id),connected=layout?.connected?.(id)!==false,flight=node.dataset?.flying==='true'||!!node.dataset?.eventKind;
 let s=states.get(node);if(s&&s.heroId!==heroId){reset(node);s=null;}
 const choices=roleScenes(heroId,role,node);if(!choices||!svg)return false;
 if(!s){s={heroId,svg,director:director(),lastTime:time,nextAt:time+8+(seed(heroId)%7000)/1000,index:seed(heroId)%choices.length,presenting:false,visiting:false};if(!s.director)return false;states.set(node,s);}
 if(s.svg!==svg){clearProps(s.svg);s.svg=svg;}
 if(visiting){s.visiting=true;s.lastTime=time;return false;}
 if(s.visiting){clearProps(svg);s.visiting=false;s.director=director();s.nextAt=time+8+(seed(heroId)%7000)/1000;s.presenting=false;}
 if(flight||(!seated&&connected)){if(s.director.read().active){s.director=director();s.nextAt=time+8+(seed(heroId)%7000)/1000;}if(s.presenting){clearProps(svg);s.presenting=false;}s.lastTime=time;return false;}
 const dt=clamp(time-s.lastTime,0,.05);s.lastTime=time;if(dt<=0)return false;
 let status=s.director.read();
 if(!status.active&&time>=s.nextAt){const sceneId=choices[s.index%choices.length];s.index++;if(!s.director.play(sceneId,{intensity:.72}))return false;const duration=globalThis.VabesMascotMotion?.scenes?.find(scene=>scene.id===sceneId)?.duration||5;s.nextAt=time+duration+8+((seed(heroId)+s.index*137)%7000)/1000;status=s.director.read();}
 if(!status.active){if(s.presenting){clearProps(svg);s.presenting=false;}return false;}
 const pose=s.director.step(dt,{mood:'calm',attention:0,talk:0,listening:false,waiting:false,reduced:false},true),shown=s.director.read();
 globalThis.VabesHandRig?.pose?.(svg,pose,time,{moving:true,talk:0});globalThis.VabesHandRig?.prop?.(svg,shown.id,shown.progress,{aim:shown.aim});s.presenting=true;return true;
}
function leadIdle(owl,adapter,_time,pressAmount){
 if(!owl||!adapter||!Number.isFinite(pressAmount)||pressAmount>=.01)return false;
 const d=adapter.director;if(!d?.read||!d?.presentation)return false;const current=d.read(),presentation=d.presentation();
 if(current.active||current.stopping||presentation?.id||d.listening||d.listenAmount>.01||d.talk>.01)return false;
 const svg=adapter.theme==='natural'?owl.svg:adapter.renderer?.svg,rig=globalThis.VabesHandRig;if(!svg||!rig?.pose||!current.pose)return false;
 const p={...current.pose};for(const side of ['L','R']){const r=clamp(p['reach'+side],0,1);p['reach'+side]=clamp((1.1*(1+2.5*r)-1)/2.5,0,1);}
 rig.pose(svg,p,Number.isFinite(_time)?_time:0,{moving:true,talk:0});return true;
}
globalThis.VabesCrewMotion=Object.freeze({apply,reset,destroy:reset,leadIdle});
})();
