/* One selected atelier character. Public preferences never call the application, account or a provider. */
(()=>{'use strict';
 globalThis.VabesMountTeamAtelier=async function(){
 const atelier=document.querySelector('[data-atelier]');if(!atelier)return;
 await customElements.whenDefined('vabes-owl');
 const registry=globalThis.VabesSiteTeam,art=globalThis.VabesTeamArt,base=globalThis.VabesThemeArt,motion=globalThis.VabesMascotMotion;
 const owl=atelier.querySelector('[data-atelier-owl]');if(!registry||!art||!base||!motion||!owl)return;
 const ru=document.documentElement.lang==='ru',tr=(en,local)=>ru?local:en,$=s=>atelier.querySelector(s),$$=s=>[...atelier.querySelectorAll(s)];
 const shown=value=>globalThis.VabesDisplayCharacterNames?.(value,registry.characters)||String(value??'');
 const key='vabes.site.companion.v1',find=id=>registry.characters.find(c=>c.id===id),meta=id=>art.characters.find(c=>c.id===id);
 let stored=null;try{stored=JSON.parse(localStorage.getItem(key)||'null');}catch{}
 let hero=find(stored?.heroId)||registry.characters[0],style='2d',view='master',paused=false,visible=false,frame=0,last=0,dead=false,thoughtTimer=0,lookUntil=0;
 const query=new URL(location.href).searchParams,proposed=find(query.get('hero'));if(proposed&&query.get('skin')==='2d')hero=proposed;
 const compat=()=>meta(hero.id)?.compatibilityTheme||meta(hero.id)?.sourceAppearanceId||'hologram';
 globalThis.VabesThemeArt=Object.freeze({...base,svg(theme,namespace){return theme===compat()&&theme!=='natural'?art.svg(hero.id,namespace):base.svg(theme,namespace);},capabilities(theme){return theme===compat()&&meta(hero.id)?.rig?meta(hero.id).rig:base.capabilities(theme);}});
 const api=motion.attach(owl);if(!api)return;
 api.configure({demo:true,ambient:false,character:'balanced'});owl.setAttribute('motion','off');owl.setAttribute('sound','off');clearTimeout(owl.idleTimer);owl.idleTimer=0;owl.idle=null;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),figure=$('[data-atelier-figure]'),thought=$('[data-atelier-thought]');
 let greeting=null,greetingScene=false;
 const voiceKey='vabes.site.greetings.muted.v1';
 function voiceState(state){
  if(dead)return;
  const caption=$('[data-team-greeting-caption]'),status=$('[data-team-greeting-state]'),mute=$('[data-team-greeting-mute]');
  caption.textContent=shown(state.caption||(ru?hero.greetingRu:hero.greetingEn)||'');
  const messages={idle:tr('A short hello, whenever you like.','Короткое знакомство — одним нажатием.'),starting:tr('Getting ready to say hello…','Готовим приветствие…'),speaking:tr(hero.nameEn+' is saying hello…',hero.nameEn+' приветствует вас…'),finished:tr('Ready to listen again.','Можно послушать ещё раз.'),'text-only':tr('The introduction is available here as text.','Приветствие можно прочитать здесь.'),muted:tr('Sound is muted.','Звук выключен.'),stopped:tr('Introduction stopped.','Приветствие остановлено.')};
  status.textContent=messages[state.status]||messages.idle;mute.setAttribute('aria-pressed',String(state.muted));mute.textContent=state.muted?tr('Enable sound','Включить звук'):tr('Mute','Выключить звук');
  atelier.dataset.greeting=state.status;
  if(state.active&&style==='2d'&&!paused&&!reduce.matches&&visible){api.play('speaking',{intensity:.45});greetingScene=true;}
  if(!state.active){owl.talk?.(0);if(greetingScene&&api.director.read().id==='speaking')api.stop();greetingScene=false;}
  sync();
 }
 greeting=globalThis.VabesCharacterGreetings?.create({getHero:()=>hero,getLanguage:()=>document.documentElement.lang==='en'?'en':'ru',getAudioSource:(record,language)=>registry.greetingAudio?.clips?.[language]?.[record?.id]||'',onState:voiceState})||null;
 const running=()=>!dead&&style==='2d'&&!paused&&!reduce.matches&&!document.hidden&&visible;
 function clearThought(){clearTimeout(thoughtTimer);thoughtTimer=0;thought.hidden=true;}
 function reset(){greeting?.cancel();clearThought();api.configure({demo:true,ambient:false});api.stop();owl.talk?.(0);owl.setEmotion?.('calm');owl.style.transform='';lookUntil=0;}
 function naturalBadge(){if(!owl.svg||owl.svg.querySelector('[data-part="identity-badge"]'))return;const template=document.createElement('template');template.innerHTML=art.svg('01-vabes','site-atelier-natural');const badge=template.content.querySelector('[data-part="identity-badge"]');if(badge)owl.parts?.body?.append(badge.cloneNode(true));}
 function setArt(){api.setTheme('natural');api.setTheme(compat());naturalBadge();owl.draw(performance.now()/1000,.016,false);}
 function update(){
  atelier.dataset.hero=hero.id;atelier.dataset.style=style;
  $$('[data-hero]').forEach(b=>{b.setAttribute('aria-checked',String(b.dataset.hero===hero.id));const record=find(b.dataset.hero),image=b.querySelector('.team-thumb');if(record&&image){image.src=style==='3d-reference'?record.reference.master:record.art;image.dataset.thumbStyle=style;}});
  $$('[data-team-style]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.teamStyle===style)));
  $$('[data-team-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.teamView===view)));
  $('[data-atelier-title]').textContent=hero.nameEn;
  $('[data-team-meet-name]').textContent=hero.nameEn;$('[data-team-choice-name]').textContent=hero.nameEn;$('[data-team-save]').textContent=tr('Choose '+hero.nameEn,'Выбрать '+hero.nameEn);$('[data-team-meet-link]').textContent=tr('Meet '+hero.nameEn,'Познакомиться с '+hero.nameEn)+' ↓';owl.button?.setAttribute('aria-label',hero.nameEn);$('[data-atelier-detail]').textContent=ru?hero.roleRu:hero.roleEn;
  $('[data-team-role]').textContent=(hero.group==='reserve'?tr('Reserve','Резерв'):tr('Main team','Основной состав'))+' · '+(ru?hero.roleRu:hero.roleEn);
  $('[data-team-skills]').replaceChildren(...(ru?hero.skillsRu:hero.skillsEn).map(s=>{const i=document.createElement('i');i.textContent=s;return i;}));
  $('[data-team-rank]').textContent=(ru?hero.rankLabelRu:hero.rankLabelEn)||'';
  $('[data-team-story]').textContent=shown((ru?hero.storyRu:hero.storyEn)||'');$('[data-team-motto]').textContent=shown((ru?hero.mottoRu:hero.mottoEn)||'');$('[data-team-greeting-caption]').textContent=shown((ru?hero.greetingRu:hero.greetingEn)||'');
  const reference=style==='3d-reference',image=$('[data-team-reference]');owl.hidden=reference;image.hidden=!reference;$('[data-team-reference-views]').hidden=!reference;
  if(reference){image.src=hero.reference[view];image.alt=hero.nameEn+tr(' · 3D reference',' · 3D-референс');}else image.removeAttribute('src');
  $('[data-team-status]').textContent=reference?tr('3D reference','3D-референс'):tr('2D character','2D-персонаж');
  $('[data-team-motion-controls]').hidden=reference;$('[data-atelier-pause]').closest('.atelier-actions').hidden=reference;$('[data-team-save]').disabled=reference;
  $('[data-team-feedback]').textContent=reference?tr('The 3D appearance is a reference for now. Switch to 2D to choose a companion.','Объёмный образ пока доступен для просмотра. Для выбора спутника переключитесь в 2D.'):'';
  const caps=globalThis.VabesThemeArt.capabilities(compat());$('.atelier-perch').hidden=reference||caps?.feet===false;
  figure.dataset.theme=compat();sync();
 }
 function tick(now){frame=0;if(!running()){sync();return;}const dt=Math.min(.05,(now-last)/1000)||1/60;last=now;owl.talk?.(greeting?.read().active===true?Math.max(0,Math.sin(now*.009))*.3+Math.max(0,Math.sin(now*.017))*.12:0);if(now<lookUntil)owl.extPointer={x:0,y:-.85,at:now};owl.draw(now/1000,dt,true);frame=requestAnimationFrame(tick);}
 function sync(){if(dead)return;cancelAnimationFrame(frame);frame=0;cancelAnimationFrame(owl.raf);owl.raf=0;owl.moving=false;if(running()){last=performance.now();frame=requestAnimationFrame(tick);}else{owl.talk?.(0);owl.draw(performance.now()/1000,.016,false);}}
 function choose(next){if(!next)return;reset();api.setTheme('natural');hero=next;view='master';setArt();update();}
 $$('[data-hero]').forEach(b=>b.addEventListener('click',event=>{choose(find(b.dataset.hero));greeting?.speak(event);}));
 $$('[data-team-style]').forEach(b=>b.addEventListener('click',()=>{reset();style=b.dataset.teamStyle==='3d-reference'?'3d-reference':'2d';view='master';setArt();update();}));
 $$('[data-team-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.teamView==='turnaround'?'turnaround':'master';update();}));
 $$('[data-mood]').forEach(b=>b.addEventListener('click',()=>{if(style!=='2d')return;clearThought();owl.setEmotion(b.dataset.mood==='new-answer'?'happy':b.dataset.mood);$$('[data-mood]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('[data-atelier-detail]').textContent=ru?b.dataset.detailRu:b.dataset.detailEn;const scene={working:'working-write',thinking:'working-think',attention:'listening',happy:'celebrate','new-answer':'celebrate',resting:'nap'}[b.dataset.mood];if(scene&&!reduce.matches)api.play(scene,{intensity:.6});sync();}));
 $$('[data-activity]').forEach(b=>b.addEventListener('click',()=>{if(style!=='2d')return;clearThought();$$('[data-activity]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));owl.setEmotion(b.dataset.activityMood);thought.querySelector('img').src=b.querySelector('img').src;thought.querySelector('span').textContent=b.querySelector('span').textContent;thought.hidden=false;thoughtTimer=setTimeout(clearThought,4000);sync();}));
 $('[data-atelier-hop]').addEventListener('click',()=>{if(running())api.play('hop',{intensity:.65});});
 $('[data-atelier-look]').addEventListener('click',()=>{if(style==='2d'){lookUntil=performance.now()+2000;sync();}});
 figure.addEventListener('click',()=>{if(running())api.play('invite',{intensity:.5});});
 const pause=$('[data-atelier-pause]');pause.addEventListener('click',()=>{paused=!paused;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?tr('Resume','Продолжить'):tr('Pause','Пауза');sync();});
 $('[data-team-save]').addEventListener('click',()=>{if(style!=='2d')return;try{const value={schemaVersion:1,registryId:registry.registryId,registryVersion:registry.version,heroId:hero.id,skin:'2d',scope:'public-site-browser'};localStorage.setItem(key,JSON.stringify(value));stored=value;$('[data-team-feedback]').textContent=tr(hero.nameEn+' is saved for this browser.',hero.nameEn+' выбран для этого браузера.');}catch{$('[data-team-feedback]').textContent=tr('We could not save the choice. It will remain for this visit.','Не удалось запомнить выбор. Он останется на время просмотра.');}});
 $('[data-team-cancel]').addEventListener('click',()=>{style='2d';choose(find(stored?.heroId)||registry.characters[0]);$('[data-team-feedback]').textContent=tr('Returned to your saved site choice.','Возвращён сохранённый на сайте выбор.');});
 $('[data-team-greeting-replay]').addEventListener('click',event=>greeting?.speak(event));
 $('[data-team-greeting-mute]').addEventListener('click',()=>{if(!greeting)return;const next=!greeting.read().muted;greeting.setMuted(next);try{localStorage.setItem(voiceKey,String(next));}catch{}});
 const onVisibility=()=>{if(document.hidden)greeting?.cancel();sync();},onBlur=()=>greeting?.cancel(),onStorage=event=>{if(event.key===key||event.key===voiceKey)greeting?.cancel();};
 const languageObserver=new MutationObserver(()=>greeting?.cancel());languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting===true;sync();},{threshold:.01});observer.observe(figure);
 document.addEventListener('visibilitychange',onVisibility);globalThis.addEventListener('blur',onBlur);globalThis.addEventListener('storage',onStorage);reduce.addEventListener('change',sync);
 globalThis.addEventListener('pagehide',()=>{dead=true;cancelAnimationFrame(frame);frame=0;cancelAnimationFrame(owl.raf);owl.raf=0;clearThought();greeting?.destroy();observer.disconnect();languageObserver.disconnect();document.removeEventListener('visibilitychange',onVisibility);globalThis.removeEventListener('blur',onBlur);globalThis.removeEventListener('storage',onStorage);reduce.removeEventListener('change',sync);api.destroy();globalThis.VabesThemeArt=base;},{once:true});
 globalThis.VabesSiteTeamPreview=Object.freeze({get hero(){return hero.id;},get style(){return style;},get frame(){return frame;},get adapter(){return api;},get greeting(){return greeting?.read()||null;},selectHero:id=>choose(find(id))});
 let initialMute=false;try{initialMute=localStorage.getItem(voiceKey)==='true';}catch{}greeting?.setMuted(initialMute);
 setArt();update();
 };
})();
