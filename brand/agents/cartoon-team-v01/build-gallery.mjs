import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(dir,'../../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const sandbox={};vm.createContext(sandbox);
vm.runInContext(read('widget/owl-art.js'),sandbox);
vm.runInContext(read('app/mascot/theme-art.js'),sandbox);
const artDir=path.join(dir,'art');fs.mkdirSync(artDir,{recursive:true});
function badge(svg,group,letter,cx,cy,color){
 const marker=group==='body'?'<g id="body">':`<g data-part="${group}">`;
 const start=svg.indexOf(marker);if(start<0)throw Error('Missing badge group '+group);
 const tags=/<\/?g\b[^>]*>/g;tags.lastIndex=start;let depth=0,end=-1,m;
 while((m=tags.exec(svg))){depth+=m[0].startsWith('</')?-1:1;if(depth===0){end=m.index;break;}}
 if(end<0)throw Error('Unclosed badge group');
 const d={V:'M-15 -17L0 17L15 -17',A:'M-16 17L0 -17L16 17M-10 5H10',E:'M14 -17H-12V17H14M-12 0H9'}[letter];
 const layer=`<g data-part="identity-badge" data-initial="${letter}" transform="translate(${cx} ${cy})"><path d="${d}" stroke="#18242d" stroke-opacity=".18" stroke-width="8.2" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="${color}" stroke-width="5.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
 return svg.slice(0,end)+layer+svg.slice(end);
}
function namespace(svg,prefix){return svg.replace(/id="([^"]+)"/g,(_,id)=>`id="${prefix}-${id}"`).replace(/url\(#([^)]+)\)/g,(_,id)=>`url(#${prefix}-${id})`);}
let natural=badge(sandbox.VabesOwlArt,'body','V',128,193,'#795422');
natural=natural.replace('<g id="head">','<g id="head" data-part="head">').replace('<g id="body">','<g id="body" data-part="torso">').replace('<g id="left-wing">','<g id="left-wing" data-part="wing-left">').replace('<g id="right-wing">','<g id="right-wing" data-part="wing-right">');
const existing=[
 ['01-vabes',namespace(natural,'cartoon-vabes')],
 ['03-ada',badge(sandbox.VabesThemeArt.svg('robot','cartoon-ada'),'torso','A',160,220,'#bceff2')],
 ['05-evi',badge(sandbox.VabesThemeArt.svg('hologram-classic','cartoon-evi'),'torso','E',160,219,'#edfcff')],
 ['05-evi-pearl',badge(sandbox.VabesThemeArt.svg('hologram','cartoon-evi-pearl'),'torso','E',160,220,'#e7ffff')]
];
for(const [id,svg] of existing)fs.writeFileSync(path.join(artDir,id+'.svg'),svg);
const records=JSON.parse(fs.readFileSync(path.join(dir,'../team-registry-v01.json'),'utf8')).characters;
const missing=records.filter(r=>!fs.existsSync(path.join(artDir,r.id+'.svg')));if(missing.length) {console.log('Existing three exported. Waiting for: '+missing.map(r=>r.id).join(', '));process.exit(0);}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const characters=records.map(r=>{const file='art/'+r.id+'.svg',bytes=fs.readFileSync(path.join(dir,file));return {...r,referenceId:r.id,rosterVersion:'eight-hero-2026-11-01',asset:file,bytes:bytes.length,sha256:hash(bytes),runtimeIntegration:true,real3dModel:false,svg:bytes.toString('utf8')};});
const cards=characters.map((r,i)=>`<button class="character-card${i===0?' selected':''}" type="button" data-id="${r.id}" aria-pressed="${i===0}" style="--accent:${r.color}"><span class="card-art">${r.svg}</span><span class="card-label"><strong>${escape(r.nameRu)}</strong><span class="latin-name">${r.nameEn} · ${r.initial}</span></span><span class="card-role">${escape(r.role)}</span><span class="card-tag">${r.preserved?'Сохранённый образ':'Новый образ'}</span></button>`).join('');
const data=characters.map(({svg,...r})=>r);
const templates=characters.map(r=>`<template id="art-${r.id}">${r.svg}</template>`).join('');
const html=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Vabes · Восемь характеров</title><link rel="stylesheet" href="gallery.css"></head><body><header><a class="wordmark" href="#top">VABES <span>АТЕЛЬЕ ПЕРСОНАЖЕЙ</span></a><button id="surface" type="button" aria-pressed="false">Тёмный фон</button></header><main id="top"><section class="intro"><p class="eyebrow">ОДНА КОМАНДА · ДВА ВИЗУАЛЬНЫХ ЯЗЫКА</p><h1>Восемь характеров.<br>Одна вселенная.</h1><p class="lede">Знакомые совы остаются с нами. К ним присоединяются пять новых спутников — с собственными силуэтами, привычками и задачами.</p><div class="edition"><span class="dot"></span>2D-образы для просмотра <span class="edition-divider">/</span> 3D-модели ещё не подключены</div></section><section class="roster" aria-label="Выбор персонажа">${cards}</section><section class="spotlight" id="spotlight" aria-labelledby="selectedName"><div class="stage"><div class="stage-top"><span id="stageLabel">ВЕКТОРНЫЙ ОБРАЗ · 2D</span><span id="initialTag">V</span></div><div id="characterStage" class="character-stage" data-pose="still"></div><div class="pose-controls" role="group" aria-label="Демонстрация движения"><button type="button" data-pose="greet">Приветствие</button><button type="button" data-pose="look">Любопытство</button><button type="button" data-pose="nod">Согласие</button><button type="button" data-pose="still">Спокойствие</button></div><p id="motionNote" class="quiet">Короткие беззвучные жесты для просмотра образа.</p></div><div class="identity"><p class="eyebrow" id="identityIndex">01 / 08</p><h2 id="selectedName">Вабес <span>Vabes</span></h2><p class="role" id="selectedRole">Главный архитектор · продукт</p><p id="selectedSignature" class="signature"></p><div class="comparison"><div><p class="eyebrow">ТОТ ЖЕ ПЕРСОНАЖ</p><h3>Объёмный референс</h3><p>То же имя и та же буква в другом стиле.</p><a id="referenceLink" href="../chibi-team-v01/01-vabes/master.png">Открыть референс ↗</a></div><img id="referenceImage" src="../chibi-team-v01/01-vabes/master.png" alt="Объёмный референс Вабеса" width="164" height="164" loading="lazy"></div><p class="reference-note">Изображение PNG — ориентир для будущей модели. Это ещё не вращаемая 3D-фигура.</p><details class="source-details"><summary>Об образе и совместимости</summary><p id="sourceNote"></p><p>Выбор здесь сохраняется только для этой галереи. Настройки приложения, голоса, задания и история персонажей не меняются.</p><p id="eviExtra" hidden><a href="art/05-evi-pearl.svg">Жемчужный вариант Эви ↗</a> также сохранён.</p></details></div></section><section class="family-note"><span>Маленькая деталь. Большая узнаваемость.</span><p>Буквы на груди помогают различать персонажей даже в маленьком виджете. Пип и Патч — близнецы: одинаковая основа, разный цвет и хохолок.</p></section><footer><span>Vabes · By WebMoon Pro</span><span>Образы подготовлены · приёмка владельцем впереди</span></footer></main>${templates}<script id="characterData" type="application/json">${JSON.stringify(data).replace(/</g,'\u003c')}</script><script src="gallery.js"></script></body></html>`;
fs.writeFileSync(path.join(dir,'gallery.html'),html);
const manifest={schemaVersion:1,packageId:'cartoon-team-v01',status:'implemented_web_2d_owner_review_pending',ownerAccepted:false,runtimeIntegration:true,real3dModelsIncluded:false,characterCount:8,artStyle:'source-native articulated 2D SVG',retainedSourceAppearances:['natural','robot','hologram-classic'],additionalRetainedAppearance:'hologram',identityMappingScope:'Web display and appearance mapping only; existing runtime five-identity canon and all process/voice/job/theme IDs remain unchanged.',characters:data,sourceHashes:{'widget/owl-avatar.svg':hash(read('widget/owl-avatar.svg')),'widget/owl-art.js':hash(read('widget/owl-art.js')),'app/mascot/theme-art.js':hash(read('app/mascot/theme-art.js'))}};
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Built eight-character gallery and snapshots.');
