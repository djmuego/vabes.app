/* Explicit recorded introductions. Missing or failed audio stays text-only. */
(() => {
 'use strict';
 function create({getHero, getLanguage, getAudioSource, getVolume, onState = () => {}} = {}) {
  let dead = false, muted = false, generation = 0, audio = null, guard = 0, volume = .45;
  let state = {active: false, pending: false, status: 'idle', caption: '', heroId: '', language: 'ru', muted: false, mode: null};
  const language = () => getLanguage?.() === 'en' ? 'en' : 'ru';
  const boundedVolume = value => typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : volume;
  const currentVolume = () => { try { volume = boundedVolume(getVolume?.()); } catch {} return volume; };
  const audioSource = () => {
   try {
    const hero = getHero?.(), lang = language();
    const source = getAudioSource ? getAudioSource(hero, lang) : globalThis.VabesGreetingAudio?.clips?.[lang]?.[hero?.id];
    if (typeof source !== 'string') return '';
    if (/^data:audio\/(?:mpeg|wav);base64,[a-z0-9+/=]+$/i.test(source)) return source;
    if (/^\/(?!\/)[a-z0-9_./-]+\.(?:mp3|wav)$/i.test(source) && !source.split('/').includes('..')) return source;
   } catch {}
   return '';
  };
  const publish = values => { state = {...state, ...values, muted}; onState({...state}); };
  function releaseAudio() {
   const owned = audio; audio = null;
   if (!owned) return;
   owned.onplaying = owned.onended = owned.onerror = null;
   try { owned.pause(); owned.removeAttribute?.('src'); owned.load?.(); } catch {}
  }
  function cancel(status = 'stopped') {
   generation++; clearTimeout(guard); guard = 0;
   releaseAudio();
   if (!dead) publish({active: false, pending: false, status});
  }
  function speak(event) {
   if (dead) return false;
   cancel('idle');
   const hero = getHero?.(), lang = language();
   const caption = hero?.[lang === 'en' ? 'greetingEn' : 'greetingRu'] || '';
   publish({caption, heroId: hero?.id || '', language: lang, status: muted ? 'muted' : 'text-only', mode: null});
   if (muted || event?.isTrusted !== true || !caption || document.hidden) return false;
   const token = generation;
   const finish = status => {
    if (dead || token !== generation) return;
    clearTimeout(guard); guard = 0; releaseAudio();
    publish({active: false, pending: false, status});
   };
   const startGuard = () => { guard = setTimeout(() => { if (token === generation) cancel('text-only'); }, 30000); };
   const source = audioSource();
   if (!source || typeof globalThis.Audio !== 'function') return false;
   try {
    const current = new Audio(); audio = current;
    current.preload = 'none'; current.volume = currentVolume();
    current.onplaying = () => { if (!dead && token === generation && audio === current) publish({pending: false, active: true, status: 'speaking'}); };
    current.onended = () => { if (audio === current) finish('finished'); };
    current.onerror = () => { if (audio === current) finish('text-only'); };
    current.src = source;
    publish({pending: true, active: false, status: 'starting', mode: 'audio-clip'});
    startGuard();
    // One visitor gesture starts one clip. Articulation uses the existing preview frame.
    Promise.resolve(current.play()).catch(() => { if (audio === current) finish('text-only'); });
    return true;
   } catch { finish('text-only'); return false; }
  }
  function setVolume(value) { volume = boundedVolume(value); if (audio) audio.volume = volume; return volume; }
  function setMuted(value) { muted = value === true; cancel(muted ? 'muted' : 'idle'); }
  function destroy() { if (dead) return; cancel('stopped'); dead = true; }
  return Object.freeze({speak, cancel, setMuted, setVolume, destroy, read: () => ({...state, volume}), get available() { return !!audioSource() && typeof globalThis.Audio === 'function'; }});
 }
 globalThis.VabesCharacterGreetings = Object.freeze({create});
})();
