/* Vabes sound bank. Loading or changing selections never starts playback. */
(() => {
  'use strict';
  const roles=Object.freeze(['event','attention','alert','success','flight']);
  const ids=new Set(['owl','system'].flatMap(family=>roles.map(role=>family+'-'+role)));
  const defaults=Object.fromEntries(roles.map(role=>[role,'owl-'+role]));
  const assignments={...defaults};
  const scriptURL=document.currentScript?.src||new URL('owl-sounds.js',document.baseURI).href,base=new URL('sounds/',scriptURL);
  const cooldowns=Object.freeze({event:15000,attention:60000,alert:30000,success:10000,flight:0}),priority=Object.freeze({event:1,success:2,attention:3,alert:4,flight:0});
  const buffers=new Map(),pending=new Map(),lastPlayed=new Map(),seenEvents=new Map();
  let context=null,gain=null,current=null,loadingKind=null,flight=null,flightWanted=false,flightGeneration=0,disposed=false,enabled=true,volume=.5,previewAt=-Infinity,generation=0;
  function hasGesture(){return !navigator.userActivation||navigator.userActivation.isActive;}
  function createContext(){if(context||disposed)return context;const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return null;context=new Audio();gain=context.createGain();gain.gain.value=enabled?volume:0;gain.connect(context.destination);return context;}
  async function unlock(){if(disposed||!context&&!hasGesture())return false;try{const audio=createContext();if(!audio)return false;if(audio.state!=='running'){if(!hasGesture())return false;await audio.resume();}return audio.state==='running';}catch{return false;}}
  function selected(role){return ids.has(assignments[role])?assignments[role]:defaults[role];}
  async function bufferFor(role){const id=selected(role);if(buffers.has(id))return buffers.get(id);if(pending.has(id))return pending.get(id);const task=(async()=>{const override=globalThis.VabesOwlAudioAssets?.[id]||((id===defaults[role])?globalThis.VabesOwlAudioAssets?.[role]:null),asset=typeof override==='string'&&override?new URL(override,base):new URL('library/'+id+'.wav',base),response=await fetch(asset,{credentials:'same-origin'});if(!response.ok)throw new Error('Sound asset unavailable');const encoded=await response.arrayBuffer();if(disposed||!context)return null;const buffer=await context.decodeAudioData(encoded);if(!disposed)buffers.set(id,buffer);return buffer;})();pending.set(id,task);try{return await task;}finally{pending.delete(id);}}
  function remember(key,now){seenEvents.set(key,now);if(seenEvents.size>256)seenEvents.delete(seenEvents.keys().next().value);}
  function stopCurrent(){if(!current)return;const playing=current;current=null;try{playing.source.stop();}catch{}playing.source.disconnect();}
  function stopFlightSource(){flightGeneration++;if(!flight)return;const playing=flight;flight=null;try{playing.gain.gain.setTargetAtTime(0,context.currentTime,.025);playing.source.stop(context.currentTime+.1);}catch{}playing.source.onended=()=>{playing.source.disconnect();playing.gain.disconnect();};}
  async function setFlightPlaying(value){
    flightWanted=value===true;if(!flightWanted){stopFlightSource();return true;}
    if(disposed||!enabled||volume<=0||document.hidden||!context||context.state!=='running'||current||loadingKind)return false;if(flight)return true;
    const request=++flightGeneration;
    try{const buffer=await bufferFor('flight');if(!buffer||request!==flightGeneration||!flightWanted||disposed||!enabled||volume<=0||document.hidden||context.state!=='running'||current||loadingKind)return false;const source=context.createBufferSource(),loopGain=context.createGain();source.buffer=buffer;source.loop=true;source.connect(loopGain);loopGain.gain.value=0;loopGain.connect(gain);loopGain.gain.linearRampToValueAtTime(.55,context.currentTime+.12);const playing={source,gain:loopGain};flight=playing;source.onended=()=>{source.disconnect();loopGain.disconnect();if(flight===playing)flight=null;};source.start();return true;}catch{return false;}
  }
  async function play(role,options={}){
    if(disposed||!roles.includes(role)||role==='flight'&&options.preview!==true)return false;const preview=options.preview===true,now=performance.now();
    if(!preview&&options.eventId!=null){const key=role+':'+String(options.eventId);if(seenEvents.has(key))return false;remember(key,now);}
    if(!enabled||volume<=0||!context||context.state!=='running'||!preview&&document.hidden)return false;
    if(preview){if(!hasGesture()||now-previewAt<450)return false;previewAt=now;}else{if(now-(lastPlayed.get(role)??-Infinity)<cooldowns[role])return false;lastPlayed.set(role,now);if(current&&priority[current.role]>priority[role]||loadingKind&&priority[loadingKind]>priority[role])return false;}
    const request=++generation;loadingKind=role;stopFlightSource();
    try{const buffer=await bufferFor(role);if(!buffer||request!==generation||disposed||!enabled||volume<=0||context.state!=='running'||!preview&&document.hidden)return false;stopCurrent();const source=context.createBufferSource();source.buffer=buffer;source.connect(gain);const playing={source,role};current=playing;source.onended=()=>{source.disconnect();if(current===playing)current=null;if(flightWanted)void setFlightPlaying(true);};source.start();return true;}catch{return false;}finally{if(request===generation){loadingKind=null;if(flightWanted&&!current)void setFlightPlaying(true);}}
  }
  function setAssignments(values){if(!values||typeof values!=='object'||Array.isArray(values)||Object.entries(values).some(([role,id])=>!roles.includes(role)||id!=='custom'&&!ids.has(id)))return false;Object.assign(assignments,values);return true;}
  function setTheme(theme){if(theme!=='owl'&&theme!=='system')return false;return setAssignments(Object.fromEntries(roles.map(role=>[role,theme+'-'+role])));}
  function setEnabled(value){enabled=Boolean(value);if(gain&&context)gain.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.015);if(!enabled){generation++;loadingKind=null;stopCurrent();flightWanted=false;stopFlightSource();}}
  function setVolume(value){const numeric=Number(value);if(!Number.isFinite(numeric))return volume;volume=Math.max(0,Math.min(1,numeric));if(gain&&context)gain.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.015);if(volume===0){generation++;loadingKind=null;stopCurrent();flightWanted=false;stopFlightSource();}return volume;}
  function onVisibility(){if(document.hidden){flightWanted=false;stopFlightSource();}}
  document.addEventListener('visibilitychange',onVisibility);
  function dispose(){disposed=true;generation++;loadingKind=null;stopCurrent();flightWanted=false;stopFlightSource();buffers.clear();pending.clear();seenEvents.clear();lastPlayed.clear();document.removeEventListener('visibilitychange',onVisibility);if(gain)gain.disconnect();gain=null;if(context){context.close().catch(()=>{});context=null;}}
  globalThis.VabesSounds=Object.freeze({unlock,play,setFlightPlaying,setAssignments,setTheme,setEnabled,setVolume,dispose,get status(){return{enabled,volume,unlocked:context?.state==='running',disposed,playing:current?.role||null,flightPlaying:!!flight,flightRequested:flightWanted,loading:loadingKind,assignments:{...assignments},loaded:[...buffers.keys()],cooldowns:{...cooldowns},roles:[...roles]};}});
})();
