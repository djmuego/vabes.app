/* Explicit local introductions: installed browser voices or prebuilt offline clips. */
(() => {
 'use strict';
 function create({getHero, getLanguage, getAudioSource, onState = () => {}} = {}) {
  const synth = globalThis.speechSynthesis;
  let dead = false, muted = false, generation = 0, utterance = null, audio = null, guard = 0;
  let state = {active: false, pending: false, status: 'idle', caption: '', heroId: '', language: 'ru', muted: false, mode: null};
  const language = () => getLanguage?.() === 'en' ? 'en' : 'ru';
  const localVoice = () => {
   try { return synth?.getVoices?.().find(voice => voice.localService === true && (language() === 'en' ? /^en(?:[-_]|$)/i : /^ru(?:[-_]|$)/i).test(voice.lang || '')) || null; }
   catch { return null; }
  };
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
   const hadSpeech = !!utterance;
   generation++; clearTimeout(guard); guard = 0; utterance = null;
   if (hadSpeech) { try { synth?.cancel?.(); } catch {} }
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
    clearTimeout(guard); guard = 0; utterance = null; releaseAudio();
    publish({active: false, pending: false, status});
   };
   const startGuard = () => { guard = setTimeout(() => { if (token === generation) cancel('text-only'); }, 15000); };
   const voice = localVoice();
   // Never use the browser default: it may be a remote voice with the wrong language.
   if (voice && typeof globalThis.SpeechSynthesisUtterance === 'function') {
    const current = new SpeechSynthesisUtterance(caption);
    current.voice = voice; current.lang = voice.lang; current.rate = 1; current.pitch = 1; current.volume = .75;
    utterance = current;
    current.onstart = () => { if (!dead && token === generation && utterance === current) publish({pending: false, active: true, status: 'speaking'}); };
    current.onend = () => { if (utterance === current) finish('finished'); };
    current.onerror = () => { if (utterance === current) finish('text-only'); };
    publish({pending: true, active: false, status: 'starting', mode: 'local-voice'});
    startGuard();
    try { synth.speak(current); return true; }
    catch { finish('text-only'); return false; }
   }
   const source = audioSource();
   if (!source || typeof globalThis.Audio !== 'function') return false;
   try {
    const current = new Audio(); audio = current;
    current.preload = 'none'; current.volume = .75;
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
  function setMuted(value) { muted = value === true; cancel(muted ? 'muted' : 'idle'); }
  function destroy() { if (dead) return; cancel('stopped'); dead = true; }
  return Object.freeze({speak, cancel, setMuted, destroy, read: () => ({...state}), get available() { return !!localVoice() || (!!audioSource() && typeof globalThis.Audio === 'function'); }});
 }
 globalThis.VabesCharacterGreetings = Object.freeze({create});
})();
