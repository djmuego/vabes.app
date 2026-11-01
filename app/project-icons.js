/* Original project category icons; shared by the picker and Home presentation. */
(() => {
 'use strict';
 const rows=[
 ['app','Приложение','Application','<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'],
 ['web','Сайт','Website','<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>'],
 ['code','Разработка','Development','<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>'],
 ['mobile','Мобильное','Mobile','<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>'],
 ['store','Магазин','Shop','<path d="M4 8h16l-1 13H5L4 8Zm4 0V6a4 4 0 0 1 8 0v2"/>'],
 ['finance','Финансы','Finance','<path d="M4 20V4m0 16h17M8 16v-4m5 4V8m5 8V5"/>'],
 ['education','Обучение','Learning','<path d="M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-1-6-2-10 1Zm0 0v15"/>'],
 ['health','Здоровье','Health','<path d="M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-5 5 1 11 8 16 7-5 13-11 8-16Z"/>'],
 ['sport','Спорт','Sport','<circle cx="12" cy="12" r="9"/><path d="M4 7c7 0 13 6 13 13M7 4c0 7 6 13 13 13M5 19 19 5"/>'],
 ['music','Музыка','Music','<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="17" cy="16" rx="3" ry="3"/>'],
 ['game','Игра','Game','<path d="M7 7h10c4 0 7 13 3 14-2 1-4-3-5-3H9c-1 0-3 4-5 3C0 20 3 7 7 7Z"/><path d="M6 11v5m-2-2h5m6-2h.1m3 3h.1"/>'],
 ['travel','Путешествия','Travel','<path d="m3 10 8 2 7-9c1-1 3 0 2 2l-5 9 5 4-1 2-7-2-5 4-2-1 3-5-6-4Z"/>'],
 ['media','Медиа','Media','<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m10 8 6 4-6 4V8Z"/>'],
 ['data','Данные','Data','<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 4 18 4 18 0V5M3 12c0 4 18 4 18 0"/>'],
 ['robot','Автоматизация','Automation','<rect x="3" y="7" width="18" height="14" rx="4"/><path d="M12 3v4m-4 7h.1m8 0h.1M8 18h8"/><circle cx="12" cy="2" r="1"/>'],
 ['tools','Инструменты','Tools','<path d="M14 3a6 6 0 0 0-6 8L2 18a3 3 0 0 0 4 4l7-7a6 6 0 0 0 8-7l-4 4-5-5 4-4h-2Z"/>']
 ];
 const entries=Object.freeze(rows.map(([id,ru,en,body])=>Object.freeze({id,ru,en,body}))),ids=new Set(entries.map(entry=>entry.id));
 const valid=id=>typeof id==='string'&&ids.has(id);
 const svg=id=>{const entry=entries.find(item=>item.id===id)||entries[0];return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+entry.body+'</svg>';};
 const keywords=[['store',/shop|store|ecommerce|магаз|торгов/],['sport',/tennis|court|sport|fitness|теннис|корт|спорт|фитнес/],['education',/learn|school|edu|book|школ|учеб|образован|книг/],['health',/health|medical|clinic|медиц|клиник|здоров/],['finance',/financ|bank|budget|бюджет|финанс|банк|бухгал/],['travel',/travel|tour|туризм|путеше|отель/],['music',/music|audio|музык|аудио/],['game',/game|игр/],['mobile',/mobile|android|ios|мобил/],['media',/media|video|photo|видео|фото|медиа/],['data',/data|analyt|данн|аналити/],['robot',/robot|automat|bot|бот|автомат|luna|луна|assistant|ассист/],['web',/web|site|landing|веб|сайт/],['tools',/tool|util|инструмент|утилит/],['code',/code|develop|vabes|код|разраб/]];
 const suggest=name=>{const text=String(name||'').toLowerCase();return keywords.find(([,pattern])=>pattern.test(text))?.[0]||'app';};
 function renderPicker(host,selected,language='ru',disabled=false){
  if(!host)return;
  const doc=host.ownerDocument;if(!doc.getElementById('vabes-project-icon-style')){const style=doc.createElement('style');style.id='vabes-project-icon-style';style.textContent=`
  .project-icon-fieldset{padding:12px 0 14px;margin:3px 0 12px;border:0;border-bottom:1px solid var(--line,#ffffff16)}.project-icon-fieldset legend{font:500 12px/1.4 inherit;color:var(--ink);padding:0 0 10px}.project-icon-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px}.project-icon-choice{position:relative;min-width:0;display:flex!important;align-items:center;justify-content:center;flex-direction:column;gap:5px;min-height:54px;border:1px solid var(--line,#ffffff20);border-radius:8px;padding:8px 2px!important;margin:0!important;cursor:pointer;color:var(--mut,#a5ac9e);background:transparent}.project-icon-choice:has(input:checked){border-color:var(--brand,#d6c4a5);color:var(--ink,#eee5d5);background:#d6c4a50b}.project-icon-choice:has(input:focus-visible){outline:2px solid var(--brand,#d6c4a5);outline-offset:2px}.project-icon-choice:has(input:disabled){opacity:.55;cursor:default}.project-icon-choice input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:inherit}.project-icon-art{display:block;width:23px;height:23px;pointer-events:none}.project-icon-art svg{display:block;width:100%;height:100%}.project-icon-label{font-size:8px;line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none}.project-icon-hint{font-size:11px;line-height:1.5;color:var(--mut);margin:9px 0 0}@media(max-width:520px){.project-icon-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.project-icon-choice{min-height:50px}.project-icon-label{font-size:9px}}
  `;doc.head.appendChild(style);}
  const lang=language==='en'?'en':'ru';
  if(host.getAttribute('data-icon-language')!==lang){host.replaceChildren();host.setAttribute('data-icon-language',lang);
   for(const entry of entries){const label=host.ownerDocument.createElement('label');label.className='project-icon-choice';label.title=entry[lang];const input=host.ownerDocument.createElement('input');input.type='radio';input.name='projectIconChoice';input.value=entry.id;input.setAttribute('aria-label',entry[lang]);const art=host.ownerDocument.createElement('span');art.innerHTML=svg(entry.id);art.className='project-icon-art';const name=host.ownerDocument.createElement('span');name.className='project-icon-label';name.textContent=entry[lang];label.append(input,art,name);host.append(label);}
  }
  for(const input of host.querySelectorAll('input')){input.checked=input.value===selected;input.disabled=disabled;}
 }
 globalThis.VabesProjectIcons=Object.freeze({entries,valid,svg,suggest,renderPicker,version:1});
})();
