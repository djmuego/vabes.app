import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {buildOwlAudioRuntime} from '../tools/build-owl-audio-runtime.mjs';
import {composePresence} from './lib/owl-audio-presence.mjs';
import {migrateQuietSchedule} from './lib/owl-quiet-mode.mjs';
import {planFlightWingSoundPlayback} from './lib/owl-flight-sound-cap.mjs';
const source=()=>fs.readFileSync(new URL('./owl-audio-runtime.js',import.meta.url),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
test('generated audio bundle remains current and runs as a classic browser script',()=>{
 assert.equal(buildOwlAudioRuntime({check:true}).changed,false);
 const context=vm.createContext({});new vm.Script(source(),{filename:'owl-audio-runtime.js'}).runInContext(context);
 assert.equal(typeof context.VabesOwlAudio.composePresence,'function');
 for(const mode of ['on','quiet','off']){
  const input={mode,now:Date.parse('2026-11-01T12:00:00Z'),schedule:{enabled:false},baseChannels:{voice:true,text:true,thought:true,sound:true}};
  assert.deepEqual(plain(context.VabesOwlAudio.composePresence(input)),plain(composePresence(input)));
 }
 assert.deepEqual(plain(context.VabesOwlAudio.migrateQuietSchedule()),plain(migrateQuietSchedule()));
 assert.equal(typeof context.VabesOwlAudio.planFlightWingSoundPlayback,'function');
 assert.deepEqual(plain(context.VabesOwlAudio.planFlightWingSoundPlayback({nativeAvailable:true,nowMs:2000,lastFlightLeaseAt:0,soundGeneration:1})),plain(planFlightWingSoundPlayback({nativeAvailable:true,nowMs:2000,lastFlightLeaseAt:0,soundGeneration:1})));
});
test('every embedded classic dashboard script parses and contains the exact generated audio bundle',()=>{
 const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');let count=0;
 for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
  if(/\bsrc\s*=|\btype\s*=\s*["'](?:module|application\/ld\+json|application\/json)["']/i.test(match[1]))continue;
  new vm.Script(match[2],{filename:'index-inline-'+(++count)+'.js'});
 }
 assert.ok(count>0);assert.ok(html.replace(/\r\n/g,'\n').includes(source().replace(/\r\n/g,'\n').trim()));
});
