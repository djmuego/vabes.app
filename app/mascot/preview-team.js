/* Isolated preview identity facade; no runtime job, provider or global theme preference writes. */
(()=>{'use strict';
 const art=globalThis.VabesTeamArt,base=globalThis.VabesThemeArt,motion=globalThis.VabesMascotMotion;
 const owl=document.getElementById('brandOwl'),key='vabes.preview.team.v1';
 if(!art||!base||!motion||!owl)return;
 const characters=art.characters,find=id=>characters.find(c=>c.id===id),listeners=new Set();
 let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
 const query=new URLSearchParams(globalThis.location?.search||'');
 const styles=['2d','3d-reference'];
 const retiredQuery=query.get('skin')==='cyber',retiredSaved=saved.style==='cyber';
 let style=query.has('skin')?(styles.includes(query.get('skin'))?query.get('skin'):'2d'):styles.includes(saved.style)?saved.style:'2d';
 let hero=find(query.get('hero'))||(retiredSaved?find(saved.hero):find(saved.regularHero))||find(saved.hero)||characters[0];
 let lang='ru',instance=null,dead=false;
 const theme=()=>hero.sourceAppearanceId||hero.compatibilityTheme||'hologram';
 const persist=()=>{try{localStorage.setItem(key,JSON.stringify({hero:hero.id,style,regularHero:hero.id}));}catch{}};
 if(retiredSaved||retiredQuery)persist();
 const notify=()=>{for(const fn of listeners)fn({hero,style});document.dispatchEvent(new CustomEvent('vabes-preview-team',{detail:{heroId:hero.id,style}}));};
 // This facade exists only in the preview page. Shared artwork and default application themes are untouched.
 globalThis.VabesThemeArt=Object.freeze({...base,
  svg(id,namespace){return id===theme()&&id!=='natural'?art.svg(hero.id,namespace):base.svg(id,namespace);},
  capabilities(id){return id===theme()&&hero.rig?hero.rig:base.capabilities(id);}
 });
 function adapter(){
  if(dead)return null;
  if(!instance){instance=motion.attach(owl);instance?.configure({demo:true,ambient:false,character:'balanced'});instance?.setTheme(theme());}
  return instance;
 }
 function naturalBadge(){
  if(!owl.svg||owl.svg.querySelector('[data-part="identity-badge"]'))return;
  const template=document.createElement('template');template.innerHTML=art.svg('01-vabes','preview-natural');
  const badge=template.content.querySelector('[data-part="identity-badge"]');
  owl.parts?.body?.append(badge.cloneNode(true));
 }
 function applyHero(){
  const a=adapter();a?.configure({demo:true,ambient:false});a?.stop();owl.talk?.(0);
  a?.setTheme('natural');a?.setTheme(theme());naturalBadge();
  owl.draw?.(performance.now()/1000,.016,false);
  document.documentElement.dataset.previewHero=hero.id;
  document.documentElement.dataset.previewStyle=style;
 }
 function selectHero(id){
  const next=find(id);if(dead||!next)return false;if(next===hero)return true;
  adapter()?.setTheme('natural');hero=next;applyHero();persist();notify();return true;
 }
 function setStyle(next){
  if(dead||!styles.includes(next))return false;
  if(style===next)return true;
  style=next;applyHero();persist();notify();return true;
 }
 function updateActivity(snapshot){const value=globalThis.VabesActivity?.derive(snapshot)||{id:null};adapter()?.configure({activity:value.id});return value;}
 function refresh(){if(dead)return;try{updateActivity(typeof D==='undefined'?null:D);}catch{}}
 function destroy(){if(dead)return;dead=true;instance?.configure({demo:true,ambient:false});instance?.stop();instance?.destroy();instance=null;listeners.clear();globalThis.VabesThemeArt=base;}
 const api=Object.freeze({characters,selectHero,setStyle,setLanguage(value){lang=value==='en'?'en':'ru';},subscribe(fn){if(typeof fn!=='function')return()=>{};listeners.add(fn);return()=>listeners.delete(fn);},destroy,get hero(){return hero;},get style(){return style;},get language(){return lang;},get adapter(){return adapter();},get supportsMotion(){return !dead&&style==='2d';},get reference(){return hero.reference;},storageKey:key});
 globalThis.VabesPreviewTeam=api;
 globalThis.VabesMascotThemes=Object.freeze({attach:adapter,refresh,updateActivity,setTheme(){return false;},destroy,get theme(){return theme();},get activity(){return null;},get hostCount(){return instance?1:0;}});
 applyHero();
 globalThis.addEventListener('pagehide',event=>{if(!event.persisted)destroy();});
})();
