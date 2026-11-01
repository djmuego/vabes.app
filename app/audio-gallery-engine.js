/* Optional audio-gallery adapter. Existing mascot/layout code remains untouched. */
(() => {
 'use strict';
 if(globalThis.VabesAudioEngine)return;
 const ROLES=['event','attention','alert','success','flight'];
 const catalog=new Map((globalThis.VabesBirdCatalog?.entries||[]).map(e=>[e.id,e]));
 const builtin=id=>ROLES.some(r=>id==='owl-'+r||id==='system-'+r);
 const defaults=()=>({soundAssignments:Object.fromEntries(ROLES.map(r=>[r,'owl-'+r])),roleVolumes:Object.fromEntries(ROLES.map(r=>[r,1])),idleSound:{enabled:false,clipId:null,volume:.08,intervalSeconds:180}});
 let profile=defaults(),sounds=null,dashboard=null,context=null,master=null,current=null,loop=null,loopWanted=false,revision=0,lastIdle=performance.now(),previewAt=-Infinity,pendingRole=null,pendingPreview=false;
 const buffers=new Map(),loading=new Map(),lastPlayed=new Map(),seen=new Set();
 const cooldown={event:15000,attention:60000,alert:30000,success:10000,flight:0},priority={event:1,success:2,attention:3,alert:4,flight:0,idle:0};
 let lastError='';
 try{const saved=JSON.parse(localStorage.getItem('vabes.audioGallery.v1')||'null');if(saved?.profiles?.[saved.active])profile={...defaults(),...saved.profiles[saved.active]};}catch{}
 function nativeConnected(){return dashboard?.status?.nativeConnected===true;}
 function validProfile(p){return p&&ROLES.every(r=>typeof p.roleVolumes?.[r]==='number'&&Number.isFinite(p.roleVolumes[r])&&p.roleVolumes[r]>=0&&p.roleVolumes[r]<=1&&(builtin(p.soundAssignments?.[r])||p.soundAssignments?.[r]==='custom'||catalog.has(p.soundAssignments?.[r])))&&p.idleSound&&typeof p.idleSound.enabled==='boolean'&&Number.isFinite(p.idleSound.volume)&&p.idleSound.volume>=0&&p.idleSound.volume<=.25&&Number.isInteger(p.idleSound.intervalSeconds)&&p.idleSound.intervalSeconds>=60&&p.idleSound.intervalSeconds<=900&&(!p.idleSound.enabled||catalog.has(p.idleSound.clipId));}
 if(!validProfile(profile))profile=defaults();
 function permitted(preview=false){return !document.hidden&&context?.state==='running'&&(preview||sounds?.status.enabled!==false&&(sounds?.status.volume??.5)>0);}
 function contextForGesture(){if(context)return context;const A=globalThis.AudioContext||globalThis.webkitAudioContext;if(!A)return null;context=new A();master=context.createGain();master.connect(context.destination);master.gain.value=sounds?.status.volume??.5;return context;}
 async function unlock(){try{const gesture=!navigator.userActivation||navigator.userActivation.isActive;if(!context&&!gesture)return false;const c=contextForGesture();if(!c)return false;if(c.state!=='running'){if(!gesture)return false;await c.resume();}lastIdle=performance.now();await sounds?.unlock?.();return c.state==='running';}catch{return false;}}
 async function buffer(id){if(buffers.has(id))return buffers.get(id);if(loading.has(id))return loading.get(id);const promise=(async()=>{const embedded=globalThis.VabesOwlAudioAssets?.[id],url=embedded||catalog.get(id)?.url;if(!url||!context)return null;const response=await fetch(url,{credentials:'same-origin'});if(!response.ok)throw Error('Clip unavailable');const value=await context.decodeAudioData(await response.arrayBuffer());buffers.set(id,value);return value;})();loading.set(id,promise);try{return await promise;}finally{loading.delete(id);}}
 function idleEligible(ownPending=false){
  if(!profile.idleSound.enabled||!permitted()||nativeConnected()||current||loop||loopWanted||pendingRole&&!(ownPending&&pendingRole==='idle'))return false;
  const owner=dashboard?.status?.presentation?.owner;if(owner&&!['home','header'].includes(owner))return false;
  let data=null;try{data=typeof D==='object'?D:null;}catch{}
  return !!data&&Number(data.summary?.working||0)===0&&!(data.decisions||[]).some(d=>!d.answered)&&!(data.attention||[]).some(a=>a.level==='red');
 }
 function stopCurrent(){if(current){try{current.source.stop();}catch{}current=null;}}
 function stopLoop(){if(loop){try{loop.source.stop();}catch{}loop=null;}}
 function stopAll(){revision++;pendingRole=null;pendingPreview=false;stopCurrent();stopLoop();}
 async function playId(id,{role='event',volume=1,preview=false,eventId=null,idle=false}={}){
  const now=performance.now();if(!catalog.has(id)&&!builtin(id)||!permitted(preview)||preview&&navigator.userActivation&&!navigator.userActivation.isActive||!Number.isFinite(volume)||volume<0||volume>1||volume===0)return false;
  if(!preview&&!idle&&nativeConnected())return false;
  if(preview){if(now-previewAt<450||current&&!current.preview&&priority[current.role]>=3||pendingRole&&!pendingPreview&&priority[pendingRole]>=3)return false;previewAt=now;}else if(!idle){const key=eventId==null?null:role+':'+eventId;if(key&&seen.has(key))return false;if(key){seen.add(key);if(seen.size>256)seen.delete(seen.values().next().value);}if(now-(lastPlayed.get(role)??-Infinity)<(cooldown[role]||0))return false;if(current&&(priority[current.role]||0)>(priority[role]||0)||pendingRole&&(priority[pendingRole]||0)>(priority[role]||0))return false;lastPlayed.set(role,now);}
  if(idle&&!idleEligible())return false;
  const request=++revision;pendingRole=idle?'idle':role;pendingPreview=preview;
  try{const clip=await buffer(id);if(!clip||request!==revision||!permitted(preview)||!preview&&!idle&&nativeConnected()||idle&&!idleEligible(true))return false;stopCurrent();stopLoop();const source=context.createBufferSource(),gain=context.createGain();source.buffer=clip;const previewLevel=(sounds?.status.volume??.5)>0?(sounds?.status.volume??.5):.35;gain.gain.value=volume*(preview?previewLevel:1);source.connect(gain);gain.connect(preview?context.destination:master);const playing={source,gain,role:idle?'idle':role,preview};current=playing;source.onended=()=>{source.disconnect();gain.disconnect();if(current===playing)current=null;if(loopWanted)void setFlightPlaying(true);};source.start();lastError='';return true;}catch{lastError='clip-unavailable';return false;}finally{if(request===revision){pendingRole=null;pendingPreview=false;}}
 }
 async function play(role,options={}){if(!ROLES.includes(role)||profile.roleVolumes[role]<=0)return false;const id=profile.soundAssignments[role];if(id==='custom')return false;return playId(id,{...options,role,volume:profile.roleVolumes[role]});}
 async function previewClip(id,options={}){return playId(id,{role:'event',preview:true,volume:options.volume??1});}
 async function setFlightPlaying(value){
  loopWanted=value===true;if(!loopWanted){stopLoop();return true;}if(!permitted()||nativeConnected()||current||loop||pendingRole||profile.roleVolumes.flight<=0)return !!loop;
  const request=revision,id=profile.soundAssignments.flight;if(id==='custom')return false;
  try{const clip=await buffer(id);if(!clip||request!==revision||!loopWanted||!permitted()||nativeConnected()||current||pendingRole)return false;if(loop)return true;const source=context.createBufferSource(),gain=context.createGain();source.buffer=clip;source.loop=true;gain.gain.value=.55*profile.roleVolumes.flight;source.connect(gain);gain.connect(master);loop={source,gain};source.onended=()=>{source.disconnect();gain.disconnect();};source.start();return true;}catch{return false;}
 }
 function apply(p){if(!validProfile(p))return false;profile=JSON.parse(JSON.stringify(p));lastIdle=performance.now();stopAll();return true;}
 async function nativeSettings(values,validateOnly=false){
  if(!nativeConnected())return true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1800);
  try{const status=await fetch('http://127.0.0.1:7091/status',{signal:controller.signal,cache:'no-store',credentials:'omit'}).then(r=>r.json());if(status.app!=='VabesOwl'||status.audioProfileVersion!==1){lastError='Обновите Windows-виджет для новых голосов и громкости событий.';return false;}if(validateOnly)return true;const response=await fetch('http://127.0.0.1:7091/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values),signal:controller.signal,credentials:'omit'});if(!response.ok)return false;return true;}catch{lastError='Не удалось сохранить настройки Windows-виджета.';return false;}finally{clearTimeout(timer);}
 }
 function wrapSounds(base){sounds=base;return Object.freeze({...base,unlock,play,previewClip,stopPreview(){if(pendingPreview){revision++;pendingRole=null;pendingPreview=false;}if(current?.preview)stopCurrent();},setFlightPlaying,
  setEnabled(value){const changed=base.status.enabled!==Boolean(value);base.setEnabled(value);if(!value&&(changed||!pendingPreview&&!current?.preview))stopAll();},setVolume(value){const previous=base.status.volume,result=base.setVolume(value);if(master&&context)master.gain.setTargetAtTime(result,context.currentTime,.015);if(result===0&&(previous!==0||!pendingPreview&&!current?.preview))stopAll();return result;},
  setAssignments(values){if(!values||Object.entries(values).some(([r,id])=>!ROLES.includes(r)||!(builtin(id)||id==='custom'||catalog.has(id))))return false;const core=Object.fromEntries(Object.entries(values).filter(([,id])=>builtin(id)||id==='custom'));if(Object.keys(core).length)base.setAssignments(core);Object.assign(profile.soundAssignments,values);return true;},
  setProfile:apply,dispose(){stopAll();base.dispose();if(context)context.close().catch(()=>{});context=null;},
  get status(){return {...base.status,unlocked:context?.state==='running',playing:current?.role||base.status.playing,flightPlaying:!!loop||base.status.flightPlaying,gallery:true,lastError};}
 });}
 function wrapDashboard(base){dashboard=base;return Object.freeze({...base,
  async setSoundOptions(values){
   const bird=values?.soundAssignments&&Object.values(values.soundAssignments).some(id=>catalog.has(id)&&!builtin(id));
   if(bird&&!await nativeSettings({},true))return false;
   const result=await base.setSoundOptions(values);
   if(result===true&&values.soundAssignments&&!globalThis.VabesAudioGallery?.status.saving)globalThis.VabesAudioGallery?.syncAssignments(values.soundAssignments);
   return result;
  },
  async setAudioProfile(next){if(!validProfile(next))throw TypeError('Invalid audio profile');if(!await nativeSettings({roleVolumes:next.roleVolumes,idleSound:next.idleSound}))throw Error(lastError||'Не удалось сохранить настройки виджета.');return apply(next);},
  get status(){const state=base.status,entries=[...(state.soundBank?.entries||[])];for(const role of ROLES){const id=profile.soundAssignments[role],entry=catalog.get(id);if(entry&&!builtin(id)&&!entries.some(e=>e.id===id&&e.role===role))entries.push({...entry,role});}const all=prefix=>ROLES.every(r=>profile.soundAssignments[r]===prefix+'-'+r);return {...state,soundAssignments:{...profile.soundAssignments},soundTheme:all('owl')?'owl':all('system')?'system':'mixed',soundBank:{roles:ROLES,entries},audioGallery:true,audioGalleryError:lastError};}
 });}
 // Install adapters before the existing embedded controllers are created.
 for(const[name,wrap]of [['VabesSounds',wrapSounds],['VabesDashboard',wrapDashboard]]){
  let value=globalThis[name];if(value)value=wrap(value);
  Object.defineProperty(globalThis,name,{configurable:true,enumerable:true,get:()=>value,set:next=>{value=wrap(next);}});
 }
 document.addEventListener('vabes-audio-profile-ready',event=>apply(event.detail));
 document.addEventListener('vabes-audio-profile',event=>apply(event.detail));
 document.addEventListener('visibilitychange',()=>{lastIdle=performance.now();if(document.hidden)stopAll();});
 const idleTimer=setInterval(()=>{
  if(!idleEligible()){lastIdle=performance.now();return;}
  if(performance.now()-lastIdle<profile.idleSound.intervalSeconds*1000)return;lastIdle=performance.now();void playId(profile.idleSound.clipId,{idle:true,volume:profile.idleSound.volume});
 },1000);
 addEventListener('pagehide',()=>{clearInterval(idleTimer);stopAll();if(context)context.close().catch(()=>{});},{once:true});
 globalThis.VabesAudioEngine=Object.freeze({get profile(){return JSON.parse(JSON.stringify(profile));},get status(){return {lastError,loaded:[...buffers.keys()],playing:current?.role||null,unlocked:context?.state==='running'};}});
})();
