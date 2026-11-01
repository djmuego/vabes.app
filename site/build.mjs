/* Static multipage EN/RU build. Only site-owned sources and explicit public assets are packaged. */
import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';import{fileURLToPath}from'node:url';
import{document as documentHtml,pageMain,journalMeta,tx,url,personaGuide,sectionCompanion}from'./shell.mjs';
import{contentRoutes,renderContentPage}from'./content/multipage.mjs';
import{journalEntries,renderJournalArticle}from'./content/journal.mjs';
import{assistantRoutes,renderAssistantPage}from'./content/assistant-pages.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.join(root,'dist');
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const decode=value=>value.replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
function localized(source,lang){let html=source;if(lang==='ru'){
 html=html.replace(/<img\b[^>]*data-ru-alt="([^"]*)"[^>]*>/g,(tag,alt)=>tag.replace(/\balt="[^"]*"/,'alt="'+alt+'"'));

 html=html.replace(/<([a-z][a-z0-9-]*)([^>]*\sdata-ru="([^"]*)"[^>]*)>([\s\S]*?)<\/\1>/gi,(_,tag,attrs,ru)=>'<'+tag+attrs+'>'+escape(decode(ru)).replaceAll('&lt;br&gt;','<br>')+'</'+tag+'>');
 html=html.replace(/<a\b[^>]*href="([^"]*)"[^>]*>/gi,(tag,href)=>tag.replace('href="'+href+'"','href="'+(href.startsWith('/')&&!href.startsWith('/assets/')&&!href.startsWith('/downloads/')&&!href.startsWith('/ru/')?'/ru'+href:href)+'"'));
 const aria={'Preview navigation':'Навигация примера','Illustrative report':'Пример отчёта','Sample workflow':'Пример рабочего процесса','Demo scenarios':'Сценарии примера'};
 for(const[a,b]of Object.entries(aria))html=html.replaceAll('aria-label="'+a+'"','aria-label="'+b+'"');
 html=html.replaceAll('>VABES / REPORT<','>VABES / ОТЧЁТ<').replaceAll('>LOCAL ARCHIVE<','>ЛОКАЛЬНЫЙ АРХИВ<').replaceAll('>ILLUSTRATIVE EXAMPLE<','>ДЕМОНСТРАЦИОННЫЙ ПРИМЕР<');
 }
 return html.replace(/\sdata-ru-alt="[^"]*"/g,'').replace(/\sdata-ru="[^"]*"/g,'').replaceAll('https://admin.webmoon.pro/register?lang=en','https://admin.webmoon.pro/register?lang='+lang);
}
function extractMain(html){const main=html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];if(!main)throw Error('Page source has no main content');return main;}

function homePresenters(main,lang){
 const scenes={idea:['hologram-classic',{size:104,x:-.6,y:.2,mood:'thinking',en:'',ru:''}],capabilities:['robot',{size:104,x:-.6,y:.15,mood:'working',en:'',ru:''}],editorial:['hologram',{size:96,x:.6,y:.1,mood:'calm',en:'',ru:''}],final:['natural',{size:400,x:.6,y:-.1,mood:'calm',en:'',ru:''}]};
 for(const [name,[id,options]] of Object.entries(scenes))main=main.replace('<!-- companion:'+name+' -->',sectionCompanion(id,lang,options));
 return main;
}

