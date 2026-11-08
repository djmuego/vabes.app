/* Dashboard companion: local appearance, native settings, and event reactions. */
(() => {
  'use strict';
  const owl=document.getElementById('brandOwl');
  if(!owl||!globalThis.VabesSounds)return;
  const audio=globalThis.VabesSounds,bridge='http://127.0.0.1:7091';
  const headerSlot=document.querySelector('.brand-perch');
  let homeSlot=null,section='header',presentation={owner:'header',nativeConnected:false,nativeConfirmed:false,nativeMode:null};
  owl.setAttribute('grounded','');
  const headerStyle=document.createElement('style');headerStyle.textContent='@media(max-width:899px){.bubble{left:-75px!important}}';owl.shadowRoot?.append(headerStyle);
  const clientId=globalThis.crypto?.randomUUID?.()||'tab-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const storage={get(key,fallback){try{return localStorage.getItem('vabes.owl.'+key)??fallback;}catch{return fallback;}},set(key,value){try{localStorage.setItem('vabes.owl.'+key,String(value));}catch{}}};
  const behaviors=['calm','balanced','active'];
  let behavior=storage.get('behavior','balanced'),pendingBehavior=false,pendingMotion=false,pendingWalk=false;
  if(!behaviors.includes(behavior))behavior='balanced';
  let opacity=Number(storage.get('opacity','1')),pendingOpacity=false,opacityDraft=null,volumeDraft=null;
  if(!Number.isFinite(opacity))opacity=1;opacity=Math.max(.45,Math.min(1,opacity));
  let attentionIdleSeconds=Number(storage.get('attentionIdleSeconds','60')),attentionRepeatSeconds=Number(storage.get('attentionRepeatSeconds','300')),attentionMaxCalls=Number(storage.get('attentionMaxCalls','3')),pendingAttention=false,pendingSound=false,hadDataConnection=false;
  const soundKinds=['event','attention','alert','success','flight'],soundBankIds=new Set(['owl','system'].flatMap(family=>soundKinds.map(role=>family+'-'+role)));
  let soundAssignments=Object.fromEntries(soundKinds.map(role=>[role,'owl-'+role])),flightSound=storage.get('flightSound','1')!=='0',flightSoundTimer=null,flightSoundGeneration=0,nativeFlightLease=false,flightLeaseUntil=0,lastFlightLeaseAt=-Infinity,flightLeaseChain=Promise.resolve();
  try{const saved=JSON.parse(storage.get('soundAssignments','{}'));for(const [role,id]of Object.entries(saved))if(soundKinds.includes(role)&&(soundBankIds.has(id)||id==='custom'))soundAssignments[role]=id;}catch{}
  const validIdle=value=>Number.isInteger(value)&&value>=30&&value<=600;
  const validRepeat=value=>Number.isInteger(value)&&(value===0||value>=60&&value<=3600);
  const validMaxCalls=value=>Number.isInteger(value)&&value>=0&&value<=10;
  if(!validIdle(attentionIdleSeconds))attentionIdleSeconds=60;if(!validRepeat(attentionRepeatSeconds))attentionRepeatSeconds=300;
  if(!validMaxCalls(attentionMaxCalls))attentionMaxCalls=3;
  let lang='ru',enabled=(()=>{try{return localStorage.getItem('tb6.bell')==='1';}catch{return false;}})(),volume=Number(storage.get('volume','.5'));
  if(!Number.isFinite(volume))volume=.5;
  let bridgeState=null,bridgeAt=0,heartbeatBusy=false,lastData=null,baseline=false,lastReleases=0,knownAlerts=new Set(),knownDecisions=new Set();
  let lastNotice='',pendingSettings=false,comicTimer,occurrence=0,flightBaseline=false,lastFlightAt=null,comicSticky=false,waitingAckKey,inAppFlight=null,flightAudioCtrl=null,flightWingPlayedThisFlight=false,flightSoundStopTimer=null;
  const owlAudioApi=()=>globalThis.VabesOwlAudio||null;
  const flightAudioController=()=>{const api=owlAudioApi();if(!api)return null;if(!flightAudioCtrl)flightAudioCtrl=api.createFlightAudioController();return flightAudioCtrl;};
  const owlPresenceInputs=()=>{const api=owlAudioApi();let schedule;try{schedule=JSON.parse(storage.get('quietSchedule','null'));if(schedule===null)schedule=undefined;}catch{schedule=undefined;}return {mode:api?api.migratePresenceMode(storage.get('presenceMode','on')):'on',schedule:api?api.migrateQuietSchedule(schedule):undefined,baseChannels:{voice:true,text:true,thought:false,sound:true}};};
  const passiveIncidents=new Map(),importantIncidents=new Map(),decisionIncidents=new Map();
  const comic=document.createElement('div');comic.className='owl-event-comic';comic.hidden=true;comic.setAttribute('data-user-content','');comic.setAttribute('role','status');
  comic.innerHTML='<p></p><button class="owl-comic-close" type="button" aria-label="Закрыть">×</button><div class="owl-comic-actions" hidden><button type="button" data-owl-action="wave"></button><button type="button" data-owl-action="flight"></button></div>';
  document.querySelector('.brand-perch').append(comic);
  comic.querySelector('.owl-comic-close').onclick=event=>{event.stopPropagation();reassure();comic.hidden=true;comicSticky=false;clearTimeout(comicTimer);owl.setWaiting?.(false);owl.acknowledge();};
  const nativeAvailable=()=>!!bridgeState&&Date.now()-bridgeAt<10000;
  const t=(ru,en)=>lang==='en'?en:ru;
  audio.setEnabled(enabled);audio.setVolume(volume);audio.setAssignments?.(soundAssignments);
  const panel=document.createElement('section');panel.id='owlSettings';panel.className='owl-settings';panel.hidden=true;panel.setAttribute('aria-labelledby','owlSettingsTitle');panel.setAttribute('data-user-content','');
  panel.innerHTML=`<div class="owl-settings-head"><b id="owlSettingsTitle"></b><button type="button" id="owlSettingsClose" aria-label="Закрыть">×</button></div><p id="owlBridgeStatus" class="owl-settings-status"></p><label class="owl-setting-row" for="owlBehavior"><span id="owlBehaviorLabel"></span><select id="owlBehavior"><option value="calm"></option><option value="balanced"></option><option value="active"></option></select></label><p id="owlBehaviorHint" class="owl-settings-hint"></p><label class="owl-setting-row" for="owlOpacity"><span id="owlOpacityLabel"></span><output id="owlOpacityValue"></output></label><input id="owlOpacity" type="range" min="45" max="100" step="5"><p id="owlAppearanceHint" class="owl-settings-hint"></p><label class="owl-setting-row"><span id="owlSoundLabel"></span><input id="owlSoundEnabled" type="checkbox"></label><label class="owl-setting-row" for="owlSoundVolume"><span id="owlVolumeLabel"></span><output id="owlVolumeValue"></output></label><input id="owlSoundVolume" type="range" min="0" max="100" step="5"><div class="owl-preview-label" id="owlPreviewLabel"></div><div class="owl-previews"><button type="button" data-owl-sound="event"></button><button type="button" data-owl-sound="attention"></button><button type="button" data-owl-sound="alert"></button></div><p id="owlSoundHint" class="owl-settings-hint"></p><p id="owlPreviewFeedback" class="owl-settings-hint" role="status"></p>`;
  document.body.append(panel);
  const el=id=>document.getElementById(id);
  function broadcast(){
    const build=globalThis.VabesLiveSpeechVolume?.buildAudioSettingDetail;
    const detail=build?build({enabled,volume,volumeDraft}):{enabled,volume:volumeDraft??volume};
    document.dispatchEvent(new CustomEvent('vabes-audio-setting',{detail}));
  }
  function applyHeaderMotion(){const value=presentation.owner==='header'&&motionPreference()&&behavior!=='calm'?'on':'off';if(behavior==='active'&&presentation.owner==='header')owl.removeAttribute('event-only');else owl.setAttribute('event-only','');if(owl.getAttribute('motion')!==value)owl.setAttribute('motion',value);}
  // W87: moving between Home (owl in the centre) and other pages (owl on the menu perch) is one continuous flight, never a jump.
  let transit=null,lastHomeRect=null,homeRectRaf=0;const presentationBootAt=performance.now();
  function rememberHomeRect(){if(presentation.owner!=='home'||owl.hidden||transit)return;const r=owl.getBoundingClientRect();if(r.width>8&&r.height>8)lastHomeRect={left:r.left,top:r.top,width:r.width,height:r.height};}
  const queueHomeRect=()=>{cancelAnimationFrame(homeRectRaf);homeRectRaf=requestAnimationFrame(rememberHomeRect);};addEventListener('resize',queueHomeRect,{passive:true});addEventListener('scroll',queueHomeRect,{passive:true,capture:true});
  let userNavAt=-1e9;const markNav=()=>{userNavAt=performance.now();};document.addEventListener('click',markNav,{capture:true,passive:true});document.addEventListener('keydown',markNav,{capture:true,passive:true});addEventListener('hashchange',markNav);
  function transitAllowed(){return performance.now()-presentationBootAt>1500&&performance.now()-userNavAt<1500&&document.visibilityState==='visible'&&behavior!=='calm'&&motionPreference()&&!owl.reduced?.matches&&!nativeAvailable();}
  function endTransit(){const tr=transit;if(!tr)return;transit=null;cancelAnimationFrame(tr.raf);clearTimeout(tr.safety);tr.portal?.remove();owl.style.visibility='';try{audio.setFlightPlaying?.(false);}catch{}}
  function startTransit(from,toOwner){
    const current=transit?.avatar?.getBoundingClientRect?.();if(transit)endTransit();
    const start=current&&current.width>8?current:from;if(!start||start.width<8)return;
    owl.style.visibility='hidden';const tr=transit={raf:0,portal:null,avatar:null,safety:setTimeout(endTransit,4000)};
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(transit!==tr)return;const end=owl.getBoundingClientRect();if(end.width<8||owl.hidden){endTransit();return;}
      const portal=tr.portal=document.createElement('div');portal.className='owl-transit';portal.setAttribute('aria-hidden','true');Object.assign(portal.style,{position:'fixed',inset:'0',pointerEvents:'none',zIndex:'110',background:'transparent'});
      const S=Math.round(Math.max(72,Math.min(320,Math.max(start.width,end.width)))),avatar=tr.avatar=document.createElement('vabes-owl');
      for(const [k,v] of [['lang',lang],['size',String(S)],['motion','on'],['sound','off'],['grounded',''],['aria-hidden','true']])avatar.setAttribute(k,v);
      Object.assign(avatar.style,{position:'absolute',left:'0',top:'0',width:S+'px',height:S+'px',margin:'0',transformOrigin:'50% 50%',willChange:'transform',opacity:owl.style.opacity||'',transform:`translate3d(${(start.left+start.width/2-S/2).toFixed(2)}px,${(start.top+start.height/2-S/2).toFixed(2)}px,0) scale(${(start.width/S).toFixed(4)})`});
      portal.append(avatar);document.body.append(portal);
      try{avatar.setStatus(owl.state||{});if(owl.mood)avatar.setEmotion(owl.mood);avatar.setFlight(0);avatar.pulse(8);avatar.button.tabIndex=-1;}catch{}
      if(flightSound&&enabled&&(volumeDraft??volume)>0)try{void audio.setFlightPlaying?.(true);}catch{}
      const toHeader=toOwner==='header',dur=toHeader?1300:1200,t0=performance.now(),A={x:start.left+start.width/2,y:start.top+start.height/2,w:start.width},B={x:end.left+end.width/2,y:end.top+end.height/2,w:end.width};
      const dx=B.x-A.x,dy=B.y-A.y,dist=Math.hypot(dx,dy),lift=Math.min(150,40+dist*.14),P1=toHeader?{x:A.x+dx*.1,y:A.y-lift}:{x:A.x+dx*.3,y:A.y+Math.max(40,dy*.25)},P2=toHeader?{x:B.x-dx*.28,y:B.y+Math.min(140,Math.max(50,Math.abs(dy)*.3))}:{x:B.x-dx*.18,y:B.y-Math.min(120,lift*.7)};
      const bez=(a,b,c,d,u)=>{const v=1-u;return v*v*v*a+3*v*v*u*b+3*v*u*u*c+u*u*u*d;};let prevX=A.x,bank=0,prev=t0;
      const frame=now=>{if(transit!==tr)return;const u=Math.min(1,(now-t0)/dur),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,x=bez(A.x,P1.x,P2.x,B.x,e),y=bez(A.y,P1.y,P2.y,B.y,e),grow=u*u*(3-2*u),w=A.w+(B.w-A.w)*grow,k=w/S,dt=Math.max(1,now-prev);prev=now;
        const vx=(x-prevX)/dt*16;prevX=x;bank+=(Math.max(-14,Math.min(14,vx*1.1))-bank)*.25;const flap=u<.07?u/.07:u>.84?Math.max(0,(1-u)/.16):1;
        try{avatar.setFlight(.96*flap);}catch{}
        avatar.style.transform=`translate3d(${(x-S/2).toFixed(2)}px,${(y-S/2).toFixed(2)}px,0) scale(${k.toFixed(4)}) rotate(${(bank*flap).toFixed(2)}deg)`;
        if(u>=1){endTransit();if(presentation.owner==='header'){owl.wave?.();}return;}
        tr.raf=requestAnimationFrame(frame);};
      tr.raf=requestAnimationFrame(frame);
    }));
  }
  let presentationDomKey='';
  function computePresentationOwner(){
    const state=nativeAvailable()?bridgeState:null,mode=state?.mode;
    const known=!!state&&(typeof state.visible==='boolean'||mode==='hidden'||state.flightFlying===true||['auto','desktop'].includes(mode)&&typeof state.docked==='boolean');
    const external=!!state&&(state.visible===true||state.flightFlying===true||['auto','desktop'].includes(mode)&&state.docked===false&&state.visible!==false);
    return mode==='hidden'?'hidden':state&&!known?'unknown':external?'native':section==='home'&&homeSlot?.isConnected?'home':'header';
  }
  function syncPresentation(force=false){
    const state=nativeAvailable()?bridgeState:null,mode=state?.mode;
    const owner=computePresentationOwner();
    const target=owner==='home'?homeSlot:headerSlot;
    const size=owner==='home'?'320':'72';
  const owlHidden=['native','hidden','unknown'].includes(owner);
    const domKey=owner+'|'+(target?.id||'')+'|'+size+'|'+owlHidden+'|'+(owner==='header');
    if(!force&&!transit&&domKey===presentationDomKey&&owl.parentElement===target&&(comic.parentElement===target)&&headerSlot.hidden===(owner!=='header')){presentation={owner,nativeConnected:!!state,nativeConfirmed:!!state&&(typeof state.visible==='boolean'||mode==='hidden'||state.flightFlying===true||['auto','desktop'].includes(mode)&&typeof state.docked==='boolean'),nativeMode:state?mode||null:null};if(document.body.getAttribute('data-vabes-owl-owner')!==owner)document.body.setAttribute('data-vabes-owl-owner',owner);applyHeaderMotion();return;}
    presentationDomKey=domKey;
    const known=!!state&&(typeof state.visible==='boolean'||mode==='hidden'||state.flightFlying===true||['auto','desktop'].includes(mode)&&typeof state.docked==='boolean');
    const previous=presentation.owner;
    let transitFrom=null;if(previous!==owner&&['home','header'].includes(previous)&&['home','header'].includes(owner)&&transitAllowed()){const r=owl.getBoundingClientRect();transitFrom=r.width>8?{left:r.left,top:r.top,width:r.width,height:r.height}:previous==='home'?lastHomeRect:null;}
    presentation={owner,nativeConnected:!!state,nativeConfirmed:known,nativeMode:state?mode||null:null};
    if(owner!=='header'&&inAppFlight)cancelDashboardFlight();
    if(owl.parentElement!==target){if(typeof target.moveBefore==='function'&&owl.isConnected)target.moveBefore(owl,null);else target.appendChild(owl);}
    if(comic.parentElement!==target)target.appendChild(comic);
    owl.classList.toggle('vfh-owl',owner==='home');if(owl.getAttribute('size')!==size)owl.setAttribute('size',size);
    if(owner==='header'){owl.style.removeProperty('transform');owl.style.removeProperty('--vfh-hop');owl.style.removeProperty('width');owl.style.removeProperty('height');}
    owl.hidden=['native','hidden','unknown'].includes(owner);owl.style.visibility=transit?'hidden':'';if(owl.hidden&&transit)endTransit();owl.button.tabIndex=owl.hidden?-1:0;
    if(owl.hidden){owl.setAttribute('aria-hidden','true');comic.hidden=true;}else owl.removeAttribute('aria-hidden');
    headerSlot.hidden=owner!=='header';
    document.body.setAttribute('data-vabes-owl-owner',owner);applyHeaderMotion();
    document.dispatchEvent(new CustomEvent('vabes-owl-presentation',{detail:{...presentation}}));
    if(transitFrom&&!owl.hidden)startTransit(transitFrom,owner);if(owner==='home'){queueHomeRect();setTimeout(rememberHomeRect,700);}
    if(previous!==owner&&owner==='header')owl.setStatus(lastData?{connected:true,working:Number(lastData.summary?.working)||0,decisions:classifyNotifications(lastData).decisions.length}:null);
  }
  function motionPreference(){try{return localStorage.getItem('tb6.owlMotion')!=='0';}catch{return true;}}
  function receiveMotion(value){try{localStorage.setItem('tb6.owlMotion',String(value===false?0:1));}catch{}applyHeaderMotion();}
  function broadcastMotion(){document.dispatchEvent(new CustomEvent('vabes-owl-motion',{detail:{motion:motionPreference(),pending:pendingMotion}}));}
  function broadcastBehavior(){document.dispatchEvent(new CustomEvent('vabes-owl-behavior',{detail:{behavior,pending:pendingBehavior}}));}
  function receiveBehavior(value){const next=behaviors.includes(value)?value:'balanced';if(next!==behavior){owl.acknowledge();behavior=next;}storage.set('behavior',behavior);applyHeaderMotion();}
  function validOpacity(value){return typeof value==='number'&&Number.isFinite(value)&&value>=.45&&value<=1;}
  function renderOpacity(value){if(inAppFlight){inAppFlight.perchOpacity=String(value);inAppFlight.avatar.style.opacity=String(value);owl.style.opacity='0';}else owl.style.opacity=String(value);}
  function previewOpacity(value){if(!validOpacity(value))throw new TypeError('Owl opacity must be between 0.45 and 1');opacityDraft=value;renderOpacity(value);}
  function broadcastOpacity(){document.dispatchEvent(new CustomEvent('vabes-owl-opacity',{detail:{opacity,pending:pendingOpacity}}));}
  function receiveOpacity(value){opacity=validOpacity(value)?value:1;storage.set('opacity',opacity);renderOpacity(opacity);}
  function broadcastAttention(){document.dispatchEvent(new CustomEvent('vabes-owl-attention',{detail:{attentionIdleSeconds,attentionRepeatSeconds,attentionMaxCalls,pending:pendingAttention}}));}
  function soundBank(){const source=bridgeState?.soundBank?.entries||globalThis.VabesSoundCatalog?.entries;if(Array.isArray(source))return source.filter(item=>soundBankIds.has(item.id));return ['owl','system'].flatMap(family=>soundKinds.map(role=>({id:family+'-'+role,family,role,name:{ru:(family==='owl'?'Сова':'Система')+' · '+({event:'Событие',attention:'Нужен человек',alert:'Проблема',success:'Готово',flight:'Полёт'}[role]),en:(family==='owl'?'Owl':'System')+' · '+role}})));}
  function currentSoundTheme(){return ['owl','system'].find(family=>soundKinds.every(role=>soundAssignments[role]===family+'-'+role))||'mixed';}
  function receiveSoundOptions(state){if(state.soundAssignments&&typeof state.soundAssignments==='object')for(const role of soundKinds){const id=state.soundAssignments[role];if(soundBankIds.has(id)||id==='custom')soundAssignments[role]=id;}if(typeof state.flightSound==='boolean')flightSound=state.flightSound;storage.set('soundAssignments',JSON.stringify(soundAssignments));storage.set('flightSound',flightSound?'1':'0');audio.setAssignments?.(soundAssignments);}
  function previewVolume(value){if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)throw new TypeError('Volume must be between 0 and 1');volumeDraft=value;audio.setVolume(value);broadcast();}
  function receiveAttention(state){attentionIdleSeconds=validIdle(state.attentionIdleSeconds)?state.attentionIdleSeconds:60;attentionRepeatSeconds=validRepeat(state.attentionRepeatSeconds)?state.attentionRepeatSeconds:300;attentionMaxCalls=validMaxCalls(state.attentionMaxCalls)?state.attentionMaxCalls:3;storage.set('attentionIdleSeconds',attentionIdleSeconds);storage.set('attentionRepeatSeconds',attentionRepeatSeconds);storage.set('attentionMaxCalls',attentionMaxCalls);}
  function applyNativeMood(){if(presentation.owner==='home'||!nativeAvailable()||!bridgeState.attentionBored||!lastData)return;const current=classifyNotifications(lastData);if(current.decisions.length&&!current.important.length)owl.setEmotion('bored');}
  function reassure(){cancelDashboardFlight();if(!nativeAvailable()||!bridgeState.attentionBored&&!bridgeState.attentionWaiting)return;waitingAckKey=bridgeState.attentionCallAt??0;bridgeState.attentionBored=false;bridgeState.attentionWaiting=false;comicSticky=false;clearTimeout(comicTimer);comic.hidden=true;owl.setWaiting?.(false);const current=classifyNotifications(lastData);owl.setStatus({connected:!!lastData,working:Number(lastData?.summary?.working)||0,decisions:current.decisions.length,alerts:current.important.length,warnings:0,bored:false});void request('/acknowledge',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).catch(()=>{});}
  function syncAttentionWaiting(){
    const state=nativeAvailable()?bridgeState:null,key=state?.attentionCallAt??0,current=classifyNotifications(lastData),issue=current.important[0]?.item,question=current.decisions[0],needsHuman=!!issue||!!question;
    const waiting=!inAppFlight&&!!state&&state.mode!=='hidden'&&state.flightFlying!==true&&state.attentionWaiting===true&&needsHuman&&waitingAckKey!==key;if(presentation.owner!=='home')owl.setWaiting?.(waiting);
    if(waiting){const reason=String(issue?.text||question?.what||t('Нужна помощь с зависшим циклом.','A stuck cycle needs your help.'));if(document.visibilityState==='visible')showComic(t('Нужен твой ответ. ','Your attention is needed. ')+reason,false,true);}
    else if(comicSticky){comicSticky=false;comic.hidden=true;clearTimeout(comicTimer);}
  }
  function labels(){
    owl.setAttribute('lang',lang);
    comic.querySelector('[data-owl-action="wave"]').textContent=t('Помахать','Wave');
    comic.querySelector('[data-owl-action="wave"]').title=t('Попросить сову коротко помахать крылом','Ask the owl for a short wave');
    comic.querySelector('[data-owl-action="flight"]').textContent=t('Облёт','Flight');
    comic.querySelector('[data-owl-action="flight"]').title=t('Проверить циклы и предложить восстановление упавших или зависших. Выключенные вручную и HOLD сохраняются.','Check cycles and offer recovery for crashed or stuck ones. Manually stopped and HOLD cycles stay unchanged.');
    el('owlSettingsTitle').textContent=t('Vabes · звуки и сова','Vabes · sounds and owl');
    el('owlSettingsClose').setAttribute('aria-label',t('Закрыть настройки','Close settings'));
    el('owlBehaviorLabel').textContent=t('Поведение совы','Owl behavior');
    const behaviorNames={calm:t('Спокойный','Calm'),balanced:t('Заметный','Balanced'),active:t('Активный','Active')};
    for(const value of behaviors)el('owlBehavior').querySelector('option[value="'+value+'"]').textContent=behaviorNames[value];
    el('owlBehavior').value=behavior;el('owlBehavior').disabled=pendingBehavior;
    const shownOpacity=opacityDraft??opacity,shownVolume=volumeDraft??volume;
    el('owlOpacityLabel').textContent=t('Непрозрачность совы','Owl opacity');el('owlOpacity').value=Math.round(shownOpacity*100);el('owlOpacity').disabled=pendingOpacity;el('owlOpacityValue').textContent=Math.round(shownOpacity*100)+'%';
    el('owlAppearanceHint').textContent=t('Только сова становится прозрачнее. Облачко и настройки остаются читаемыми. Настольная сова всегда поверх обычных окон.','Only the owl becomes more transparent. Messages and settings stay readable. The desktop owl stays above ordinary windows.');
    el('owlBehaviorHint').textContent=behavior==='calm'?t('Без движений на события. Облачка и включённые звуки сохраняются.','No event movement. Comic messages and enabled sounds remain.'):behavior==='active'?t('Важный вопрос — плавный круг внутри табло. На рабочем столе сова зовёт при бездействии. Она не запускает задачи.','An important question gets a smooth circle inside the dashboard. Desktop calls wait for inactivity. No tasks are started.'):t('Мягкие движения и плавный круг внутри табло при новом важном вопросе. Без звуков в покое.','Gentle movement and a smooth dashboard circle for a new important question. No idle sounds.');
    el('owlSoundLabel').textContent=t('Звуки событий','Event sounds');el('owlVolumeLabel').textContent=t('Громкость','Volume');
    el('owlPreviewLabel').textContent=t('Прослушать образцы','Preview sounds');
    const names={event:t('Событие','Event'),attention:t('Нужен человек','Needs you'),alert:t('Проблема','Problem')};
    panel.querySelectorAll('[data-owl-sound]').forEach(b=>{b.textContent=names[b.dataset.owlSound];b.disabled=pendingSound||!enabled||volume===0;});
    el('owlSoundEnabled').checked=enabled;el('owlSoundEnabled').disabled=pendingSettings;el('owlSoundVolume').value=Math.round(shownVolume*100);el('owlSoundVolume').disabled=pendingSettings;el('owlVolumeValue').textContent=Math.round(shownVolume*100)+'%';
    el('owlSoundHint').textContent=t('Без фоновых звуков. Повторы зова ограничены настройками внимания. Свои WAV и интервалы — в разделе «Настройки».','No idle sounds. Attention settings limit repeated calls. Custom WAV files and intervals are in Settings.');
    el('owlBridgeStatus').textContent=nativeAvailable()?(bridgeState.mode==='hidden'?t('Сова скрыта вручную. Автовозврат и звуки отключены в виджете.','Owl manually hidden. Automatic return and widget sounds are disabled.'):bridgeState.mode==='desktop'?t('Windows-виджет закреплён на рабочем столе. Автопосадка включается в его меню.','Windows owl is pinned to the desktop. Enable automatic docking from its menu.'):t('Связь с Windows-совой есть. Сворачивай табло — она появится внизу справа.','Windows owl connected. Minimize the dashboard and she will appear at the bottom right.')):t('Windows-виджет не подключён. Сова в шапке работает; звуки браузера доступны после нажатия.','Windows widget is not connected. The header owl works; browser audio unlocks after a click.');
    const bell=el('bell');if(bell){bell.classList.remove('on');bell.setAttribute('aria-label',t('Уведомления','Notifications'));bell.title=t('Уведомления и события','Notifications and events');}
    const soundBtn=el('headerSoundToggle');if(soundBtn){soundBtn.classList.toggle('on',enabled);}
  }
  async function request(path,options={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1500);
    try{const response=await fetch(bridge+path,{...options,signal:controller.signal,cache:'no-store',credentials:'omit'});if(!response.ok)throw new Error('Bridge unavailable');return await response.json();}finally{clearTimeout(timer);}
  }
  async function heartbeat(){
    if(heartbeatBusy)return;heartbeatBusy=true;
    try{
      const state=await request('/status');if(state.app!=='VabesOwl')throw new Error('Unexpected bridge');
      bridgeState=state;bridgeAt=Date.now();
      if(!pendingBehavior){receiveBehavior(state.behavior);broadcastBehavior();}
      if(!pendingMotion){receiveMotion(state.motion);broadcastMotion();}
      if(!pendingOpacity&&opacityDraft===null){receiveOpacity(state.opacity);broadcastOpacity();}
      if(!pendingAttention)receiveAttention(state);broadcastAttention();applyNativeMood();
      const pollSound=globalThis.VabesLiveSpeechVolume?.shouldApplyPolledSoundVolume;
      if((pollSound?pollSound({volumeDraft,pendingSettings}):!pendingSettings&&volumeDraft===null)){receiveSoundOptions(state);enabled=!!state.sound;volume=Math.max(0,Math.min(1,Number(state.volume)||0));audio.setEnabled(enabled);audio.setVolume(volume);storage.set('volume',volume);broadcast();syncFlightSound();}
      const presence=await request('/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId,visible:document.visibilityState==='visible'})});if(presence.app!=='VabesOwl')throw new Error('Unexpected bridge presence');bridgeState=presence;bridgeAt=Date.now();
    }catch{bridgeState=null;}finally{heartbeatBusy=false;syncNativeFlight();syncAttentionWaiting();if(!panel.hidden)labels();}
  }
  async function setSoundOptions(values){
    if(!values||typeof values!=='object'||Array.isArray(values)||!Object.keys(values).length||Object.keys(values).some(key=>!['sound','volume','soundAssignments','soundTheme','flightSound'].includes(key)))throw new TypeError('Unsupported sound settings');
    if('sound'in values&&typeof values.sound!=='boolean'||'flightSound'in values&&typeof values.flightSound!=='boolean'||'volume'in values&&(typeof values.volume!=='number'||!Number.isFinite(values.volume)||values.volume<0||values.volume>1)||'soundTheme'in values&&!['owl','system'].includes(values.soundTheme))throw new TypeError('Invalid sound setting value');
    if('soundAssignments'in values&&(!values.soundAssignments||typeof values.soundAssignments!=='object'||Array.isArray(values.soundAssignments)||!Object.keys(values.soundAssignments).length||Object.entries(values.soundAssignments).some(([role,id])=>!soundKinds.includes(role)||!soundBankIds.has(id)&&!(id==='custom'&&bridgeState?.customSounds?.[role]))))throw new TypeError('Unsupported sound assignment');
    if(pendingSettings)return false;pendingSettings=true;
    if('sound'in values)enabled=values.sound;if('volume'in values)volume=values.volume;if(values.soundTheme)soundAssignments=Object.fromEntries(soundKinds.map(role=>[role,values.soundTheme+'-'+role]));if(values.soundAssignments)Object.assign(soundAssignments,values.soundAssignments);if('flightSound'in values)flightSound=values.flightSound;
    receiveSoundOptions({soundAssignments,flightSound});audio.setEnabled(enabled);audio.setVolume(volumeDraft??volume);storage.set('volume',volume);broadcast();labels();syncFlightSound();
    try{if(nativeAvailable())await request('/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});return true;}catch{bridgeState=null;return false;}finally{pendingSettings=false;volumeDraft=null;broadcast();labels();}
  }
  async function setSettings(){return setSoundOptions({sound:enabled,volume:volumeDraft??volume});}
  async function setBehavior(value){
    if(!behaviors.includes(value))throw new TypeError('Unsupported owl behavior');
    if(pendingBehavior)return false;
    receiveBehavior(value);pendingBehavior=true;broadcastBehavior();labels();
    try{if(nativeAvailable())await request('/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({behavior:value})});return true;}
    catch{bridgeState=null;return false;}
    finally{pendingBehavior=false;broadcastBehavior();labels();}
  }
  async function setOpacity(value){
    if(!validOpacity(value))throw new TypeError('Owl opacity must be between 0.45 and 1');
    if(pendingOpacity)return false;
    opacityDraft=value;receiveOpacity(value);pendingOpacity=true;broadcastOpacity();labels();
    try{if(nativeAvailable())await request('/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({opacity:value})});return true;}
    catch{bridgeState=null;return false;}
    finally{pendingOpacity=false;opacityDraft=null;broadcastOpacity();labels();}
  }
  async function setMotion(value){
    if(typeof value!=='boolean')throw new TypeError('Owl motion must be boolean');
    if(pendingMotion)return false;receiveMotion(value);pendingMotion=true;broadcastMotion();
    try{if(nativeAvailable())await request('/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({motion:value})});return true;}
    catch{bridgeState=null;return false;}finally{pendingMotion=false;broadcastMotion();}
  }
  async function setIdleWalk(values){
    if(!values||typeof values!=='object'||Array.isArray(values)||!Object.keys(values).length||Object.keys(values).some(key=>!['idleWalk','idleWalkDistance'].includes(key))||('idleWalk'in values&&typeof values.idleWalk!=='boolean')||('idleWalkDistance'in values&&(!Number.isInteger(values.idleWalkDistance)||values.idleWalkDistance<5||values.idleWalkDistance>24)))throw new TypeError('Invalid idle walk settings');
    if(pendingWalk||!nativeAvailable()||typeof bridgeState.idleWalk!=='boolean')return false;
    pendingWalk=true;broadcastMotion();
    try{await request('/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});bridgeState={...bridgeState,...values};return true;}
    catch{return false;}finally{pendingWalk=false;broadcastMotion();}
  }
  async function setAttention(values){
    if(!values||!validIdle(values.attentionIdleSeconds)||!validRepeat(values.attentionRepeatSeconds)||!validMaxCalls(values.attentionMaxCalls))throw new TypeError('Attention idle must be 30..600 seconds; repeat must be 0 or 60..3600 seconds; maximum calls must be 0..10');
    if(pendingAttention)return false;receiveAttention(values);pendingAttention=true;broadcastAttention();
    try{if(nativeAvailable())await request('/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({attentionIdleSeconds,attentionRepeatSeconds,attentionMaxCalls})});return true;}
    catch{bridgeState=null;return false;}finally{pendingAttention=false;broadcastAttention();}
  }
  async function soundAction(action,kind){
    if(!['import','reset','preview'].includes(action)||!soundKinds.includes(kind))throw new TypeError('Unsupported sound action');
    if(pendingSound)return false;
    if(action==='preview'&&globalThis.VabesAudioEngine&&soundAssignments[kind]!=='custom'){await audio.unlock();return audio.play(kind,{preview:true});}
    if(action==='preview'&&(!enabled||volume<=0))return false;
    if(!nativeAvailable()){if(action==='preview'){await audio.unlock();return audio.play(kind,{preview:true});}return false;}
    pendingSound=true;broadcastAttention();
    try{await request('/sounds/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind})});return true;}
    catch{return false;}finally{pendingSound=false;broadcastAttention();}
  }
  function showSettings(){labels();panel.hidden=false;void audio.unlock();el('owlSettingsClose').focus();}
  function closeSettings(){panel.hidden=true;}
  el('owlSettingsClose').onclick=closeSettings;
  el('owlBehavior').onchange=e=>void setBehavior(e.target.value);
  el('owlOpacity').oninput=e=>{const value=Number(e.target.value)/100;previewOpacity(value);el('owlOpacityValue').textContent=Math.round(value*100)+'%';};
  el('owlOpacity').onchange=e=>void setOpacity(Number(e.target.value)/100);
  el('owlSoundEnabled').onchange=e=>{enabled=e.target.checked;void audio.unlock();void setSettings();};
  el('owlSoundVolume').oninput=e=>{previewVolume(Number(e.target.value)/100);el('owlVolumeValue').textContent=Math.round(volumeDraft*100)+'%';};
  el('owlSoundVolume').onchange=()=>void setSettings();
  panel.querySelectorAll('[data-owl-sound]').forEach(button=>button.onclick=async()=>{
    const played=await soundAction('preview',button.dataset.owlSound);
    el('owlPreviewFeedback').textContent=played?(nativeAvailable()?t('Запрос на прослушивание передан Windows-сове.','Preview requested from the Windows owl.'):t('Образец воспроизведён.','Preview played.')):!enabled?t('Включи звуки, чтобы прослушать образец.','Enable sounds to hear a preview.'):volume===0?t('Увеличь громкость выше нуля.','Raise the volume above zero.'):t('Нажми ещё раз после окончания текущего образца.','Try again after the current preview ends.');
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){closeSettings();e.stopPropagation();}});
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!e.target.closest('#headerSoundToggle')&&!e.target.closest('[data-settings-action="owl-sound-controls"]'))closeSettings();});
  document.addEventListener('pointerdown',()=>void audio.unlock(),{capture:true});
  document.addEventListener('keydown',()=>void audio.unlock(),{capture:true});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reassure();else cancelDashboardFlight();void heartbeat();});
  addEventListener('resize',cancelDashboardFlight);addEventListener('scroll',cancelDashboardFlight,{passive:true});globalThis.visualViewport?.addEventListener?.('resize',cancelDashboardFlight);globalThis.visualViewport?.addEventListener?.('scroll',cancelDashboardFlight);
  addEventListener('pagehide',()=>{cancelDashboardFlight();void fetch(bridge+'/sounds/flight',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId,playing:false,leaseMs:1000}),keepalive:true,credentials:'omit'}).catch(()=>{});void fetch(bridge+'/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId,visible:false}),keepalive:true,credentials:'omit'}).catch(()=>{});});
  // Resource waiting is informational; unexpected failures and owner questions are actionable.
  function normalized(value){return String(value||'').toLowerCase().replace(/\d+(?:[.,]\d+)*/g,'#').replace(/\s+/g,' ').trim();}
  function decisionKey(item,index){return [String(item.key||item.project||''),String(item.id??item.what??index),String(item.since||'')].join('|');}
  function protectedLane(lane){return !!lane&&(['off','stopping','hold'].includes(lane.power)||['hold','cap'].includes(lane.state)||lane.pendingRestart===true);}
  function resourceKind(text){return /\b(?:ram|memory)\b|памят|оператив/i.test(text)?'memory':/\bdisk\b|диск/i.test(text)?'disk':/\bslots?\b|слот|machine busy|машина занята/i.test(text)?'slot':/\bcpu\b|процессор/i.test(text)?'cpu':/\bquotas?\b|квот|дневн.{0,14}лимит|cap reached/i.test(text)?'quota':/ресурс|resource/i.test(text)?'resource':null;}
  function explicitResourceWait(text){return /machine busy|машина занята|waiting.{0,25}(slot|memory|ram|resource)|жд[еёу]т.{0,30}(слот|памят|ресурс)|ожида.{0,25}(слот|памят|ресурс)|тяж[её]лые задачи ждут/i.test(text);}
  function classifyNotifications(data){
    const decisions=(data?.decisions||[]).filter(item=>!item.answered),important=[],passive=[],lanes=data?.lanes||[],redLanes=new Set();
    const add=(item,lane)=>{
      if(item.level==='red'&&lane)redLanes.add(String(lane.n));if(protectedLane(lane)||item.level==='gray')return;
      const text=String(item.text||''),entity=lane||item.n!=null?'lane:'+String(lane?.n??item.n):'entity:'+normalized(item.who||'computer'),action=String(item.action||'');
      const duplicate=action==='dedupe'||/duplicates?|лишние копии|одновременно|запущен.{0,12}раза/i.test(text),kind=resourceKind(text),wait=explicitResourceWait(text);
      let cause=null;if(item.kind==='provider-limit'||lane?.state==='provider-limit'){passive.push({key:entity+':provider-limit',item});return;}if(item.level==='red'&&duplicate)cause='duplicate';
      else if(wait){passive.push({key:entity+':'+(kind||'wait'),item});return;}
      else if(item.level==='red'&&(lane?.power==='down'||lane?.state==='stuck'||action==='restart'||action==='start'))cause=lane?.power==='down'?'down':lane?.state==='stuck'?'stuck':action;
      else if(item.level==='red'&&/fatal|crash|terminated|out of memory|ошибка запуска|без отч[её]та|упал|авар/i.test(text))cause='log:'+normalized(text);
      else if(kind){passive.push({key:entity+':'+kind,item});return;}
      else if(item.level==='red')cause=action==='log'?'log:'+normalized(text):'alert:'+normalized(text);
      if(cause)important.push({key:entity+':'+cause,item});
    };
    for(const item of data?.attention||[]){const lane=lanes.find(value=>String(value.n)===String(item.n)&&item.n!=null);add(item,lane);}
    for(const lane of lanes){if(protectedLane(lane)||redLanes.has(String(lane.n)))continue;const alerts=(lane.alerts||[]).filter(item=>item.level==='red');if(alerts.length){for(const item of alerts)add({...item,n:lane.n},lane);continue;}if(Number(lane.dup)>1)add({level:'red',action:'dedupe',text:'Duplicate agent processes',n:lane.n},lane);else if(lane.power==='down')add({level:'red',action:'start',text:String(lane.note||'Agent process stopped unexpectedly'),n:lane.n},lane);else if(lane.state==='stuck')add({level:'red',action:'restart',text:String(lane.note||'Agent is stuck'),n:lane.n},lane);}
    return {decisions,important:[...new Map(important.map(item=>[item.key,item])).values()],passive:[...new Map(passive.map(item=>[item.key,item])).values()]};
  }
  function freshIncidents(items,ledger){const now=Date.now(),active=new Set(items.map(item=>item.key)),fresh=[];for(const item of items){const previous=ledger.get(item.key);if(!previous){if(baseline)fresh.push(item);ledger.set(item.key,{clearSince:null});}else{if(previous.clearSince!==null&&now-previous.clearSince>=30000&&baseline)fresh.push(item);previous.clearSince=null;}}for(const [key,entry]of ledger)if(!active.has(key)&&entry.clearSince===null)entry.clearSince=now;return fresh;}
  function dashboardMotionAllowed(){return presentation.owner==='header'&&document.visibilityState==='visible'&&!owl.hidden&&owl.style.visibility!=='hidden'&&behavior!=='calm'&&owl.getAttribute('motion')!=='off'&&!owl.reduced?.matches&&bridgeState?.mode!=='hidden'&&!bridgeState?.flightFlying;}
  function queueFlightLease(playing,generation){nativeFlightLease=true;flightLeaseChain=flightLeaseChain.catch(()=>{}).then(async()=>{if(playing&&(generation!==flightSoundGeneration||!inAppFlight||!flightSound||!enabled||(volumeDraft??volume)<=0))return;flightLeaseUntil=performance.now()+6500;try{await request('/sounds/flight',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId,playing,leaseMs:5000})});flightLeaseUntil=playing?performance.now()+5000:0;}catch{}});}
  function stopFlightSound(){flightSoundGeneration++;clearTimeout(flightSoundTimer);flightSoundTimer=null;clearTimeout(flightSoundStopTimer);flightSoundStopTimer=null;audio.setFlightPlaying?.(false);if(nativeFlightLease){nativeFlightLease=false;queueFlightLease(false,flightSoundGeneration);nativeFlightLease=false;}lastFlightLeaseAt=-Infinity;}
  function syncFlightSound(){
    if(!inAppFlight||!flightSound||!enabled||(volumeDraft??volume)<=0||document.visibilityState!=='visible'){stopFlightSound();flightWingPlayedThisFlight=false;return;}
    if(flightWingPlayedThisFlight)return;
    const ctrl=flightAudioController(),pres=owlPresenceInputs();
    if(ctrl&&ctrl.isActive()){
      const wing=ctrl.requestFlightWingSound({...pres,nowMs:performance.now(),notificationVolume:volumeDraft??volume,tabVisible:true,recording:false,muted:false,notificationActive:false});
      if(!wing.play)return;
    }
    flightWingPlayedThisFlight=true;
    const cap=globalThis.VabesOwlAudio,plan=cap?.planFlightWingSoundPlayback?cap.planFlightWingSoundPlayback({nativeAvailable:nativeAvailable(),nowMs:performance.now(),lastFlightLeaseAt,soundGeneration:flightSoundGeneration}):null;
    clearTimeout(flightSoundStopTimer);flightSoundStopTimer=null;
    if(plan?.path==='native'){audio.setFlightPlaying?.(false);if(plan.startNativeLease){lastFlightLeaseAt=plan.nextLastFlightLeaseAt;queueFlightLease(true,plan.soundGeneration);}}
    else{void audio.setFlightPlaying?.(true);}
    const wingCapMs=plan?.wingCapMs??1200,gen=plan?.soundGeneration??flightSoundGeneration,wingPath=plan?.path??(nativeAvailable()?'native':'local');
    if(cap?.scheduleWingCapStop){const wing=cap.scheduleWingCapStop({path:wingPath,wingCapMs,timerGeneration:gen,getCurrentGeneration:()=>flightSoundGeneration,setTimer:(fn,ms)=>setTimeout(fn,ms),onLocalStop:()=>{flightSoundStopTimer=null;audio.setFlightPlaying?.(false);},onNativeLeaseStop:()=>{flightSoundStopTimer=null;if(nativeFlightLease){nativeFlightLease=false;queueFlightLease(false,gen);}}});flightSoundStopTimer=wing.handle;}
    else if(wingPath!=='native')flightSoundStopTimer=setTimeout(()=>{audio.setFlightPlaying?.(false);flightSoundStopTimer=null;},wingCapMs);
  }
  function cancelDashboardFlight(){const flight=inAppFlight;if(!flight)return;inAppFlight=null;flightAudioController()?.endFlight();flightWingPlayedThisFlight=false;stopFlightSound();if(typeof cancelAnimationFrame==='function')cancelAnimationFrame(flight.frame);flight.portal.remove();owl.style.opacity=flight.perchOpacity;owl.style.pointerEvents=flight.perchPointerEvents;}
  function showImportantNotice(kind,message,eventId,speechPlan=null){if(document.visibilityState!=='visible')return;owl.pulse();if(presentation.owner==='home'&&behavior!=='calm')owl.lift?.(1.5,7);else owl.wave();showComic(message);const chat=globalThis.VabesOwlChat,pres=owlPresenceInputs(),importance=kind==='alert'?1:2;if(chat?.announcePolicy)chat.announcePolicy(kind,message,{eventId,decision:speechPlan,importance});else if(chat?.announce)chat.announce(kind,message);const api=owlAudioApi();const notify=api?api.composeNotificationSound({...pres,eventImportance:importance,importance,muted:!enabled,tabVisible:true,recording:false,automatedValidation:false}):{play:!nativeAvailable()&&enabled};if(notify.play&&!nativeAvailable())void audio.play(kind,{eventId});}
  function startDashboardFlight(kind,message,eventId,incidentKey){
    if(inAppFlight){if(kind==='alert'||inAppFlight.kind!=='alert'){inAppFlight.kind=kind;inAppFlight.message=message;inAppFlight.eventId=eventId;inAppFlight.incidentKey=incidentKey;inAppFlight.avatar.setEmotion(kind==='alert'?'alert':'attention');}return true;}
    if(!dashboardMotionAllowed()||typeof requestAnimationFrame!=='function'||!owl.getBoundingClientRect)return false;
    const rect=owl.getBoundingClientRect(),viewport=globalThis.visualViewport,width=viewport?.width||globalThis.innerWidth||document.documentElement?.clientWidth,height=viewport?.height||globalThis.innerHeight||document.documentElement?.clientHeight;if(!(rect.width>0&&rect.height>0&&width>rect.width+16&&height>rect.height+16))return false;
    const avatar=document.createElement('vabes-owl');if(typeof avatar.setStatus!=='function'||!avatar.button)return false;
    const portal=document.createElement('div');portal.setAttribute('aria-hidden','true');portal.className='owl-dashboard-flight';Object.assign(portal.style,{position:'fixed',inset:'0',pointerEvents:'none',zIndex:'100',background:'transparent'});avatar.setAttribute('lang',lang);avatar.setAttribute('size',String(rect.width));avatar.setAttribute('motion','on');avatar.setAttribute('aria-hidden','true');avatar.button.tabIndex=-1;avatar.button.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();reassure();},{capture:true});Object.assign(avatar.style,{position:'absolute',left:rect.left+'px',top:rect.top+'px',margin:'0',width:rect.width+'px',height:rect.height+'px',pointerEvents:'auto',willChange:'transform',transformOrigin:'50% 55%',opacity:String(opacityDraft??opacity)});const speech=document.createElement('div');speech.className='owl-flight-comic';speech.style.visibility='hidden';speech.setAttribute('data-user-content','');speech.textContent=String(message).slice(0,140);portal.append(avatar,speech);document.body.append(portal);avatar.setStatus(owl.state||{});avatar.setEmotion(kind==='alert'?'alert':'attention');avatar.setFlight(.82);avatar.pulse(8);
    const offsetLeft=viewport?.offsetLeft||0,offsetTop=viewport?.offsetTop||0,margin=8,left=offsetLeft+margin,top=offsetTop+margin,right=left+width-rect.width-2*margin,bottom=top+height-rect.height-2*margin,clamp=(value,min,max)=>Math.max(min,Math.min(max,value)),home={x:clamp(rect.left,left,right),y:clamp(rect.top,top,bottom)},center={x:(left+right)/2,y:(top+bottom)/2},rx=Math.min(220,(right-left)*.34),ry=Math.min(140,(bottom-top)*.3),orbitStart={x:center.x,y:center.y-ry},angularSpeed=2*Math.PI/9,orbitVelocity={x:rx*angularSpeed,y:0};
    const hermite=(u,from,to,v0,v1)=>{const h00=2*u*u*u-3*u*u+1,h10=u*u*u-2*u*u+u,h01=-2*u*u*u+3*u*u,h11=u*u*u-u*u,d00=6*u*u-6*u,d10=3*u*u-4*u+1,d01=-d00,d11=3*u*u-2*u;return{x:h00*from.x+h10*3*v0.x+h01*to.x+h11*3*v1.x,y:h00*from.y+h10*3*v0.y+h01*to.y+h11*3*v1.y,vx:(d00*from.x+d10*3*v0.x+d01*to.x+d11*3*v1.x)/3,vy:(d00*from.y+d10*3*v0.y+d01*to.y+d11*3*v1.y)/3};};
    const positionAt=seconds=>{if(seconds<3)return hermite(seconds/3,home,orbitStart,{x:0,y:0},orbitVelocity);if(seconds<12){const angle=-Math.PI/2+(seconds-3)*angularSpeed;return{x:center.x+rx*Math.cos(angle),y:center.y+ry*Math.sin(angle),vx:-rx*angularSpeed*Math.sin(angle),vy:ry*angularSpeed*Math.cos(angle)};}return hermite(Math.min(1,(seconds-12)/3),orbitStart,home,orbitVelocity,{x:0,y:0});};
    avatar.style.left=home.x+'px';avatar.style.top=home.y+'px';flightAudioController()?.beginFlight(performance.now());flightWingPlayedThisFlight=false;const flight={portal,avatar,speech,kind,message,eventId,incidentKey,perchOpacity:owl.style.opacity,perchPointerEvents:owl.style.pointerEvents,frame:0,bank:0,previous:performance.now(),started:performance.now()};inAppFlight=flight;owl.style.opacity='0';owl.style.pointerEvents='none';comic.hidden=true;clearTimeout(comicTimer);comicSticky=false;owl.setWaiting?.(false);syncFlightSound();
    const frame=now=>{if(inAppFlight!==flight)return;const current=classifyNotifications(lastData),incident=flight.kind==='alert'?current.important.find(item=>'alert:'+item.key===flight.incidentKey)?.item:current.decisions.find((item,index)=>'decision:'+decisionKey(item,index)===flight.incidentKey),anchor=owl.getBoundingClientRect(),currentWidth=globalThis.visualViewport?.width||globalThis.innerWidth||document.documentElement?.clientWidth,currentHeight=globalThis.visualViewport?.height||globalThis.innerHeight||document.documentElement?.clientHeight,layoutChanged=currentWidth!==width||currentHeight!==height||(globalThis.visualViewport?.offsetLeft||0)!==offsetLeft||(globalThis.visualViewport?.offsetTop||0)!==offsetTop||['left','top','width','height'].some(key=>Math.abs(anchor[key]-rect[key])>.5);if(layoutChanged||!dashboardMotionAllowed()||!incident){cancelDashboardFlight();return;}flight.message=(flight.kind==='alert'?t('Нужна твоя помощь. ','Your help is needed. '):t('Есть вопрос к тебе. ','A quick question for you. '))+String(incident.text||incident.what||'');const seconds=Math.max(0,(now-flight.started)/1000),progress=Math.min(1,seconds/15),point=positionAt(Math.min(15,seconds)),x=clamp(point.x,left,right),y=clamp(point.y,top,bottom),entry=Math.min(1,seconds/3),returning=Math.max(0,Math.min(1,(seconds-12)/3)),envelope=seconds<3?entry*entry*(3-2*entry):1-returning*returning*(3-2*returning),targetBank=Math.max(-3,Math.min(3,3*point.vx/Math.max(1,Math.hypot(point.vx,point.vy))))*envelope,dt=Math.min(.1,(now-flight.previous)/1000);flight.previous=now;flight.bank+=(targetBank-flight.bank)*(1-Math.exp(-dt*4));const landing=Math.max(0,Math.min(1,(seconds-13.8)/1.2)),landingEase=landing*landing*(3-2*landing);avatar.setFlight(seconds<13.8?.82+.04*Math.sin(Math.PI*progress):.84*(1-landingEase));avatar.style.transform='translate3d('+(x-home.x).toFixed(3)+'px,'+(y-home.y).toFixed(3)+'px,0) rotate('+(flight.bank*(1-landingEase)).toFixed(3)+'deg)';const speechText=String(flight.message).slice(0,140);if(speech.textContent!==speechText)speech.textContent=speechText;const speechWidth=Math.min(180,width-16),speechHeight=speech.getBoundingClientRect?.().height||86,preferRight=x+rect.width+10+speechWidth<=offsetLeft+width-8,speechX=preferRight?x+rect.width+10:x-speechWidth-10;speech.style.visibility='visible';speech.style.width=speechWidth+'px';speech.style.left=clamp(speechX,offsetLeft+8,offsetLeft+width-speechWidth-8)+'px';speech.style.top=clamp(y-24,offsetTop+8,offsetTop+height-speechHeight-8)+'px';speech.setAttribute('data-side',preferRight?'right':'left');if(progress>=1){const notice={kind:flight.kind,message:flight.message,eventId:flight.eventId};const ctrl=flightAudioController(),pres=owlPresenceInputs();let speechPlan=null;if(ctrl){speechPlan=ctrl.requestEventSpeech({...pres,importance:flight.kind==='alert'?1:2,kind:flight.kind,message:flight.message,eventId:flight.eventId,lang,notificationsEnabled:enabled,speakEventsEnabled:true,tabVisible:document.visibilityState==='visible',recording:false,muted:!enabled,userVolume:volumeDraft??volume,nowMs:now});ctrl.endFlight();}cancelDashboardFlight();showImportantNotice(notice.kind,notice.message,notice.eventId,speechPlan);syncAttentionWaiting();}else flight.frame=requestAnimationFrame(frame);};flight.frame=requestAnimationFrame(frame);return true;
  }
  function showComic(message,manual=false,sticky=false){if(comicSticky&&!sticky&&!manual)return;comicSticky=sticky;comic.querySelector('p').textContent=String(message).slice(0,140);comic.querySelector('.owl-comic-close').setAttribute('aria-label',t('Закрыть уведомление','Close notification'));comic.querySelector('.owl-comic-actions').hidden=!manual;comic.hidden=false;clearTimeout(comicTimer);if(!sticky)comicTimer=setTimeout(()=>comic.hidden=true,5000);}
  function syncNativeFlight(){const state=nativeAvailable()?bridgeState:null,flying=state?.flightFlying===true;if(flying||state?.mode==='hidden')cancelDashboardFlight();syncPresentation();comic.querySelector('[data-owl-action="flight"]').disabled=presentation.owner==='home'||flightBusy||state?.flightBusy===true;if(!state)return;const at=state.flightAt||null;if(flightBaseline&&at&&at!==lastFlightAt&&state.flightSummary)showComic(String(state.flightSummary));lastFlightAt=at;flightBaseline=true;}
  function manualStatus(){if(!nativeAvailable()&&behavior!=='calm'&&!owl.reduced?.matches)void audio.playInteraction?.();document.dispatchEvent(new CustomEvent('vabes-owl-interact'));reassure();owl.close();owl.acknowledge();const d=lastData;if(!d)return showComic(t('Табло не отвечает. Жду связи.','Dashboard disconnected. Waiting for connection.'),true);const current=classifyNotifications(d),question=current.decisions[0],issue=current.important[0]?.item||current.passive[0]?.item;showComic(issue?String(issue.text||t('Есть проблема. Загляни в табло.','An issue needs checking.')):question?t('Нужен твой ответ. ','Your answer is needed. ')+String(question.what||''):Number(d.summary?.working)>0?t('Агенты за делом. Всё под наблюдением.','Agents are working. I’m keeping an eye out.'):t('Сейчас всё спокойно. Я рядом.','All calm for now. I’m here.'),true);}
  let flightBusy=false;
  comic.querySelector('[data-owl-action="wave"]').onclick=event=>{event.stopPropagation();if(owl.getAttribute('motion')==='off')return showComic(t('Движение совы выключено в настройках.','Owl motion is disabled in Settings.'),true);owl.wave();clearTimeout(comicTimer);comicTimer=setTimeout(()=>comic.hidden=true,5000);};
  comic.querySelector('[data-owl-action="flight"]').onclick=async event=>{event.stopPropagation();if(presentation.owner==='home'){manualStatus();return;}if(flightBusy||bridgeState?.flightBusy)return;if(!nativeAvailable())return showComic(t('Для облёта запусти Windows-виджет Vabes.','Start the Vabes Windows widget to request a flight.'),true);flightBusy=true;const button=event.currentTarget;button.disabled=true;try{await request('/flight',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});showComic(t('Запрос на облёт передан Windows-сове.','Flight request sent to the Windows owl.'),true);}catch{showComic(t('Облёт недоступен. Проверь Windows-виджет.','Flight is unavailable. Check the Windows widget.'),true);}finally{flightBusy=false;button.disabled=bridgeState?.flightBusy===true;}};
  let clickTimer;
  owl.button.addEventListener('click',e=>{e.stopImmediatePropagation();void audio.unlock();if(e.detail>1)return;clearTimeout(clickTimer);clickTimer=setTimeout(()=>{const chat=globalThis.VabesOwlChat;if(!chat)return manualStatus();document.dispatchEvent(new CustomEvent('vabes-owl-interact'));reassure();owl.acknowledge();chat.toggle();},280);},{capture:true});
  owl.button.addEventListener('dblclick',async e=>{e.preventDefault();e.stopImmediatePropagation();clearTimeout(clickTimer);if(presentation.owner==='home'){manualStatus();return;}reassure();comic.hidden=true;owl.close();if(nativeAvailable()){try{await request('/dashboard',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});}catch{showComic(t('Не удалось открыть окно. Проверь Windows-виджет.','Could not open the window. Check the Windows widget.'));}}else showComic(t('Для сворачивания окна запусти Windows-виджет.','Start the Windows widget to toggle the window.'));},{capture:true});
  owl.button.addEventListener('contextmenu',e=>{e.preventDefault();e.stopImmediatePropagation();clearTimeout(clickTimer);comic.hidden=true;owl.close();showSettings();});
  owl.button.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();e.stopPropagation();showSettings();}});
  function update(data,nextLang){
    lang=nextLang==='en'?'en':'ru';labels();
    if(!data){document.dispatchEvent(new CustomEvent('vabes-data-offline'));cancelDashboardFlight();lastData=null;baseline=false;owl.setStatus({connected:false});syncAttentionWaiting();if(hadDataConnection&&behavior!=='calm'&&owl.getAttribute('motion')!=='off')owl.glitch?.();hadDataConnection=false;return;}hadDataConnection=true;
    const current=classifyNotifications(data),decisions=current.decisions,important=current.important,newAlerts=new Set(important.map(item=>item.key)),newDecisions=new Set(decisions.map(decisionKey)),freshAlerts=freshIncidents(important,importantIncidents),freshDecisions=freshIncidents(decisions.map((item,index)=>({key:decisionKey(item,index),item})),decisionIncidents).map(entry=>entry.item),passive=freshIncidents(current.passive,passiveIncidents);
    const releases=Number(data.summary?.releasesToday)||0,released=baseline&&releases>lastReleases,needsHuman=!!important.length||!!decisions.length,kind=baseline?(freshAlerts.length?'alert':freshDecisions.length?'attention':released&&!needsHuman?'event':null):null;
    if(kind)occurrence++;const eventId=kind==='alert'?'alert:'+freshAlerts.map(item=>item.key).join(';')+':'+occurrence:kind==='attention'?'decision:'+freshDecisions.map(decisionKey).join(';')+':'+occurrence:kind==='event'?'release:'+new Date(data.now||Date.now()).toDateString()+':'+releases:null;
    const state={connected:true,working:Number(data.summary?.working)||0,total:(data.lanes||[]).length,decisions:decisions.length,alerts:important.length,warnings:0,bored:needsHuman&&nativeAvailable()&&!!bridgeState.attentionBored};
    if(kind&&kind!=='event'){lastNotice=eventId;state.notificationId=lastNotice;}if(kind==='event'){state.event='success';state.eventId=eventId;}
    lastData=data;if(presentation.owner!=='home'){owl.setStatus(state);if(!baseline)owl.acknowledge();}if(!needsHuman)cancelDashboardFlight();
    if(presentation.owner==='home'&&(kind==='alert'||kind==='event'||passive.length)){const item=kind==='alert'?freshAlerts[0].item:passive[0]?.item||{};document.dispatchEvent(new CustomEvent('vabes-home-notice',{detail:{id:eventId||'passive:'+passive[0]?.key,what:String(item.text||item.what||(kind==='event'?t('Есть новый выпуск.','A new release is out.') : t('Агенты ожидают ресурсы.','Agents are waiting for resources.'))),n:item.n,key:item.key,kind}}));}
    if(presentation.owner!=='home'&&(kind==='alert'||kind==='attention')){const item=kind==='alert'?freshAlerts[0].item:freshDecisions[0],heading=kind==='alert'?t('Нужна твоя помощь. ','Your help is needed. '):t('Есть вопрос к тебе. ','A quick question for you. '),message=heading+String(item.text||item.what||'');const incidentKey=kind==='alert'?'alert:'+freshAlerts[0].key:'decision:'+decisionKey(item,decisions.indexOf(item));if(!startDashboardFlight(kind,message,eventId,incidentKey))showImportantNotice(kind,message,eventId);}
    else if(presentation.owner!=='home'&&kind==='event'){owl.pulse();showComic(t('Есть новый выпуск. Хорошая работа!','A new release is out. Nice work!'));if(!nativeAvailable())void audio.play('success',{eventId});}
    else if(presentation.owner!=='home'&&passive.length&&!inAppFlight&&!comicSticky&&document.visibilityState==='visible')showComic(String(passive[0].item.text||t('Агенты ожидают ресурсы.','Agents are waiting for resources.')));
    globalThis.VabesCyberStatusFeed?.emitNewCyberStatusFeedRows?.(data.feed,{quietMode:behavior==='calm'});
    knownAlerts=newAlerts;knownDecisions=newDecisions;lastReleases=releases;baseline=true;applyNativeMood();syncAttentionWaiting();
  }
  owl.addEventListener('vabes-hide',()=>{cancelDashboardFlight();owl.hidden=false;owl.show();});
  owl.addEventListener('vabes-minimize',()=>owl.setAttribute('size','72'));
  globalThis.VabesDashboard=Object.freeze({update,setSection(value){section=value==='home'?'home':'header';syncPresentation();},setHome(value){homeSlot=value;syncPresentation();},interactionCue(){if(!nativeAvailable()&&['home','header'].includes(presentation.owner)&&behavior!=='calm'&&!owl.reduced?.matches)return audio.playInteraction?.();return false;},openSettings:showSettings,setBehavior,applyHeaderMotion,setMotion,setIdleWalk,setOpacity,previewOpacity,setAttention,soundAction,setSoundOptions,previewVolume,reassure,offline(nextLang){lang=nextLang==='en'?'en':'ru';update(null,lang);},get status(){return {presentation:{...presentation,audioOwner:nativeAvailable()?'native':'browser'},nativeConnected:nativeAvailable(),nativeMode:nativeAvailable()?bridgeState.mode||null:null,enabled,volume:volumeDraft??volume,behavior,behaviorSaving:pendingBehavior,motion:motionPreference(),motionSaving:pendingMotion,idleWalkAvailable:nativeAvailable()&&typeof bridgeState.idleWalk==='boolean',idleWalk:bridgeState?.idleWalk!==false,idleWalkDistance:bridgeState?.idleWalkDistance??16,idleWalking:bridgeState?.idleWalking===true,idleWalkSaving:pendingWalk,opacity:opacityDraft??opacity,opacitySaving:pendingOpacity,attentionIdleSeconds,attentionRepeatSeconds,attentionMaxCalls,attentionSaving:pendingAttention,attentionWaiting:nativeAvailable()&&!!bridgeState.attentionWaiting,attentionBored:nativeAvailable()&&!!bridgeState.attentionBored,attentionAttempts:nativeAvailable()?Number(bridgeState.attentionAttempts)||0:0,soundBusy:pendingSound,soundSettingsSaving:pendingSettings,soundBank:{roles:[...soundKinds],entries:soundBank()},soundAssignments:{...soundAssignments},soundTheme:currentSoundTheme(),flightSound,customSounds:nativeAvailable()?bridgeState.customSounds||{}:{},baseline,clientId};}});
  renderOpacity(opacity);syncPresentation();labels();void heartbeat();setInterval(()=>{if(document.visibilityState==='visible'||nativeAvailable())void heartbeat();},4000);
})();
