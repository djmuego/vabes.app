import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./character-greetings.js', import.meta.url), 'utf8');
const gesture = {isTrusted: true};
const audioData = 'data:audio/mpeg;base64,SUQz';

function fixture({clips = true, customSource, getVolume} = {}) {
 const instances = [], states = [], timers = new Map();
 let hero = {id:'01-vabes', greetingRu:'Привет.', greetingEn:'Hello.'}, language = 'ru', timerId = 0, browserVoiceReads = 0;
 const globals = {
  document: {hidden:false},
  setTimeout(fn, ms) { const id = ++timerId; timers.set(id, {fn, ms}); return id; },
  clearTimeout(id) { timers.delete(id); },
  Audio: class {
   constructor() { this.paused = true; this.playCount = 0; this.pauseCount = 0; instances.push(this); }
   play() { this.playCount++; this.paused = false; return new Promise((resolve, reject) => {this.resolve = resolve; this.reject = reject;}); }
   pause() { this.pauseCount++; this.paused = true; }
   removeAttribute(name) { delete this[name]; }
   load() { this.loaded = true; }
  },
  VabesGreetingAudio: {clips: clips ? {ru:{'01-vabes':audioData,'03-ada':'/audio/ada.mp3'},en:{'01-vabes':'/audio/vabes-en.mp3'}} : {}},
 };
 // Real browsers expose these; even inspecting them would revive the wrong path.
 for (const name of ['speechSynthesis','SpeechSynthesisUtterance']) Object.defineProperty(globals,name,{get(){browserVoiceReads++;throw Error('Browser speech is forbidden');}});
 const context = vm.createContext(globals);
 vm.runInContext(source, context);
 const controller = context.VabesCharacterGreetings.create({getHero:()=>hero,getLanguage:()=>language,getAudioSource:customSource,getVolume,onState:state=>states.push(state)});
 return {controller, instances, states, timers, globals,
  setHero(value) {hero=value;}, setLanguage(value) {language=value;},
  get browserVoiceReads() {return browserVoiceReads;}
 };
}

test('a trusted click plays the cached character recording without touching installed browser voices', () => {
 const f=fixture();
 assert.equal(f.controller.available,true);
 assert.equal(f.controller.speak(gesture),true);
 assert.equal(f.instances.length,1);
 const audio=f.instances[0];
 assert.equal(audio.src,audioData);
 assert.equal(audio.volume,.45);
 assert.equal(audio.playCount,1);
 assert.equal(f.controller.read().status,'starting');
 assert.equal(f.controller.read().mode,'audio-clip');
 audio.onplaying();
 assert.equal(f.controller.read().active,true);
 audio.onended();
 assert.equal(f.controller.read().status,'finished');
 assert.equal(audio.paused,true);
 assert.equal(f.timers.size,0);
 assert.equal(f.browserVoiceReads,0);
});

test('the selected hero and language use their own clip and matching caption', () => {
 const f=fixture();
 f.setLanguage('en'); f.controller.speak(gesture);
 assert.equal(f.instances[0].src,'/audio/vabes-en.mp3');
 assert.equal(f.controller.read().caption,'Hello.');
 f.setHero({id:'03-ada',greetingRu:'Я Ada.',greetingEn:'I am Ada.'}); f.setLanguage('ru');
 f.controller.speak(gesture);
 assert.equal(f.instances[1].src,'/audio/ada.mp3');
 assert.equal(f.controller.read().caption,'Я Ada.');
 assert.equal(f.controller.read().heroId,'03-ada');
 assert.equal(f.instances[0].paused,true);
 assert.equal(f.browserVoiceReads,0);
});

test('untrusted gestures, hidden documents and muted greetings never start audio', () => {
 const f=fixture();
 assert.equal(f.controller.speak(),false);
 assert.equal(f.controller.speak({isTrusted:false}),false);
 f.globals.document.hidden=true;
 assert.equal(f.controller.speak(gesture),false);
 f.globals.document.hidden=false; f.controller.setMuted(true);
 assert.equal(f.controller.speak(gesture),false);
 assert.equal(f.controller.read().status,'muted');
 assert.equal(f.instances.length,0);
 assert.equal(f.browserVoiceReads,0);
});

