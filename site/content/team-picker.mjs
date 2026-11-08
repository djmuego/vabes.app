/* Public picker assets are exported from the shared identity registry; no account or local-app bridge. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

// Visible proper names stay English; canonical spoken text and audio hashes remain untouched.
export function displayCharacterNames(value,characters){
 let text=String(value??'');
 const aliases=[['vabes','Вабес(?:а|у|ом|е)?'],['ada','Ад(?:а|ы|е|у|ой|ою)'],['bid','(?:Бид(?:а|у|ом|е)?|Биго|Бик(?:а|у|ом|е)?)'],['evi','Эви'],['sofa','Соф(?:а|ы|е|у|ой|ою)'],['ori','Ори'],['adam','Адам(?:а|у|ом|е)?'],['pip','Пип(?:а|у|ом|е)?'],['patch','Патч(?:а|у|ем|е)?']];
 for(const [identity,pattern]of aliases){const name=characters.find(c=>c.identityId===identity)?.nameEn;if(name)text=text.replace(new RegExp('(^|[^А-Яа-яЁё])(?:'+pattern+')(?=$|[^А-Яа-яЁё])','g'),(_,prefix)=>prefix+name);}
 return text;
}

export async function exportTeamAssets(projectRoot,out){
 const registry=JSON.parse(await fs.readFile(path.join(projectRoot,'brand/agents/team-registry-v01.json'),'utf8'));
 if(registry.schemaVersion!==1||registry.characters.length!==9||new Set(registry.characters.map(c=>c.id)).size!==9)throw Error('Invalid nine-hero identity registry');
 const assetDir=path.join(out,'assets/team');await fs.mkdir(assetDir,{recursive:true});
 const assetPaths=[];
 const characters=[];
 for(const hero of registry.characters){
  if(!/^[0-9]{2}-[a-z]+$/.test(hero.id))throw Error('Invalid hero ID');
  const target={...Object.fromEntries(['id','identityId','nameRu','nameEn','initial','group','roleRu','roleEn','skillsRu','skillsEn','storyRu','storyEn','mottoRu','mottoEn','greetingRu','greetingEn','rank','rankLabelRu','rankLabelEn','seniority','hierarchyLevel','color','compatibilityTheme'].map(k=>[k,hero[k]])),art:'/assets/team/'+hero.id+'.svg',reference:{master:'/assets/team/'+hero.id+'-master.png',turnaround:'/assets/team/'+hero.id+'-turnaround.png'},real3dModel:false};
  for(const [source,url] of [[hero.svgSource,target.art],[hero.referenceSource.master,target.reference.master],[hero.referenceSource.turnaround,target.reference.turnaround]]){
   const file=path.resolve(projectRoot,source);if(!file.startsWith(path.resolve(projectRoot,'brand/agents')+path.sep))throw Error('Asset leaves the character package');
   const bytes=await fs.readFile(file);await fs.writeFile(path.join(out,url.slice(1)),bytes);assetPaths.push(url.slice(1));
   const version='?v='+crypto.createHash('sha256').update(bytes).digest('hex').slice(0,10);if(url===target.art)target.art+=version;else if(url===target.reference.master)target.reference.master+=version;else target.reference.turnaround+=version;
  }
  characters.push(target);
 }
 const voiceDirectory=path.join(projectRoot,'brand/agents/voice-greetings-v01');
 const voiceManifest=JSON.parse(await fs.readFile(path.join(voiceDirectory,'manifest.json'),'utf8'));
 const audioClips={ru:{},en:{}},audioEntries=[];
 for(const hero of registry.characters)for(const language of ['ru','en']){
  const entry=voiceManifest.clips.find(c=>c.heroId===hero.id&&c.language===language);
  if(!entry&&hero.voiceStatus==='not_recorded'&&!voiceManifest.clips.some(c=>c.heroId===hero.id))continue;
  if(!entry||entry.audio!==language+'/'+hero.id+'.mp3'||entry.text!==hero[language==='ru'?'greetingRu':'greetingEn'])throw Error('Offline greeting is stale: '+language+'/'+hero.id);
  const bytes=await fs.readFile(path.join(voiceDirectory,entry.audio)),digest=crypto.createHash('sha256').update(bytes).digest('hex');
  if(digest!==entry.sha256||bytes.length!==entry.bytes)throw Error('Offline greeting hash mismatch: '+language+'/'+hero.id);
  const relative='assets/greetings/'+language+'/'+hero.id+'-'+digest.slice(0,10)+'.mp3';
  await fs.mkdir(path.dirname(path.join(out,relative)),{recursive:true});await fs.writeFile(path.join(out,relative),bytes);assetPaths.push(relative);audioClips[language][hero.id]='/'+relative;
  audioEntries.push({heroId:hero.id,language,text:entry.text,url:'/'+relative,sha256:digest,bytes:bytes.length,durationSeconds:entry.durationSeconds});
 }
 const greetingAudio={version:1,clips:audioClips};
 await fs.writeFile(path.join(out,'assets/greetings/manifest.json'),JSON.stringify({schemaVersion:1,purpose:'Prebuilt local Windows voice introductions; explicit visitor click only',audioAuditioned:false,clips:audioEntries},null,2)+'\n');
 assetPaths.push('assets/greetings/manifest.json');
 const data={schemaVersion:1,registryId:registry.registryId,version:registry.version,scope:'public-site-browser',characters,greetingAudio};
 await fs.writeFile(path.join(assetDir,'registry.json'),JSON.stringify(data,null,2)+'\n');
 await fs.writeFile(path.join(assetDir,'registry.js'),'/* Generated from brand/agents/team-registry-v01.json. */\nexport const teamRegistry = Object.freeze('+JSON.stringify(data)+');\n');
 assetPaths.push('assets/team/registry.json','assets/team/registry.js');
 return {registry:data,assetPaths,displayNameSource:displayCharacterNames.toString(),sourceHash:crypto.createHash('sha256').update(await fs.readFile(path.join(projectRoot,'brand/agents/team-registry-v01.json'))).digest('hex')};
}