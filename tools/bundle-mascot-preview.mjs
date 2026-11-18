import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {buildGreetingAudioSource} from './build-greeting-audio-bundle.mjs';
import {buildSkinFamilySource} from './build-skin-family-bundle.mjs';
const target=new URL('../app/mascot/preview.js',import.meta.url),marker='/* VABES_PREVIEW_DEPENDENCIES_START */',end='/* VABES_PREVIEW_DEPENDENCIES_END */',action='/* VABES_MAIN_CHOICE_START */',actionEnd='/* VABES_MAIN_CHOICE_END */';
const authored=new URL('../app/mascot/preview-source.js',import.meta.url);
let source=fs.readFileSync(fs.existsSync(authored)?authored:target,'utf8');for(const [a,b] of [[marker,end],[action,actionEnd]]){const start=source.indexOf(a);if(start>=0){const finish=source.indexOf(b,start);if(finish<0)throw Error('Incomplete generated marker');source=source.slice(0,start)+source.slice(finish+b.length);}}
const read=name=>fs.readFileSync(new URL('../app/mascot/'+name,import.meta.url),'utf8');
const interactionIconsSource='globalThis.VabesInteractionIcons=Object.freeze('+JSON.stringify({atlas:'data:image/png;base64,'+fs.readFileSync(new URL('../brand/mascot/interaction-icons-v01/atlas.png',import.meta.url)).toString('base64'),columns:5,rows:2,width:1983,height:793})+');';
const result=marker+'\n'+buildGreetingAudioSource(fileURLToPath(new URL('../',import.meta.url)))+'\n'+interactionIconsSource+'\n'+buildSkinFamilySource()+'\n'+['preview-interactions.js','team-art.js','team-preference.js','preview-team.js','preview-skin-families.js','character-greetings.js','preview-guests.js','companion-follow.js'].map(read).join('\n')+'\n'+end+'\n'+source.trim()+'\n'+action+'\n'+read('main-choice.js')+'\n'+actionEnd+'\n';
fs.writeFileSync(target,result);
for(const ext of ['html','css']){const input=new URL('../app/mascot/preview-source.'+ext,import.meta.url);if(fs.existsSync(input))fs.copyFileSync(input,new URL('../app/mascot/preview.'+ext,import.meta.url));}console.log('Preview uses known static paths with generated shared dependencies.');
