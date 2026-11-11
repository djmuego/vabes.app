import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import voiceLock from './lib/hero-voice-lock.cjs';
export function buildGreetingAudioSource(root){
 const cast=voiceLock.readVoiceCast(root);
 const directory=path.join(root,'brand/agents/voice-greetings-v01');
 const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
 if(manifest.provider!=='elevenlabs')throw Error('Only approved ElevenLabs greeting recordings can be published');
 for(const entry of manifest.clips){
  voiceLock.assertVoiceBinding(cast,{heroId:entry.heroId,voiceId:entry.voiceId,modelId:entry.model,provider:entry.provider});
 }
 const registry=JSON.parse(fs.readFileSync(path.join(root,'brand/agents/team-registry-v01.json'),'utf8'));
 const clips={ru:{},en:{}};
 for(const hero of registry.characters){
  const entries=manifest.clips.filter(clip=>clip.heroId===hero.id);
  for(const language of ['ru','en']){
   const entry=entries.find(clip=>clip.language===language);
   if(!entry||entry.provider!=='elevenlabs')throw Error('Missing ElevenLabs greeting: '+language+'/'+hero.id);
   if(!entry||entry.text!==hero[language==='ru'?'greetingRu':'greetingEn'])throw Error('Greeting audio is stale: '+language+'/'+hero.id);
   if(entry.audio!==language+'/'+hero.id+'.mp3')throw Error('Unexpected greeting asset path');
   const bytes=fs.readFileSync(path.join(directory,entry.audio));
   if(crypto.createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Greeting audio hash mismatch');
   clips[language][hero.id]='data:audio/mpeg;base64,'+bytes.toString('base64');
  }
 }
 return '/* Cached ElevenLabs character recordings: explicit visitor gesture only, no browser TTS. */\n'+
  'globalThis.VabesGreetingAudio=Object.freeze({version:2,provider:"elevenlabs",clips:Object.freeze({ru:Object.freeze('+JSON.stringify(clips.ru)+'),en:Object.freeze('+JSON.stringify(clips.en)+')})});';
}
