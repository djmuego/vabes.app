import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
export function buildGreetingAudioSource(root){
 const directory=path.join(root,'brand/agents/voice-greetings-v01');
 const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
 const registry=JSON.parse(fs.readFileSync(path.join(root,'brand/agents/team-registry-v01.json'),'utf8'));
 const clips={ru:{},en:{}};
 for(const hero of registry.characters){
  const entries=manifest.clips.filter(clip=>clip.heroId===hero.id);
  if(hero.voiceStatus==='not_recorded'&&entries.length===0)continue;
  for(const language of ['ru','en']){
   const entry=entries.find(clip=>clip.language===language);
   if(!entry||entry.text!==hero[language==='ru'?'greetingRu':'greetingEn'])throw Error('Greeting audio is stale: '+language+'/'+hero.id);
   if(entry.audio!==language+'/'+hero.id+'.mp3')throw Error('Unexpected greeting asset path');
   const bytes=fs.readFileSync(path.join(directory,entry.audio));
   if(crypto.createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Greeting audio hash mismatch');
   clips[language][hero.id]='data:audio/mpeg;base64,'+bytes.toString('base64');
  }
 }
 return '/* Offline Windows voice clips: explicit visitor gesture only. */\n'+
  'globalThis.VabesGreetingAudio=Object.freeze({version:1,clips:Object.freeze({ru:Object.freeze('+JSON.stringify(clips.ru)+'),en:Object.freeze('+JSON.stringify(clips.en)+')})});';
}
