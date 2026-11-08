import {displayCharacterNames} from '../site/content/team-picker.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const root=path.resolve(new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),dist=path.join(root,'site-v2/dist');
const registry=JSON.parse(fs.readFileSync(path.join(root,'brand/agents/team-registry-v01.json'),'utf8')),published=JSON.parse(fs.readFileSync(path.join(dist,'assets/team/registry.json'),'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
test('public nine-hero metadata derives exactly from the shared identity registry',()=>{assert.equal(published.characters.length,9);for(const [i,c] of published.characters.entries()){const source=registry.characters[i];for(const k of ['id','identityId','nameRu','nameEn','initial','roleRu','roleEn','group','skillsRu','skillsEn','storyRu','storyEn','mottoRu','mottoEn','greetingRu','greetingEn','rank','rankLabelRu','rankLabelEn','seniority','hierarchyLevel'])assert.deepEqual(c[k],source[k]);assert.equal(c.real3dModel,false);assert.equal('modelJob' in c,false);}assert.equal(published.characters.filter(c=>c.initial==='P').length,2);});
test('all 27 SVG and reference images remain byte-identical to selected canonical assets',()=>{for(const c of published.characters){const source=registry.characters.find(s=>s.id===c.id);for(const [file,url] of [[source.svgSource,c.art],[source.referenceSource.master,c.reference.master],[source.referenceSource.turnaround,c.reference.turnaround]]){const bytes=fs.readFileSync(path.join(root,file)),target=fs.readFileSync(path.join(dist,new URL(url,'https://vabes.app').pathname));assert.equal(sha(target),sha(bytes));assert.equal(new URL(url,'https://vabes.app').searchParams.get('v'),sha(bytes).slice(0,10));}}assert.match(registry.characters.find(c=>c.id==='03-ada').referenceSource.master,/master-transparent-v2\.png$/);assert.match(registry.characters[0].referenceSource.master,/01-vabes\/master\.png$/);});
test('existing home and assistant ateliers keep one owl and nine static choices in both languages',()=>{for(const route of ['','assistant/','ru/','ru/assistant/']){const html=fs.readFileSync(path.join(dist,route,'index.html'),'utf8');assert.equal((html.match(/data-hero="/g)||[]).length,9);assert.equal((html.match(/data-atelier-owl/g)||[]).length,1);assert.equal((html.match(/class="team-thumb"/g)||[]).length,9);assert.ok(html.includes('data-team-save'));assert.ok(html.includes('data-team-story'));assert.ok(html.includes('data-team-main'));assert.ok(html.includes('data-team-reserve'));assert.equal((html.match(/data-team-group="main"/g)||[]).length,6);assert.equal((html.match(/data-team-group="reserve"/g)||[]).length,3);assert.ok(html.includes('data-team-motto'));assert.ok(html.includes('data-team-greeting-replay'));assert.ok(html.includes('/assets/mascot/character-greetings.js?v='));assert.ok(html.includes('data-team-cancel'));assert.ok(html.includes('data-team-style="3d-reference"'));assert.ok(html.includes('/team-atelier.js?v='));assert.ok(!html.includes('127.0.0.1'));}});

test('sixteen public MP3 fallbacks match canonical text and bytes with safe self URLs',()=>{
 const source=JSON.parse(fs.readFileSync(path.join(root,'brand/agents/voice-greetings-v01/manifest.json'),'utf8'));
 const exported=JSON.parse(fs.readFileSync(path.join(dist,'assets/greetings/manifest.json'),'utf8'));
 assert.equal(exported.clips.length,16);assert.equal(exported.audioAuditioned,false);
 for(const hero of registry.characters)for(const language of ['ru','en']){
  const url=published.greetingAudio.clips[language][hero.id],entry=source.clips.find(c=>c.heroId===hero.id&&c.language===language);
  if(hero.voiceStatus==='not_recorded'){assert.equal(url,undefined);assert.equal(entry,undefined);continue;}
  assert.match(url,/^\/assets\/greetings\/(?:ru|en)\/[0-9]{2}-[a-z]+-[a-f0-9]{10}\.mp3$/);assert.equal(entry.text,hero[language==='ru'?'greetingRu':'greetingEn']);
  assert.equal(sha(fs.readFileSync(path.join(dist,url))),entry.sha256);assert.equal(exported.clips.find(c=>c.heroId===hero.id&&c.language===language).sha256,entry.sha256);
 }
});

test('display names normalize inflected Russian names without altering ordinary words',()=>{
 assert.equal(displayCharacterNames('Вабеса, Аде, Биду, Эви, Софой, Ори, Пипа и Патча.',registry.characters),'Vabes, Ada, Bik, Evi, Sofa, Ori, Pip и Patch.');
 assert.equal(displayCharacterNames('Пипетка и Патчи.',registry.characters),'Пипетка и Патчи.');
});
test('chooser and profile remain independent ordered sections with separate voice and choice',()=>{
 for(const route of ['','assistant/','ru/','ru/assistant/']){
  const html=fs.readFileSync(path.join(dist,route,'index.html'),'utf8');const choose=html.indexOf('data-companion-section="choose"'),meet=html.indexOf('data-companion-section="meet"');
  assert.ok(choose>=0&&meet>choose);assert.ok(html.indexOf('data-team-story')>meet);assert.ok(html.indexOf('data-team-greeting-caption')>meet);assert.ok(html.indexOf('data-team-save')>meet);assert.ok(html.includes('/companion-picker.css?v='));
 }
});