test('a second click stops the first clip and ignores its late callbacks or rejected play promise', async () => {
 const f=fixture(); f.controller.speak(gesture);
 const first=f.instances[0], latePlaying=first.onplaying, lateEnded=first.onended, lateError=first.onerror;
 f.controller.speak(gesture);
 const second=f.instances[1]; second.onplaying();
 assert.equal(first.paused,true);
 assert.equal(first.onplaying,null);
 assert.equal(first.src,undefined);
 latePlaying(); lateEnded(); lateError(); first.reject(Error('Late rejection'));
 await new Promise(setImmediate);
 assert.equal(f.controller.read().active,true);
 assert.equal(f.controller.read().status,'speaking');
 assert.equal(second.paused,false);
 assert.equal(f.instances.filter(audio=>!audio.paused).length,1);
});

test('missing audio stays text-only even when the browser exposes a speech engine', () => {
 const f=fixture({clips:false});
 assert.equal(f.controller.available,false);
 assert.equal(f.controller.speak(gesture),false);
 assert.equal(f.controller.read().status,'text-only');
 assert.equal(f.controller.read().caption,'Привет.');
 assert.equal(f.instances.length,0);
 assert.equal(f.browserVoiceReads,0);
});

test('playback errors and rejected play requests cannot fall back to browser TTS', async () => {
 const f=fixture(); f.controller.speak(gesture); f.instances[0].onerror();
 assert.equal(f.controller.read().status,'text-only');
 assert.equal(f.instances[0].paused,true);
 f.controller.speak(gesture); f.instances[1].reject(Error('Audio unavailable'));
 await new Promise(setImmediate);
 assert.equal(f.controller.read().status,'text-only');
 assert.equal(f.controller.read().active,false);
 assert.equal(f.instances[1].paused,true);
 assert.equal(f.browserVoiceReads,0);
});

test('mute and destruction stop playback; stale callbacks do not restart it', () => {
 const f=fixture(); f.controller.speak(gesture);
 const audio=f.instances[0], latePlaying=audio.onplaying;
 f.controller.setMuted(true); latePlaying();
 assert.equal(audio.paused,true);
 assert.equal(f.controller.read().active,false);
 assert.equal(f.controller.read().status,'muted');
 f.controller.setMuted(false); f.controller.speak(gesture);
 f.controller.destroy();
 assert.equal(f.instances[1].paused,true);
 assert.equal(f.controller.speak(gesture),false);
 assert.equal(f.timers.size,0);
 assert.equal(f.browserVoiceReads,0);
});

test('volume is quiet by default, bounded, and changes on the current recording', () => {
 let requested=.2;
 const f=fixture({getVolume:()=>requested}); f.controller.speak(gesture);
 const first=f.instances[0]; assert.equal(first.volume,.2);
 assert.equal(f.controller.setVolume(.12),.12); assert.equal(first.volume,.12);
 assert.equal(f.controller.setVolume(3),1); assert.equal(first.volume,1);
 assert.equal(f.controller.setVolume(-4),0); assert.equal(first.volume,0);
 assert.equal(f.controller.setVolume(NaN),0); assert.equal(f.controller.setVolume('1'),0);
 requested=.3; f.controller.speak(gesture); assert.equal(f.instances[1].volume,.3);
 assert.equal(f.controller.read().volume,.3);
});

test('a stalled recording times out cleanly without a replacement voice', () => {
 const f=fixture(); f.controller.speak(gesture);
 const guard=[...f.timers.values()][0]; assert.equal(guard.ms,30000);
 guard.fn();
 assert.equal(f.instances[0].paused,true);
 assert.equal(f.controller.read().status,'text-only');
 assert.equal(f.timers.size,0);
 assert.equal(f.browserVoiceReads,0);
});

test('unapproved remote and traversal sources are rejected before audio is created', () => {
 for(const invalid of ['https://example.com/voice.mp3','//example.com/voice.mp3','/audio/../voice.mp3','javascript:alert(1)','data:text/html;base64,SUQz']) {
  const f=fixture({customSource:()=>invalid});
  assert.equal(f.controller.available,false,invalid);
  assert.equal(f.controller.speak(gesture),false,invalid);
  assert.equal(f.instances.length,0,invalid);
  assert.equal(f.browserVoiceReads,0,invalid);
 }
});