function contentVisual(route,lang){
 if(route==='features/')return '<div class="feature-interface-gallery">'+[['home',tx(lang,'The work, in one view','Вся работа на одном экране')],['overview',tx(lang,'Context for every next step','Контекст для следующего шага')]].map(([id,title])=>'<figure class="content-visual content-visual-interface"><a href="/assets/interface/'+id+'-'+lang+'.webp"><img src="/assets/interface/'+id+'-'+lang+'.webp" width="1440" height="960" loading="lazy" decoding="async" alt="'+title+'"></a><figcaption><strong>'+title+'</strong><span>'+tx(lang,'Actual Vabes interface · synthetic demonstration projects','Настоящий интерфейс Vabes · вымышленные демонстрационные проекты')+'</span></figcaption></figure>').join('')+'</div>';
 const shot=route==='features/'?'/assets/interface/home-'+lang+'.webp':null;
 const image=shot||(route==='help/'||route==='pricing/'||route==='privacy/'||route==='terms/'||route.includes('owner-decisions')?'/assets/illustrations/clear-decision-v1.png':'/assets/illustrations/idea-to-product-v1.png');
 const alt=shot?tx(lang,'Actual Vabes home with wholly synthetic demonstration projects.','Настоящая Главная Vabes с полностью вымышленными демонстрационными проектами.'):tx(lang,'An editorial illustration of a clear path from idea and plan to a reviewable result.','Иллюстрация понятного пути от идеи и плана к результату для проверки.');
 return '<figure class="content-visual'+(shot?' content-visual-interface':'')+'"><img src="'+image+'" width="1536" height="1024" loading="lazy" decoding="async" alt="'+alt+'"><figcaption>'+tx(lang,shot?'Actual interface · synthetic data':'A little clarity along the way',shot?'Настоящий интерфейс · вымышленные данные':'Наглядно о пути к результату')+'</figcaption></figure>';
}
function journalMain(lang){const categories=[['all','All notes','Все статьи'],['workflow','Workflow','Рабочий процесс'],['control','Decisions','Решения']];const cards=journalEntries.map(entry=>`<article class="journal-entry content-card" data-journal-category="${entry.category}"><p class="eyebrow">${tx(lang,entry.category==='control'?'DECISIONS':'WORKFLOW',entry.category==='control'?'РЕШЕНИЯ':'РАБОЧИЙ ПРОЦЕСС')}</p><h2><a href="${url(lang,entry.route)}">${escape(entry.title[lang])}</a></h2><p>${escape(entry.description[lang])}</p>${journalMeta(entry,lang)}<a class="text-link" href="${url(lang,entry.route)}">${tx(lang,'Read the article','Читать статью')} ↗</a></article>`).join('');return pageMain({eyebrow:tx(lang,'THE VABES JOURNAL','БЛОГ VABES'),heading:tx(lang,'Make the work easier to read.','Сделайте работу понятнее.'),lead:tx(lang,'Practical notes on a clear plan, useful evidence and decisions that retain their meaning.','Практические статьи о понятном плане, проверяемом результате и решениях, которые сохраняют смысл.'),body:`<div class="journal-filters" role="group" aria-label="${tx(lang,'Article categories','Категории статей')}">${categories.map(([id,en,ru])=>`<button type="button" data-journal-filter="${id}" aria-pressed="${id==='all'}">${tx(lang,en,ru)}</button>`).join('')}</div><div class="content-grid journal-grid">${cards}</div>`},lang);}
await fs.mkdir(out,{recursive:true});await fs.cp(path.join(root,'public'),out,{recursive:true,force:true});
await fs.mkdir(path.join(out,'assets','mascot'),{recursive:true});
for(const name of ['theme-art.js','theme-motion.js'])await fs.copyFile(path.join(root,'..','app','mascot',name),path.join(out,'assets','mascot',name));
const activityIds=['planning','analysis','coding','architecture','testing','debugging','review','documentation','waiting','owner-decision'];
await fs.mkdir(path.join(out,'assets','activity'),{recursive:true});
for(const id of activityIds)for(const size of [96,192])await fs.copyFile(path.join(root,'..','brand','mascot','activity-icons-v01','runtime',id+'-'+size+'.webp'),path.join(out,'assets','activity',id+'-'+size+'.webp'));
for(const name of ['styles.css','site.js','theme-init.js','home.css','brand-header.css','ambient-sound.js','demo-ideas.js'])await fs.copyFile(path.join(root,name),path.join(out,name));
for(const legacy of ['assets/owl-art.js','assets/vabes-owl.js'])await fs.rm(path.join(out,legacy),{force:true});
const assetPaths=['styles.css','home.css','brand-header.css','site.js','ambient-sound.js','demo-ideas.js','theme-init.js','assets/owl.svg','assets/logo.svg','assets/mark.svg','assets/mascot/theme-art.js','assets/mascot/theme-motion.js','downloads/vabes-owl-companion.zip','assets/social-preview-ru.png','assets/social-preview-en.png'];
const hashes={};for(const asset of assetPaths)hashes[asset]=crypto.createHash('sha256').update(await fs.readFile(path.join(out,asset))).digest('hex').slice(0,12);
const routes=['',...contentRoutes,...assistantRoutes,'journal/',...journalEntries.map(e=>e.route)];
if(new Set(routes).size!==routes.length)throw Error('Duplicate public route');
const homeSource=await fs.readFile(path.join(root,'index.html'),'utf8');
const oldArticle=await fs.readFile(path.join(root,'journal/one-clear-loop/index.html'),'utf8');
for(const route of routes)for(const lang of ['en','ru']){
 let meta,main,article=null;
 if(route===''){
  meta={title:tx(lang,'More building. Less babysitting.','Больше создавать. Меньше отвлекаться.'),description:tx(lang,'Describe an idea, agree on a plan and move toward a result. Sofa brings projects, AI agents and important decisions into one clear workspace.','Опишите идею, согласуйте план и двигайтесь к результату. Софа помогает держать проекты, AI-исполнителей и важные решения в одном пульте.')};
  main=homePresenters(extractMain(localized(homeSource,lang)),lang).replace('class="owl-name">VABES<','class="owl-name">'+tx(lang,'SOFA','СОФА')+'<');
 }else if(route==='journal/'){
  meta={title:tx(lang,'Journal','Блог'),description:tx(lang,'Useful field guides for coding agents, owner decisions and evidence-backed progress.','Полезные руководства о работе с AI-исполнителями, решениях владельца и проверяемом прогрессе.')};main=journalMain(lang);
 }else if(route.startsWith('journal/')){
  article=journalEntries.find(e=>e.route===route);const rendered=renderJournalArticle(route,lang);
  meta={title:article.title[lang],description:article.description[lang]};
  if(rendered)main=pageMain({...rendered,body:journalMeta(article,lang)+contentVisual(route,lang)+rendered.body},lang);
  else{main=extractMain(localized(oldArticle,lang));main=main.replace(/(<h1\b[^>]*>[\s\S]*?<\/h1>)/i,'$1'+journalMeta(article,lang));main=main.replace('</main>',contentVisual(route,lang)+`<div class="article-companion">${personaGuide(lang,'thinking')}</div></main>`);}
 }else{meta=renderAssistantPage(route,lang)||renderContentPage(route,lang);if(!meta)throw Error('Missing route content: '+route);main=pageMain({...meta,body:contentVisual(route,lang)+meta.body},lang);}
 let html=documentHtml({route,lang,...meta,main,article});
 for(const[asset,hash]of Object.entries(hashes))html=html.replaceAll('"/'+asset+'"','"/'+asset+'?v='+hash+'"');
 html=html.replaceAll('https://vabes.app/assets/social-preview-'+lang+'.png','https://vabes.app/assets/social-preview-'+lang+'.png?v='+hashes['assets/social-preview-'+lang+'.png']);
 const target=path.join(out,lang==='ru'?'ru':'',route);await fs.mkdir(target,{recursive:true});await fs.writeFile(path.join(target,'index.html'),html);
}
const urls=routes.flatMap(route=>['en','ru'].map(lang=>'https://vabes.app'+url(lang,route)));
await fs.writeFile(path.join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(loc=>'<url><loc>'+loc+'</loc><lastmod>2026-11-01</lastmod></url>').join('')+'</urlset>\n');
await fs.writeFile(path.join(out,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: https://vabes.app/sitemap.xml\n');
await fs.writeFile(path.join(out,'release-manifest.json'),JSON.stringify({version:'multipage-20261101',routes,locales:['en','ru'],htmlPages:urls.length,assets:hashes,builtAt:new Date().toISOString()},null,2)+'\n');
console.log('Built '+urls.length+' EN/RU pages across '+routes.length+' routes; site-owned assets only.');
