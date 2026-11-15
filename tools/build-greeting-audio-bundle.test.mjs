import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {buildGreetingAudioSource} from './build-greeting-audio-bundle.mjs';

const ids = ['01-vabes','03-ada','02-bid','05-evi','06-sofa','04-ori','09-adam','07-pip','08-patch'];
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function fixture(t) {
 const tempRoot = fs.realpathSync(os.tmpdir());
 const root = fs.mkdtempSync(path.join(tempRoot,'vabes-greeting-bundle-'));
 t.after(() => {
  const resolved=fs.realpathSync(root);
  assert.equal(path.dirname(resolved),tempRoot);
  assert.ok(path.basename(resolved).startsWith('vabes-greeting-bundle-'));
  fs.rmSync(resolved,{recursive:true,force:true});
 });
 const agents = path.join(root,'brand/agents');
 const directory = path.join(agents,'voice-greetings-v01');
 for (const lang of ['ru','en']) fs.mkdirSync(path.join(directory,lang),{recursive:true});
 const registry = {characters:ids.map(id=>({id,greetingRu:'Привет: '+id,greetingEn:'Hello: '+id}))};
 const cast = {schemaVersion:1,registryId:'vabes-voice-cast-v1',provider:'elevenlabs',modelId:'eleven_v3',heroes:ids.map((heroId,index)=>({heroId,name:heroId,identityId:heroId,voiceId:'testVoice'+String(index).padStart(11,'0')}))};
 const manifest = {schemaVersion:1,provider:'elevenlabs',clips:[]};
 for (const hero of registry.characters) for (const language of ['ru','en']) {
  const audio = language+'/'+hero.id+'.mp3';
  const bytes = Buffer.from('ID3 fixture '+language+' '+hero.id);
  fs.writeFileSync(path.join(directory,audio),bytes);
  manifest.clips.push({heroId:hero.id,language,provider:'elevenlabs',voiceId:cast.heroes.find(entry=>entry.heroId===hero.id).voiceId,model:'eleven_v3',text:hero[language==='ru'?'greetingRu':'greetingEn'],audio,sha256:sha(bytes)});
 }
 const save=()=>{
  fs.writeFileSync(path.join(agents,'team-registry-v01.json'),JSON.stringify(registry));
  fs.writeFileSync(path.join(agents,'voice-cast-v01.json'),JSON.stringify(cast));
  fs.writeFileSync(path.join(directory,'manifest.json'),JSON.stringify(manifest));
 };
 save();
 return {root,directory,manifest,registry,cast,save};
}

test('the greeting bundle contains all nine exact identities in both languages from verified recordings', t => {
 const f=fixture(t), context=vm.createContext({});
 const source=buildGreetingAudioSource(f.root);
 vm.runInContext(source,context);
 const bundled=context.VabesGreetingAudio;
 assert.ok(Object.isFrozen(bundled));
 for (const language of ['ru','en']) {
  assert.deepEqual(Object.keys(bundled.clips[language]).sort(),[...ids].sort());
  assert.ok(Object.isFrozen(bundled.clips[language]));
  for (const id of ids) {
   const bytes=fs.readFileSync(path.join(f.directory,language,id+'.mp3'));
   assert.equal(bundled.clips[language][id],'data:audio/mpeg;base64,'+bytes.toString('base64'));
  }
 }
 assert.doesNotMatch(source,/speechSynthesis|SpeechSynthesisUtterance/);
});

test('legacy Windows or missing top-level provider cannot silently replace ElevenLabs greetings', t => {
 const f=fixture(t);
 for (const provider of ['windows','Microsoft Pavel',undefined]) {
  f.manifest.provider=provider; f.save();
  assert.throws(()=>buildGreetingAudioSource(f.root),undefined,String(provider));
 }
});

test('every clip must explicitly come from ElevenLabs, including the last English character', t => {
 const f=fixture(t), entry=f.manifest.clips.at(-1);
 for (const provider of ['windows',undefined]) {
  entry.provider=provider; f.save();
  assert.throws(()=>buildGreetingAudioSource(f.root),undefined,String(provider));
 }
});

test('a greeting cannot use another hero voice or silently change the ElevenLabs model', t => {
 const f=fixture(t), entry=f.manifest.clips.at(-1);
 const original={...entry};
 for(const patch of [{voiceId:f.cast.heroes[0].voiceId},{voiceId:'unrecognizedVoice123'},{voiceId:undefined},{model:'eleven_flash_v2_5'},{model:undefined}]){
  Object.assign(entry,original,patch); f.save();
  assert.throws(()=>buildGreetingAudioSource(f.root),/binding mismatch/);
 }
});

test('even an otherwise unused extra greeting entry must match a known locked hero', t => {
 const f=fixture(t);
 f.manifest.clips.push({...f.manifest.clips[0],heroId:'unexpected-hero'});f.save();
 assert.throws(()=>buildGreetingAudioSource(f.root),/Unknown hero voice identity/);
});

test('missing Adam recordings fail the build even when his registry says not_recorded', t => {
 const f=fixture(t);
 f.registry.characters.find(hero=>hero.id==='09-adam').voiceStatus='not_recorded';
 f.manifest.clips=f.manifest.clips.filter(clip=>clip.heroId!=='09-adam'); f.save();
 assert.throws(()=>buildGreetingAudioSource(f.root));
});

test('a missing language or stale introduction fails rather than publishing partial or mismatched audio', t => {
 const f=fixture(t), index=f.manifest.clips.findIndex(clip=>clip.heroId==='09-adam'&&clip.language==='en');
 const [entry]=f.manifest.clips.splice(index,1); f.save();
 assert.throws(()=>buildGreetingAudioSource(f.root));
 f.manifest.clips.push({...entry,text:'A different caption'}); f.save();
 assert.throws(()=>buildGreetingAudioSource(f.root));
});

test('changed audio bytes fail SHA-256 verification', t => {
 const f=fixture(t), entry=f.manifest.clips[0];
 fs.writeFileSync(path.join(f.directory,entry.audio),'ID3 unexpected recording');
 assert.throws(()=>buildGreetingAudioSource(f.root),/hash/i);
});

test('only the exact language/hero.mp3 path is accepted', t => {
 const f=fixture(t), entry=f.manifest.clips[0];
 for (const audio of ['../other.mp3','ru/../01-vabes.mp3','/ru/01-vabes.mp3','ru/01-vabes.wav','en/01-vabes.mp3']) {
  entry.audio=audio; f.save();
  assert.throws(()=>buildGreetingAudioSource(f.root),/path/i,audio);
 }
});
