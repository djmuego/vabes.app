/* Original Vabes audio palette. No startup playback or automatic gesture hooks. */
(() => {
  'use strict';
  const scriptURL = document.currentScript?.src || new URL('owl-sounds.js', document.baseURI).href;
  const base = new URL('sounds/', scriptURL);
  const files = Object.freeze({alert:'alert.wav', event:'event.wav', attention:'attention.wav'});
  const cooldowns = Object.freeze({alert:30000, event:15000, attention:60000});
  const priority = Object.freeze({alert:3, attention:2, event:1});
  const lastPlayed = new Map();
  const seenEvents = new Map();
  const buffers = new Map();
  const pending = new Map();
  let context = null, gain = null, current = null, loadingKind = null, disposed = false;
  let enabled = true, volume = 0.5, previewAt = -Infinity, generation = 0;

  function hasGesture() {
    // Browsers without UserActivation still enforce their AudioContext policy.
    return !navigator.userActivation || navigator.userActivation.isActive;
  }
  function createContext() {
    if(context || disposed) return context;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if(!Audio) return null;
    context = new Audio();
    gain = context.createGain();
    gain.gain.value = enabled ? volume : 0;
    gain.connect(context.destination);
    return context;
  }
  async function unlock() {
    if(disposed) return false;
    if(!context && !hasGesture()) return false;
    try {
      const audio = createContext();
      if(!audio) return false;
      if(audio.state !== 'running') {
        if(!hasGesture()) return false;
        await audio.resume();
      }
      return audio.state === 'running';
    } catch { return false; }
  }
  async function bufferFor(kind) {
    if(buffers.has(kind)) return buffers.get(kind);
    if(pending.has(kind)) return pending.get(kind);
    const task = (async () => {
      const override=globalThis.VabesOwlAudioAssets?.[kind];
      const asset=typeof override==='string'&&override?new URL(override,base):new URL(files[kind],base);
      const response = await fetch(asset, {credentials:'same-origin'});
      if(!response.ok) throw new Error('Vabes audio asset unavailable');
      const encoded = await response.arrayBuffer();
      if(disposed || !context) return null;
      const buffer = await context.decodeAudioData(encoded);
      if(!disposed) buffers.set(kind,buffer);
      return buffer;
    })();
    pending.set(kind,task);
    try { return await task; } finally { pending.delete(kind); }
  }
  function remember(key, now) {
    // A bounded map avoids retaining an ever-growing history of owner events.
    seenEvents.set(key,now);
    if(seenEvents.size>256) seenEvents.delete(seenEvents.keys().next().value);
  }
  function stopCurrent() {
    if(!current) return;
    try { current.source.stop(); } catch {}
    current.source.disconnect();
    current = null;
  }
  async function play(kind, options={}) {
    if(disposed || !Object.hasOwn(files,kind)) return false;
    const preview = options.preview === true;
    const now = performance.now();
    if(!preview && options.eventId!=null) {
      const key=kind+':'+String(options.eventId);
      if(seenEvents.has(key)) return false;
      // Muted, locked, hidden and throttled requests are discarded, never queued.
      remember(key,now);
    }
    if(!enabled || volume<=0 || !context || context.state!=='running') return false;
    if(!preview && document.hidden) return false;
    if(preview) {
      // Preview bypasses event dedup and cooldowns, never mute or gesture policy.
      if(!hasGesture() || now-previewAt<450) return false;
      previewAt=now;
    } else {
      if(now-(lastPlayed.get(kind)??-Infinity)<cooldowns[kind]) return false;
      lastPlayed.set(kind,now);
      if(current && priority[current.kind]>priority[kind]) return false;
      if(loadingKind && priority[loadingKind]>priority[kind]) return false;
    }
    const request=++generation;
    loadingKind=kind;
    try {
      const buffer=await bufferFor(kind);
      if(!buffer || request!==generation || disposed || !enabled || volume<=0 || context.state!=='running') return false;
      if(!preview && document.hidden) return false;
      stopCurrent();
      const source=context.createBufferSource();
      source.buffer=buffer;source.connect(gain);
      const playing={source,kind};current=playing;
      source.onended=()=>{source.disconnect();if(current===playing) current=null;};
      source.start();return true;
    } catch { return false; } finally { if(request===generation) loadingKind=null; }
  }
  function setEnabled(value) {
    enabled=Boolean(value);
    if(gain && context) gain.gain.setTargetAtTime(enabled?volume:0,context.currentTime,0.015);
    if(!enabled){generation++;loadingKind=null;stopCurrent();}
  }
  function setVolume(value) {
    const numeric=Number(value);
    if(!Number.isFinite(numeric)) return volume;
    volume=Math.max(0,Math.min(1,numeric));
    if(gain && context) gain.gain.setTargetAtTime(enabled?volume:0,context.currentTime,0.015);
    if(volume===0){generation++;loadingKind=null;stopCurrent();}
    return volume;
  }
  function dispose() {
    disposed=true;generation++;loadingKind=null;stopCurrent();buffers.clear();pending.clear();seenEvents.clear();lastPlayed.clear();
    if(gain) gain.disconnect();gain=null;
    if(context){context.close().catch(()=>{});context=null;}
  }
  globalThis.VabesSounds=Object.freeze({unlock,play,setEnabled,setVolume,dispose,
    get status(){return {enabled,volume,unlocked:context?.state==='running',disposed,playing:current?.kind||null,loading:loadingKind,loaded:[...buffers.keys()],cooldowns:{...cooldowns}};}
  });
})();
