/* Vabes · чат с совой (W77) и её голос (W78).
   Клик по сове → панель разговора: доклад по живому табло, поручения архитектору (лейн O), микрофон.
   Голос: ElevenLabs через локальный сервер (/api/owl, ключ не покидает компьютер) или голос браузера.
   Настройки: вкладка «Голос и мозг совы» (#settings-panel-voice). */
(()=>{'use strict';
if(globalThis.VabesOwlChat)return;
const doc=document,LS='vabes.owl.',lang=()=>doc.documentElement.lang==='en'?'en':'ru',T=(ru,en)=>lang()==='en'?en:ru;
const get=(k,d)=>{try{const v=localStorage.getItem(LS+k);return v==null?d:JSON.parse(v);}catch{return d;}},put=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v));}catch{}};
const token=()=>{try{return typeof TOKEN==='string'?TOKEN:'';}catch{return '';}};
const el=(tag,cls,parent,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;if(parent)parent.append(n);return n;};
async function api(body,{binary=false,timeout=40000}={}){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);try{const r=await fetch('/api/owl',{method:'POST',headers:{'content-type':'application/json','x-loops-token':token()},body:JSON.stringify({lang:lang(),...body}),signal:ctl.signal,cache:'no-store'});if(binary&&r.ok)return {ok:true,blob:await r.blob(),cached:r.headers.get('x-owl-cache')==='1'};let data=null;try{data=await r.json();}catch{data={ok:false,error:'http-'+r.status,message:r.status===404?T('Сервер табло старый — перезапусти табло, чтобы включить сову.','The board server is outdated — restart it to enable the owl.'):'HTTP '+r.status};}if(!r.ok&&data&&data.ok!==false)data={ok:false,error:'http-'+r.status};return data;}catch(e){return {ok:false,error:e.name==='AbortError'?'timeout':'network',message:e.name==='AbortError'?T('Сова не дождалась ответа.','The owl timed out.'):T('Нет связи с табло.','No connection to the board.')};}finally{clearTimeout(timer);}}

/* ---------- стили ---------- */
const css=`
.vow-panel{position:fixed;z-index:90;top:var(--top-h,64px);right:0;bottom:0;width:min(320px,calc(100vw - 24px));max-height:none;display:flex;flex-direction:column;background:var(--card,#1c1f24);color:var(--ink,#e8eaed);border:1px solid var(--line2,#39404a);border-right:0;border-radius:16px 0 0 16px;box-shadow:-8px 0 32px rgba(0,0,0,.45);font:13px/1.45 var(--sans,system-ui);opacity:0;transform:translateX(100%);transform-origin:center right;pointer-events:none;transition:opacity .16s ease,transform .22s cubic-bezier(.2,.8,.2,1)}
.vow-panel.vow-open{opacity:1;transform:translateX(0);pointer-events:auto}
.vow-head{display:flex;align-items:center;gap:10px;padding:12px 12px 10px 14px;border-bottom:1px solid var(--line,#2b3038)}
.vow-face{width:30px;height:30px;flex:none;border-radius:50%;background:var(--card3,#2a2f36);display:grid;place-items:center}
.vow-title{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.2}.vow-title b{font-size:14px;font-weight:600}
.vow-mode{font-size:11px;color:var(--mut,#8f969f);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vow-ib{width:32px;height:32px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--mut,#8f969f);cursor:pointer;display:grid;place-items:center;font-size:15px}
.vow-ib:hover{background:var(--card2,#23272d);color:var(--ink,#e8eaed)}.vow-ib[aria-pressed="false"]{opacity:.55}
.vow-log{flex:1;min-height:120px;overflow-y:auto;padding:14px 14px 6px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
.vow-msg{max-width:86%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word;animation:vow-in .22s ease}
.vow-owl{align-self:flex-start;background:var(--card2,#23272d);border:1px solid var(--line,#2b3038);border-top-left-radius:6px}
.vow-me{align-self:flex-end;background:var(--ok,#c56b72);color:#fff;border-top-right-radius:6px}
.vow-sys{align-self:center;font-size:11.5px;color:var(--mut,#8f969f);text-align:center;max-width:94%}
.vabes-chat-msg-foot{margin-top:8px;padding-top:6px;border-top:1px solid color-mix(in srgb,var(--line,#2b3038) 70%,transparent);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;width:100%}
.vabes-chat-msg-time{font-size:10px;color:var(--mut,#8f969f);font-variant-numeric:tabular-nums}
.vabes-chat-msg-tools{display:flex;gap:4px;flex-wrap:wrap}
.vabes-chat-msg-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:1px solid var(--line2,#39404a);background:transparent;color:var(--mut,#8f969f);border-radius:8px;cursor:pointer;line-height:1;font:inherit}
.vabes-chat-msg-btn:hover{color:var(--ink,#e8eaed);border-color:var(--mut,#8f969f);background:color-mix(in srgb,var(--card,#1c1f24) 80%,transparent)}
.vabes-chat-msg-btn[aria-pressed="true"]{border-color:var(--mut,#8f969f);color:var(--ink,#e8eaed);background:var(--card,#1c1f24)}
.vabes-chat-msg-ic{display:block;flex:none;opacity:.92}
.vow-me .vabes-chat-msg-foot{border-top-color:rgba(255,255,255,.25)}
.vow-me .vabes-chat-msg-time{color:rgba(255,255,255,.75)}
.vow-me .vabes-chat-msg-btn{border-color:rgba(255,255,255,.35);background:rgba(0,0,0,.12);color:rgba(255,255,255,.92)}
.vow-warn{display:block;margin-top:6px;font-size:11.5px;color:var(--warn,#dcae45)}
.vow-cmd{margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(197,107,114,.12);border:1px solid rgba(197,107,114,.38);font-size:12px;line-height:1.45}
.vow-cmd b{font-weight:600}.vow-cmd .vow-id{font:11px var(--mono,monospace);color:var(--mut,#8f969f)}
.vow-cmd.vow-done{background:rgba(168,147,220,.1);border-color:rgba(168,147,220,.4)}
.vow-typing{align-self:flex-start;color:var(--mut,#8f969f);font-size:12px;padding:2px 4px}
.vow-typing i{display:inline-block;width:5px;height:5px;margin:0 1.5px;border-radius:50%;background:currentColor;animation:vow-dot 1s infinite}.vow-typing i:nth-child(2){animation-delay:.15s}.vow-typing i:nth-child(3){animation-delay:.3s}
.vow-chips{display:flex;gap:6px;flex-wrap:wrap;padding:4px 14px 8px}
.vow-chip{border:1px solid var(--line2,#39404a);background:transparent;color:var(--ink,#e8eaed);border-radius:999px;padding:5px 11px;font-size:12px;cursor:pointer}
.vow-chip:hover{background:var(--card2,#23272d)}
.vow-input{display:flex;align-items:flex-end;gap:6px;padding:10px 10px 8px;border-top:1px solid var(--line,#2b3038)}
.vow-input textarea{flex:1;resize:none;min-height:38px;max-height:120px;padding:9px 11px;border-radius:12px;border:1px solid var(--line2,#39404a);background:var(--bg,#15171b);color:var(--ink,#e8eaed);font:inherit;line-height:1.4;outline:none}
.vow-input textarea:focus{border-color:var(--mut,#8f969f)}
.vow-send{width:38px;height:38px;flex:none;border-radius:12px;border:0;background:var(--ok,#c56b72);color:#fff;cursor:pointer;display:grid;place-items:center}
.vow-send:disabled{opacity:.45;cursor:default}
.vow-mic{width:38px;height:38px;flex:none;border-radius:12px;border:1px solid var(--line2,#39404a);background:transparent;color:var(--ink,#e8eaed);cursor:pointer;display:grid;place-items:center}
.vow-mic.vow-live{border-color:var(--bad,#e3645e);color:var(--bad,#e3645e);animation:vow-pulse 1.2s infinite}
.vow-foot{display:flex;align-items:center;gap:8px;padding:0 14px 10px;font-size:11.5px;color:var(--mut,#8f969f)}
.vow-foot select{background:transparent;color:var(--ink,#e8eaed);border:1px solid var(--line,#2b3038);border-radius:8px;padding:2px 6px;font:inherit}
.vow-toast{position:fixed;z-index:95;max-width:280px;padding:10px 12px;border-radius:14px;background:var(--card,#1c1f24);color:var(--ink,#e8eaed);border:1px solid var(--line2,#39404a);box-shadow:var(--shadow,0 16px 48px rgba(0,0,0,.5));font:12.5px/1.45 var(--sans,system-ui);cursor:pointer;animation:vow-in .25s ease}
.vow-toast b{display:block;font-size:11px;color:var(--ok,#c56b72);margin-bottom:2px;font-weight:600}
.vow-wake{position:fixed;z-index:95;left:16px;bottom:56px;border:1px solid rgba(227,100,94,.5);background:var(--card,#1c1f24);color:var(--ink,#e8eaed);border-radius:999px;padding:6px 12px;font:12px/1.2 var(--sans,system-ui);cursor:pointer;box-shadow:var(--shadow,0 6px 18px rgba(0,0,0,.4))}
.vow-wake::first-letter{color:var(--bad,#e3645e)}
@keyframes vow-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes vow-dot{0%,80%,100%{opacity:.25}40%{opacity:1}}
@keyframes vow-pulse{0%,100%{box-shadow:0 0 0 0 rgba(227,100,94,.45)}50%{box-shadow:0 0 0 6px rgba(227,100,94,0)}}
@media (max-width:700px){.vow-panel{top:var(--top-h,56px);bottom:0;left:auto;width:min(100vw - 20px,320px);max-height:none;border-radius:16px 0 0 16px;border-right:0;transform:translateX(100%)}.vow-panel.vow-open{transform:translateX(0)}}
@media (prefers-reduced-motion:reduce){.vow-panel,.vow-msg,.vow-toast{transition:none;animation:none}}
.vow-set{display:grid;gap:14px}
.vow-set .settings-card{margin:0}
.vow-set .vow-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vow-set input[type=password],.vow-set input[type=text],.vow-set input[type=number],.vow-set select{min-width:0;flex:1 1 220px;padding:7px 10px;border-radius:9px;border:1px solid var(--line2,#39404a);background:var(--bg,#15171b);color:var(--ink,#e8eaed);font:inherit}
.vow-set .vow-state{font-size:12.5px}.vow-set .vow-ok{color:var(--ok,#c56b72)}.vow-set .vow-bad{color:var(--bad,#e3645e)}.vow-set .vow-mut{color:var(--mut,#8f969f)}
.vow-set a{color:var(--ok,#c56b72)}
.vow-set .vow-grid{display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:8px 12px;align-items:center}
@media (max-width:600px){.vow-set .vow-grid{grid-template-columns:1fr}}
`;
const style=el('style');style.textContent=css;doc.head.append(style);

/* ---------- состояние ---------- */
const state={open:false,busy:false,owl:null,history:get('history',[]).slice(-30),seen:new Set(get('seenReplies',[])),cmds:new Map(),audio:null,actx:null,analyser:null,talkRaf:0,listening:false,rec:null,lastAnnounce:0,lastAnnounceText:'',lastVoicePlayback:null,audioSession:null};
const eventAnnounce=()=>globalThis.VabesOwlEventAnnounce;
const owlAudio=()=>globalThis.VabesOwlAudio||null;
function owlPresenceInputs(){
 const api=owlAudio();let schedule;try{schedule=JSON.parse(get('quietSchedule',null));if(schedule===null)schedule=undefined;}catch{schedule=undefined;}
 return {mode:api?api.migratePresenceMode(get('presenceMode','on')):'on',schedule:api?api.migrateQuietSchedule(schedule):undefined,baseChannels:{voice:true,text:true,thought:false,sound:true}};
}
function eventSpeakEnabled(importance){
 const o=state.owl,mode=eventAnnounce()?.normalizeSpeakEventsMode(o?.voice)||(o?.voice?.speakEvents===false?'off':'important');
 return eventAnnounce()?eventAnnounce().shouldAnnounceEventVoice({mode,importance}):o?.voice?.speakEvents!==false;
}
function resolveEventSpeech(kind,message,extra={}){
 if(extra.decision)return extra.decision;
 const api=owlAudio();if(!api)return null;
 if(!state.audioSession)state.audioSession=api.createOwlAudioSession();
 const s=dash(),o=state.owl,pres=owlPresenceInputs();
 const importance=Number.isInteger(extra.importance)?extra.importance:(kind==='alert'?1:2);
 return api.composeEventSpeech({...pres,session:state.audioSession,importance,eventImportance:importance,kind,message,eventId:extra.eventId||null,lang:lang(),notificationsEnabled:s?.enabled!==false,speakEventsEnabled:eventSpeakEnabled(importance),tabVisible:doc.visibilityState==='visible',recording:state.listening,muted:s?.enabled===false,userVolume:volume(),now:Date.now()});
}
function maybeSpeakDecision(decision){
 if(!decision?.speak)return;
 const s=dash();if(s&&s.enabled===false)return;if(!eventSpeakEnabled(Number.isInteger(decision.importance)?decision.importance:2))return;
 if(doc.visibilityState!=='visible')return;
 setTimeout(()=>speak(decision.spokenText||decision.message,{kind:'event',volume:decision.volume}),650);
}
function announcePolicy(kind,message,extra={}){
 const msg=String(message||'').trim();if(!msg)return;
 const now=Date.now(),importance=Number.isInteger(extra.importance)?extra.importance:(kind==='alert'?1:2);
 const ea=eventAnnounce(),plan=ea?ea.planEventAnnounceChat({state,message:msg,now,importance,kind,voiceSettings:state.owl?.voice}):{accept:msg!==state.lastAnnounceText||now-state.lastAnnounce>=10*60000,speak:eventSpeakEnabled(importance),msg};
 if(!plan.accept)return;
 if(!ea){state.lastAnnounceText=msg;state.lastAnnounce=now;}
 push('owl',plan.msg,{event:kind});
 const decision=resolveEventSpeech(kind,plan.msg,extra);
 if(decision?.session)state.audioSession=decision.session;
 maybeSpeakDecision(decision);
}
const saveHistory=()=>put('history',state.history.slice(-30));
const speakReplies=()=>get('speak',true)!==false;
const voiceChrome=()=>globalThis.VabesOwlVoiceChrome;
const owlEl=()=>doc.getElementById('brandOwl')||doc.querySelector('vabes-owl');
const dash=()=>globalThis.VabesDashboard?.status||null;

/* ---------- панель ---------- */
let panel,log,input,send,mic,modeLine,speakBtn,chips,projectSel,typing;
const faceSvg='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9c0-3 2.5-5 8-5s8 2 8 5v4c0 4-3.6 7-8 7s-8-3-8-7z" fill="#8a6a4f"/><circle cx="8.6" cy="11" r="3.1" fill="#f5efe6"/><circle cx="15.4" cy="11" r="3.1" fill="#f5efe6"/><circle cx="8.9" cy="11.2" r="1.35" fill="#1c1f24"/><circle cx="15.1" cy="11.2" r="1.35" fill="#1c1f24"/><path d="M12 13.2l-1.3 1.6h2.6z" fill="#dcae45"/></svg>';
function build(){
 if(panel)return;
 panel=el('aside','vow-panel',doc.body);panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','false');panel.setAttribute('data-user-content','');panel.hidden=false;panel.setAttribute('aria-hidden','true');
 const head=el('div','vow-head',panel);const face=el('div','vow-face',head);face.innerHTML=faceSvg;
 const title=el('div','vow-title',head);el('b','',title,T('Сова','Owl'));modeLine=el('span','vow-mode',title,'vabes.app');
 speakBtn=el('button','vow-ib',head,'🔊');speakBtn.type='button';speakBtn.addEventListener('click',()=>{put('speak',!speakReplies());if(!speakReplies())stopSpeaking();renderChrome();});
 const gear=el('button','vow-ib',head,'⚙');gear.type='button';gear.addEventListener('click',()=>openVoiceSettings());
 const close=el('button','vow-ib',head,'✕');close.type='button';close.addEventListener('click',()=>closePanel());
 log=el('div','vow-log',panel);log.setAttribute('aria-live','polite');
 chips=el('div','vow-chips',panel);
 const row=el('div','vow-input',panel);
 input=el('textarea','',row);input.rows=1;input.maxLength=2000;
 input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(120,input.scrollHeight)+'px';send.disabled=!input.value.trim()||state.busy;});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit();}else if(e.key==='Escape'){e.preventDefault();closePanel();}});
 mic=el('button','vow-mic',row);mic.type='button';mic.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';mic.addEventListener('click',e=>toggleMic(e));
 if(!(globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition))mic.hidden=true;
 send=el('button','vow-send',row);send.type='button';send.disabled=true;send.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor"/></svg>';send.addEventListener('click',()=>submit());
 const foot=el('div','vow-foot',panel);const lab=el('label','',foot);lab.textContent=T('Поручения → ','Commands → ');projectSel=el('select','',foot);projectSel.addEventListener('change',()=>put('project',projectSel.value));
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closePanel();}});
 ensureLiveBridge();
 renderChrome();renderLog();
}
function renderChrome(){
 if(!panel)return;const o=state.owl;
 // Share only capture state with the optional visual rig.
 try{globalThis.VabesMascotMotion?.attach?.(owlEl())?.configure?.({listening:state.listening});}catch{}
 panel.setAttribute('aria-label',T('Разговор с совой','Chat with the owl'));
 panel.querySelector('.vow-title b').textContent=T('Сова','Owl');
 const VC=voiceChrome();
 if(VC?.formatOwlChatModeLine)modeLine.textContent=VC.formatOwlChatModeLine(o,lang(),state.lastVoicePlayback);
 else{const brain=o?.gemini?.configured?'Gemini':T('без Gemini','no Gemini'),voice=voiceMode()==='eleven'?'ElevenLabs':voiceMode()==='browser'?T('голос браузера','browser voice'):T('без голоса','silent');modeLine.textContent=o?`${brain} · ${voice}`:'vabes.app · '+T('подключаюсь…','connecting…');}
 speakBtn.setAttribute('aria-pressed',String(speakReplies()));speakBtn.title=speakReplies()?T('Озвучка ответов включена','Voice replies on'):T('Озвучка ответов выключена','Voice replies off');speakBtn.setAttribute('aria-label',speakBtn.title);
 panel.querySelectorAll('.vow-ib')[1].title=T('Голос и мозг совы — настройки','Owl voice & brain settings');panel.querySelectorAll('.vow-ib')[1].setAttribute('aria-label',panel.querySelectorAll('.vow-ib')[1].title);
 panel.querySelectorAll('.vow-ib')[2].title=T('Закрыть','Close');panel.querySelectorAll('.vow-ib')[2].setAttribute('aria-label',T('Закрыть','Close'));
 input.placeholder=T('Спроси сову или дай поручение…','Ask the owl or give an instruction…');
 const liveOn=ensureLiveBridge()?.isLiveSession?.();mic.title=liveOn?T('Живой разговор · Shift+клик — стоп · Alt+клик — снова','Live conversation · Shift+click stop · Alt+click start'):state.listening?T('Слушаю… нажми, чтобы закончить','Listening… click to stop'):T('Сказать голосом · Alt — живой разговор','Speak · Alt for live conversation');mic.setAttribute('aria-label',mic.title);send.title=T('Отправить','Send');send.setAttribute('aria-label',send.title);
 panel.querySelector('.vow-foot label').textContent=T('Поручения →','Commands →');
 const projects=o?.projects||[],want=get('project','auto');projectSel.replaceChildren();const auto=el('option','',projectSel,T('Авто (сова решит)','Auto (owl decides)'));auto.value='auto';for(const p of projects){const op=el('option','',projectSel,p.name);op.value=p.key;}projectSel.value=[...projectSel.options].some(x=>x.value===want)?want:'auto';
 chips.replaceChildren();const list=[[T('Что происходит?','What is happening?'),'ask'],[T('Что ждёт меня?','What needs me?'),'ask'],[T('Что сломалось?','What is broken?'),'ask'],[T('Передать архитектору…','Send to architect…'),'fwd']];
 for(const [label,kind] of list){const b=el('button','vow-chip',chips,label);b.type='button';b.addEventListener('click',()=>{if(kind==='fwd'){input.value=T('Передай архитектору: ','Tell the architect: ');input.focus();input.dispatchEvent(new Event('input'));}else submit(label);});}
}
function formatChatMsgTime(t){const d=new Date(Number(t)||Date.now());return d.toLocaleString(lang()==='en'?'en-US':'ru-RU',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});}
function newChatMsgId(){return 'oc-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);}
function attachChatMessageChrome(node,{msgId,at,feedback,noToolbar}){
 if(noToolbar)return;
 const foot=el('footer','vabes-chat-msg-foot',node);
 const time=el('time','vabes-chat-msg-time',foot,formatChatMsgTime(at));
 time.dateTime=new Date(Number(at)||Date.now()).toISOString();
 const tools=el('div','vabes-chat-msg-tools',foot);
 tools.setAttribute('role','group');
 tools.setAttribute('aria-label',T('Действия с сообщением','Message actions'));
 const icons={copy:'<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',up:'<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v8a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-5h2v5a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-8l-4-4-4 4Z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/></svg>',down:'<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13v-8a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v5h-2V5a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v8l4 4 4-4Z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/></svg>',listen:'<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8v8l8-4-8-4Z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/><rect x="4" y="5" width="2" height="14" rx="1" fill="currentColor"/></svg>'};
 const mk=(act,label,pressed)=>{const b=el('button','vabes-chat-msg-btn',tools);b.type='button';b.innerHTML=icons[act]||'';b.dataset.chatAct=act;b.dataset.chatMsgId=msgId;if(pressed)b.setAttribute('aria-pressed','true');else if(act==='up'||act==='down')b.setAttribute('aria-pressed','false');b.title=label;b.setAttribute('aria-label',label);return b;};
 mk('copy',T('Копировать','Copy'));
 mk('up',T('Нравится','Like'),feedback==='up');
 mk('down',T('Не нравится','Dislike'),feedback==='down');
 mk('listen',T('Слушать','Listen'));
 node.dataset.chatMsgId=msgId;
}
function chatMsgBodyText(node){return node?.querySelector?.('.vabes-chat-msg-body')?.textContent||'';}
function historyEntry(msgId){return state.history.find(h=>h.id===msgId);}
function bubble(role,text,extra){
 const m=el('div','vow-msg '+(role==='owl'?'vow-owl':role==='me'?'vow-me':'vow-sys'),log);
 const msgId=extra?.id||newChatMsgId();
 el('div','vabes-chat-msg-body',m,text);
 if(extra?.warning){el('span','vow-warn',m,extra.warning);}
 if(extra?.forwarded){const c=el('div','vow-cmd',m);c.dataset.cmd=extra.forwarded.id;renderCmd(c,extra.forwarded);}
 if(!extra?.noToolbar)attachChatMessageChrome(m,{msgId,at:extra?.t||Date.now(),feedback:extra?.feedback});
 return m;
}
function renderCmd(node,f){
 const known=state.cmds.get(f.id),reply=known?.reply;
 node.classList.toggle('vow-done',!!reply);node.replaceChildren();
 const head=el('div','',node);el('b','',head,(reply?'✓ ':'→ ')+T('Архитектор','Architect')+' · '+(f.name||f.project||f.key||''));head.append(' ');el('span','vow-id',head,f.id);
 el('div','',node,'«'+String(f.text||known?.text||'').slice(0,220)+'»');
 el('div','vow-mut',node,reply?T('Ответ: ','Reply: ')+reply.text:T('ждёт архитектора — ответ появится здесь','waiting for the architect — the reply will appear here'));
}
function renderLog(){
 if(!log)return;log.replaceChildren();
 if(!state.history.length)bubble('owl',T('Привет! Я на дежурстве — вижу все циклы, даже когда ты спишь. Спроси, что происходит, или дай поручение: передам архитектору.','Hi! I’m on watch — I see every cycle, even while you sleep. Ask what’s happening, or give me an instruction and I’ll pass it to the architect.'));
 for(const h of state.history)bubble(h.role,h.text,h);
 log.scrollTop=log.scrollHeight;
}
function push(role,text,extra={}){const entry={role,text:String(text||''),t:extra.t||Date.now(),id:extra.id||newChatMsgId(),...extra};state.history.push(entry);saveHistory();if(log){const b=bubble(role,text,entry);log.scrollTop=log.scrollHeight;return b;}}
function setBusy(v){state.busy=v;if(send)send.disabled=v||!input.value.trim();if(v&&!typing){typing=el('div','vow-typing',log);typing.innerHTML=T('Сова думает','The owl is thinking')+' <i></i><i></i><i></i>';log.scrollTop=log.scrollHeight;}else if(!v&&typing){typing.remove();typing=null;}const o=owlEl();try{if(v)o?.setEmotion?.('thinking');}catch{}}
async function submit(text){
 const q=String(text??input.value).trim();if(!q||state.busy)return;
 input.value='';input.style.height='auto';stopSpeaking();
 push('me',q);setBusy(true);
 const history=state.history.slice(-11,-1).filter(h=>h.role==='me'||h.role==='owl').map(h=>({role:h.role==='me'?'user':'owl',text:h.text}));
 const r=await api({op:'chat',text:q,history,project:projectSel?.value==='auto'?'':projectSel?.value});
 setBusy(false);
 if(!r||r.ok===false){push('sys',r?.message||T('Сова не ответила.','The owl did not answer.'));restoreMood();return;}
 if(r.forwarded){state.cmds.set(r.forwarded.id,{...r.forwarded,reply:null});}
 push('owl',r.reply,{warning:r.warning||null,forwarded:r.forwarded||null});
 react(r.mood);
 const ow=state.owl,VCs=voiceChrome();
 if(VCs?.shouldSpeakChatReply?VCs.shouldSpeakChatReply({speakReplies:speakReplies(),provider:ow?.voice?.provider||'auto',elevenConfigured:Boolean(ow?.eleven?.configured)}):speakReplies())speak(r.speak||r.reply,{kind:'reply'});
 if(r.forwarded)setTimeout(poll,4000);
}
function react(mood){const o=owlEl();if(!o)return;try{if(mood==='happy'){o.setEmotion?.('happy');o.pulse?.(2.5);}else if(mood==='alert'||mood==='attention')o.pulse?.(2);setTimeout(restoreMood,4500);}catch{}}
function restoreMood(){const o=owlEl();try{if(o&&o.state)o.setStatus?.(o.state);}catch{}}
function openPanel(){build();state.open=true;panel.classList.add('vow-open');panel.setAttribute('aria-hidden','false');renderChrome();renderLog();setTimeout(()=>input.focus({preventScroll:true}),60);void refresh();try{owlEl()?.acknowledge?.();}catch{}return true;}
function closePanel(){if(!panel)return;state.open=false;panel.classList.remove('vow-open');panel.setAttribute('aria-hidden','true');if(ensureLiveBridge()?.isLiveSession?.())ensureLiveBridge().stopLiveConversation();else if(state.listening)toggleMic();try{owlEl()?.button?.focus?.({preventScroll:true});}catch{}}
function toggle(){return state.open?(closePanel(),true):openPanel();}

/* ---------- голос ---------- */
function voiceMode(){const v=state.owl?.voice?.provider||'auto';if(v==='off')return 'off';if(v==='browser')return 'browser';if(state.owl?.eleven?.configured&&v!=='browser')return 'eleven';return 'browser';}
function volume(){const s=dash();const v=Number(s?.volume);return Number.isFinite(v)?Math.max(0,Math.min(1,v)):.8;}
const liveVol=()=>globalThis.VabesLiveSpeechVolume;
function wireLiveVolumeListener(){const L=liveVol();if(!L?.wireOwlChatLiveVolumeListener)return;L.wireOwlChatLiveVolumeListener(doc,state,{liveVolumeModule:L,getCommittedVolume:volume,talk,speechSynthesis});}
wireLiveVolumeListener();
const voiceLive=()=>globalThis.VabesVoiceLive;let liveBridge=null;
function ensureLiveBridge(){if(liveBridge||!mic)return liveBridge;const VL=voiceLive();if(!VL?.createOwlChatVoiceLiveBridge)return null;liveBridge=VL.createOwlChatVoiceLiveBridge({state,mic,stopSpeaking,stopWake,submit,renderChrome,lang,SpeechRecognition:globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition});VL.attachOwlChatVoiceLiveDocumentLifecycle?.(liveBridge,doc);return liveBridge;}
function finishAssistantSpeech(){try{ensureLiveBridge()?.assistantPlaybackFinished?.();}catch{}}
function noteVoicePlayback(usedPath,ttsError){const VC=voiceChrome();if(!VC?.playbackFromSpeakAttempt)return;state.lastVoicePlayback=VC.playbackFromSpeakAttempt({usedPath,ttsError:ttsError||null,lang:lang()});renderChrome();}
function stopSpeaking(){try{state.audio?.pause();}catch{}state.audio=null;state.browserUtterance=null;state.lastVoicePlayback=null;try{speechSynthesis?.cancel();}catch{}talk(0);cancelAnimationFrame(state.talkRaf);const VC=voiceChrome();if(VC?.formatOwlChatModeLine)renderChrome();}
function talk(level){const o=owlEl();try{if(typeof o?.talk==='function')o.talk(level);}catch{}}
function talkLoop(getLevel){cancelAnimationFrame(state.talkRaf);const tick=()=>{const l=getLevel();if(l<0){talk(0);return;}talk(l);state.talkRaf=requestAnimationFrame(tick);};state.talkRaf=requestAnimationFrame(tick);}
async function speak(text,{kind='reply'}={}){
 const t=String(text||'').replace(/\s+/g,' ').trim().slice(0,600);if(!t)return false;wake.pausedUntil=performance.now()+Math.min(30000,1500+t.length*75);
 const mode=voiceMode();if(mode==='off')return false;
 stopSpeaking();
 if(ensureLiveBridge()?.isLiveSession?.()&&kind==='reply')ensureLiveBridge().assistantPlaybackStarted();
 if(mode==='eleven'){
  const r=await api({op:'tts',text:t},{binary:true,timeout:30000});
  if(r?.ok&&r.blob){
   const url=URL.createObjectURL(r.blob),a=new Audio(url);a.volume=volume();state.audio=a;
   let analyser=null;try{state.actx=state.actx||new (globalThis.AudioContext||globalThis.webkitAudioContext)();if(state.actx.state==='suspended')await state.actx.resume();const src=state.actx.createMediaElementSource(a);analyser=state.actx.createAnalyser();analyser.fftSize=512;src.connect(analyser);analyser.connect(state.actx.destination);}catch{analyser=null;}
   const buf=analyser?new Uint8Array(analyser.fftSize):null;
   a.addEventListener('ended',()=>{URL.revokeObjectURL(url);if(state.audio===a){state.audio=null;}talk(0);finishAssistantSpeech();},{once:true});
   noteVoicePlayback('eleven',null);
   try{await a.play();}catch{URL.revokeObjectURL(url);noteVoicePlayback('browser',{code:'play-failed'});finishAssistantSpeech();return speakBrowser(t);}
   talkLoop(()=>{if(state.audio!==a||a.paused||a.ended)return -1;if(!analyser)return .35+.3*Math.abs(Math.sin(performance.now()/90));analyser.getByteTimeDomainData(buf);let s=0;for(const v of buf){const d=(v-128)/128;s+=d*d;}return Math.min(1,Math.sqrt(s/buf.length)*4.2);});
   return true;
  }
  const err=r?.error?{code:r.error}:null;
  noteVoicePlayback('browser',err);
  if(r&&r.error&&!['provider-browser','no-key'].includes(r.error)&&kind==='reply'&&state.open)push('sys',r.message||T('ElevenLabs недоступен — говорю голосом браузера.','ElevenLabs unavailable — using the browser voice.'));
 }
 if(mode==='browser')noteVoicePlayback('browser',{code:'provider-browser'});
 return speakBrowser(t);
}
function pickBrowserVoice(){const vs=globalThis.speechSynthesis?.getVoices?.()||[],L=lang();const want=L==='en'?/^en/i:/^ru/i;const fem=L==='en'?/(female|zira|aria|jenny|libby|sonia|samantha|google uk english female)/i:/(svetlana|irina|dariya|ekaterina|milena|female|google русский)/i;return vs.find(v=>want.test(v.lang)&&fem.test(v.name))||vs.find(v=>want.test(v.lang))||null;}
function speakBrowser(t){
 if(!globalThis.speechSynthesis||voiceMode()==='off')return false;
 const u=new SpeechSynthesisUtterance(t);u.lang=lang()==='en'?'en-US':'ru-RU';const v=pickBrowserVoice();if(v)u.voice=v;u.rate=1.02;u.pitch=1.12;u.volume=volume();state.browserUtterance=u;
 let speaking=true;u.onend=u.onerror=()=>{speaking=false;state.browserUtterance=null;talk(0);finishAssistantSpeech();};
 try{speechSynthesis.cancel();speechSynthesis.speak(u);}catch{return false;}
 talkLoop(()=>speaking?.3+.35*Math.abs(Math.sin(performance.now()/85)):-1);return true;
}
/* Важные события от совы табло: озвучить (по настройкам) и записать в разговор. */
function announce(kind,message){
 if(owlAudio()||eventAnnounce())return announcePolicy(kind,message,{});
 const msg=String(message||'').trim();if(!msg)return;
 const now=Date.now();if(msg===state.lastAnnounceText&&now-state.lastAnnounce<10*60000)return;
 state.lastAnnounceText=msg;state.lastAnnounce=now;
 push('owl',msg,{event:kind});
 const s=dash();if(s&&s.enabled===false)return;if(!eventSpeakEnabled(kind==='alert'?1:2))return;
 if(doc.visibilityState!=='visible')return;
 setTimeout(()=>speak(msg,{kind:'event'}),650);
}

/* ---------- микрофон ---------- */
function toggleMic(ev){
 const bridge=ensureLiveBridge();
 if(bridge?.handleMicClick?.(ev)){renderChrome();return;}
 if(bridge?.isLiveSession?.())return;
 const SR=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;if(!SR)return;
 if(state.listening){try{state.rec?.stop();}catch{}return;}
 stopSpeaking();stopWake();
 const rec=new SR();rec.lang=lang()==='en'?'en-US':'ru-RU';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=1;
 let finalText='';const base=input.value.trim();
 rec.onresult=e=>{let interim='';for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)finalText+=r[0].transcript;else interim+=r[0].transcript;}input.value=(base?base+' ':'')+(finalText+interim).trim();input.dispatchEvent(new Event('input'));};
 rec.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')push('sys',T('Микрофон запрещён в браузере — разреши его для 127.0.0.1.','The microphone is blocked — allow it for 127.0.0.1.'));};
 rec.onend=()=>{state.listening=false;mic.classList.remove('vow-live');renderChrome();if(finalText.trim())submit((base?base+' ':'')+finalText.trim());setTimeout(syncWake,1200);};
 try{rec.start();state.rec=rec;state.listening=true;mic.classList.add('vow-live');renderChrome();}catch{}
}

/* ---------- ответы архитектора и статус ---------- */
async function refresh(){const r=await api({op:'status'},{timeout:15000});if(r?.ok&&r.owl){state.owl=r.owl;ingestCommands(r.owl.commands||[]);renderChrome();renderSettings();}return r;}
function ingestCommands(list){
 for(const c of list){const prev=state.cmds.get(c.id);state.cmds.set(c.id,c);
  if(c.reply&&!state.seen.has(c.id)){state.seen.add(c.id);put('seenReplies',[...state.seen].slice(-200));
   if(prev||Date.now()-Date.parse(String(c.reply.at).replace(' ','T'))<6*3600000){const text=T('Архитектор ответил на «','The architect replied to «')+String(c.text).slice(0,80)+'»: '+c.reply.text;
    if(state.open)push('owl',text,{forwarded:c});else{toast(T('Ответ архитектора','Architect reply'),c.reply.text);state.history.push({role:'owl',text,t:Date.now(),forwarded:c});saveHistory();}
    if(eventSpeakEnabled(2)&&dash()?.enabled!==false)speak(T('Архитектор ответил. ','The architect replied. ')+c.reply.text,{kind:'event'});}}}
 if(log)log.querySelectorAll('.vow-cmd[data-cmd]').forEach(n=>{const c=state.cmds.get(n.dataset.cmd);if(c)renderCmd(n,c);});
}
let toastNode=null,toastTimer=0;
function toast(head,text){
 toastNode?.remove();const o=owlEl(),r=o?.getBoundingClientRect?.();toastNode=el('div','vow-toast',doc.body);toastNode.setAttribute('role','status');toastNode.setAttribute('data-user-content','');el('b','',toastNode,head);el('div','',toastNode,String(text).slice(0,200));
 const w=280;let x=r?r.right+8:innerWidth-w-16,y=r?r.top+8:72;if(x+w>innerWidth-8)x=Math.max(8,(r?r.left:innerWidth)-w-8);Object.assign(toastNode.style,{left:x+'px',top:Math.max(8,y)+'px'});
 toastNode.addEventListener('click',()=>{toastNode?.remove();openPanel();});clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastNode?.remove(),14000);try{o?.pulse?.(2);}catch{}
}
async function poll(){if(doc.visibilityState!=='visible')return;await refresh();}
setInterval(poll,30000);setTimeout(poll,2500);
doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible'){poll();syncWake();}else{stopSpeaking();stopWake();}});setTimeout(syncWake,1500);
let lastLang=lang();new MutationObserver(()=>{const L=lang();if(L===lastLang)return;lastLang=L;renderChrome();renderLog();renderSettings(true);}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
globalThis.speechSynthesis?.addEventListener?.('voiceschanged',()=>{});


/* ---------- позывной (W89, шаг 1): «Сова, …» голосом, только по явному включению ---------- */
const WAKE_DEFAULT={enabled:false,name:''};
function wakeCfg(){const w=get('wake',WAKE_DEFAULT)||WAKE_DEFAULT;return {enabled:w.enabled===true,name:String(w.name||'').trim().slice(0,24)};}
function wakeNames(){const w=wakeCfg();const W=globalThis.VabesOwlWakeNames;if(W?.buildOwlChatWakeNames)return W.buildOwlChatWakeNames(lang(),w.name);const n=w.name.toLowerCase();const base=lang()==='en'?['owl','hey owl']:['сова','совушка'];return [...new Set([n,...base].filter(Boolean))];}
// «Сова, что происходит?» → «что происходит?»; «сова» → '' (ждём следующую фразу); нет позывного → null.
function parseWake(transcript,names){const raw=String(transcript||'').replace(/\s+/g,' ').trim();if(!raw)return null;const low=raw.toLowerCase();for(const name of names){const re=new RegExp('(^|[^\\p{L}])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^\\p{L}])','u'),m=re.exec(low);if(!m)continue;const start=m.index+m[1].length;if(low.slice(0,start).trim().split(' ').filter(Boolean).length>2)continue;return raw.slice(start+name.length).replace(/^[\s,.:;!?—-]+/,'').trim();}return null;}
const wake={rec:null,active:false,restartTimer:0,pill:null,pausedUntil:0};
function wakePillLabels(){const W=globalThis.VabesOwlWakeNames,L=lang();if(W?.formatWakeListeningPillShort&&W?.formatWakeOffHint)return{text:W.formatWakeListeningPillShort(L),title:W.formatWakeOffHint(L)};return{text:'● '+T('Слушаю: скажи «Вабс, …»','Listening: say “Vabes, …”'),title:T('Нажми, чтобы выключить позывной','Click to turn the wake word off')};}
function wakePill(on){if(on&&!wake.pill){wake.pill=el('button','vow-wake',doc.body);wake.pill.type='button';wake.pill.addEventListener('click',()=>{put('wake',{...wakeCfg(),enabled:false});stopWake();renderSettings(true);});}
 if(wake.pill){wake.pill.hidden=!on;const lbl=wakePillLabels();wake.pill.textContent=lbl.text;wake.pill.title=lbl.title;}}
function stopWake(){wake.active=false;clearTimeout(wake.restartTimer);try{wake.rec?.abort();}catch{}wake.rec=null;wakePill(false);}
function startWake(){
 const SR=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition,cfg=wakeCfg();
 if(!SR||!cfg.enabled||doc.visibilityState!=='visible'||state.listening){stopWake();return;}
 if(wake.rec)return;
 const rec=new SR();rec.lang=lang()==='en'?'en-US':'ru-RU';rec.continuous=true;rec.interimResults=false;rec.maxAlternatives=2;
 rec.onresult=e=>{if(performance.now()<wake.pausedUntil)return;for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(!r.isFinal)continue;for(let a=0;a<r.length;a++){const words=parseWake(r[a].transcript,wakeNames());if(words===null)continue;stopWake();openPanel();try{owlEl()?.pulse?.(2);}catch{}
   if(words.length>1)setTimeout(()=>submit(words),120);else{push('owl',T('Слушаю!','Listening!'));setTimeout(()=>{toggleMic();},350);}
   return;}}};
 rec.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){put('wake',{...cfg,enabled:false});stopWake();if(state.open)push('sys',T('Микрофон запрещён — позывной выключен.','Microphone blocked — wake word turned off.'));renderSettings(true);}};
 rec.onend=()=>{wake.rec=null;if(!wakeCfg().enabled||doc.visibilityState!=='visible'||state.listening){wakePill(false);return;}clearTimeout(wake.restartTimer);wake.restartTimer=setTimeout(startWake,400);};
 try{rec.start();wake.rec=rec;wake.active=true;wakePill(true);}catch{wake.rec=null;}
}
function syncWake(){if(wakeCfg().enabled&&doc.visibilityState==='visible'&&!state.listening)startWake();else stopWake();}

/* ---------- настройки: вкладка «Голос и мозг совы» ---------- */
let voicesData=null,setRoot=null,testOut={};
function openVoiceSettings(){closePanel();try{if(typeof openSettingsPage==='function')return openSettingsPage('voice');}catch{}location.hash='settings';}
function tabLabel(){const tab=doc.getElementById('settings-tab-voice');if(tab)tab.textContent=T('Голос и мозг совы','Owl voice & brain');}
function fmtTime(ms){try{return new Date(ms).toLocaleString(lang()==='en'?'en-GB':'ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}catch{return '';}}
function renderSettings(force){
 tabLabel();const host=doc.getElementById('owlVoiceSettings');if(!host)return;const o=state.owl;
 if(!o){if(!host.childNodes.length)host.textContent=T('Загружаю настройки совы…','Loading owl settings…');return;}
 if(setRoot&&host.contains(setRoot)&&!force&&host.contains(doc.activeElement))return;
 host.replaceChildren();setRoot=el('div','vow-set',host);
 const wkNow=wakeCfg();const VC=voiceChrome();const vCard=VC?.voiceModuleCardFromOwlPublic?.(o,{lang:lang(),wakeEnabled:wkNow.enabled,micGranted:null});
 if(vCard){const sum=el('p','vow-module-status settings-note',setRoot);sum.setAttribute('role','status');sum.textContent=[vCard.brain,vCard.voice,vCard.mic,vCard.wake].join(' · ');}
 // Мозг
 const c1=el('section','settings-card',setRoot);const h1=el('div','settings-card-head',c1);el('h2','',h1,T('Мозг совы — Gemini','Owl brain — Gemini'));el('span','settings-badge',h1,o.gemini.configured?T('Подключён','Connected'):T('Не подключён','Not connected'));
 el('p','settings-note',c1,T('Сова отвечает словами по живому табло и понимает поручения. Без ключа она докладывает по шаблону и передаёт только явные команды («Передай архитектору: …»).','The owl answers from the live board and understands instructions. Without a key it reports from templates and forwards only explicit commands (“Tell the architect: …”).'));
 const st1=el('p','vow-state',c1);st1.className='vow-state '+(o.gemini.lastError?'vow-bad':o.gemini.configured?'vow-ok':'vow-mut');st1.textContent=o.gemini.lastError?T('Ошибка: ','Error: ')+(o.gemini.lastError.message||o.gemini.lastError.code):o.gemini.configured?T('Ключ сохранён','Key saved')+(o.gemini.source==='env'?T(' (из переменной окружения)',' (from environment)'):o.gemini.savedAt?' · '+fmtTime(o.gemini.savedAt):'')+' · '+T('модель ','model ')+o.gemini.activeModel:T('Ключа нет.','No key yet.');
 const g=el('div','vow-grid',c1);el('label','',g,T('Ключ Gemini API','Gemini API key')).htmlFor='vowGemKey';const gk=el('input','',g);gk.type='password';gk.id='vowGemKey';gk.autocomplete='off';gk.spellcheck=false;gk.placeholder=o.gemini.configured?T('•••••• сохранён — вставь новый, чтобы заменить','•••••• saved — paste a new one to replace'):'AIza…';
 el('label','',g,T('Модель','Model')).htmlFor='vowGemModel';const gm=el('input','',g);gm.type='text';gm.id='vowGemModel';gm.value=o.gemini.model;gm.setAttribute('list','vowGemModels');const dl=el('datalist','',g);dl.id='vowGemModels';for(const m of (testOut.gemini?.models||[{id:'gemini-flash-latest'}]))el('option','',dl).value=m.id;
 const r1=el('div','vow-row',c1);const sv1=el('button','btn',r1,T('Сохранить','Save'));sv1.type='button';const ts1=el('button','btn',r1,T('Проверить ключ','Test key'));ts1.type='button';if(o.gemini.configured&&o.gemini.source==='file'){const del=el('button','btn',r1,T('Удалить ключ','Remove key'));del.type='button';del.addEventListener('click',()=>saveSettings({clearGemini:true}));}
 const a1=el('a','',r1,T('Где взять ключ ↗','Get a key ↗'));a1.href='https://aistudio.google.com/apikey';a1.target='_blank';a1.rel='noopener noreferrer';
 const fb1=el('p','settings-note settings-feedback',c1,testOut.gemini?.message||'');fb1.setAttribute('role','status');
 sv1.addEventListener('click',()=>saveSettings({geminiKey:gk.value.trim()||undefined,gemini:{model:gm.value.trim()||'gemini-flash-latest'}},fb1));
 ts1.addEventListener('click',async()=>{fb1.textContent=T('Проверяю…','Testing…');const r=await api({op:'test',target:'gemini'});testOut.gemini=r?.gemini||{message:r?.message};fb1.textContent=testOut.gemini?.message||'';if(testOut.gemini?.ok&&testOut.gemini.modelOk===false&&testOut.gemini.suggested)fb1.textContent+=' '+T('Модель не найдена, рекомендую: ','Model not found, suggested: ')+testOut.gemini.suggested;await refresh();renderSettings(true);});
 // DeepSeek API (платные запросы по W162 — ключ здесь, не в чате архитектора)
 const cDs=el('section','settings-card',setRoot);const hDs=el('div','settings-card-head',cDs);el('h2','',hDs,T('Платный API — DeepSeek','Paid API — DeepSeek'));el('span','settings-badge',hDs,o.deepseek?.configured?T('Подключён','Connected'):T('Не подключён','Not connected'));
 el('p','settings-note',cDs,T('Дешёвый платный API для редких запросов (поиск, запасной канал). Ключ хранится только на этом компьютере; планирование архитектора — через подписки Cursor, Codex, Claude.','Low-cost paid API for occasional requests (search, fallback). Key stays on this machine; architect planning uses Cursor, Codex, and Claude subscriptions.');
 const stDs=el('p','vow-state',cDs);const bal=o.deepseek?.balance,balMan=o.deepseek?.balanceManual;stDs.className='vow-state '+(o.deepseek?.lastError?'vow-bad':o.deepseek?.configured?'vow-ok':'vow-mut');
 let stDsTxt=o.deepseek?.lastError?T('Ошибка: ','Error: ')+(o.deepseek.lastError.message||o.deepseek.lastError.code):o.deepseek?.configured?T('Ключ сохранён','Key saved')+(o.deepseek.source==='env'?T(' (из переменной окружения)',' (from environment)'):o.deepseek.savedAt?' · '+fmtTime(o.deepseek.savedAt):''):T('Ключа нет.','No key yet.');
 if(o.deepseek?.configured&&!o.deepseek?.lastError){if(bal?.total!=null)stDsTxt+=` · ${T('баланс','balance')} ${bal.total}${bal.currency?' '+bal.currency:''}`;else if(balMan)stDsTxt+=` · ${T('баланс (вручную)','balance (manual)')}: ${balMan}`;}
 stDs.textContent=stDsTxt;
 const gDs=el('div','vow-grid',cDs);el('label','',gDs,T('Ключ DeepSeek API','DeepSeek API key')).htmlFor='vowDsKey';const dk=el('input','',gDs);dk.type='password';dk.id='vowDsKey';dk.autocomplete='off';dk.spellcheck=false;dk.placeholder=o.deepseek?.configured?T('•••••• сохранён — вставь новый, чтобы заменить','•••••• saved — paste a new one to replace'):'sk-…';
 el('label','',gDs,T('Модель по умолчанию','Default model')).htmlFor='vowDsModel';const dm=el('input','',gDs);dm.type='text';dm.id='vowDsModel';dm.value=o.deepseek?.model||'deepseek-chat';
 el('label','',gDs,T('Баланс (вручную, необязательно)','Balance (manual, optional)')).htmlFor='vowDsBal';const db=el('input','',gDs);db.type='text';db.id='vowDsBal';db.autocomplete='off';db.spellcheck=false;db.placeholder=T('например 12.50 USD','e.g. 12.50 USD');db.value=balMan||'';
 const rDs=el('div','vow-row',cDs);const svDs=el('button','btn',rDs,T('Сохранить','Save'));svDs.type='button';const tsDs=el('button','btn',rDs,T('Проверить ключ и баланс','Test key and balance'));tsDs.type='button';if(o.deepseek?.configured&&o.deepseek?.source==='file'){const delDs=el('button','btn',rDs,T('Удалить ключ','Remove key'));delDs.type='button';delDs.addEventListener('click',()=>saveSettings({clearDeepseek:true}));}
 const aDs=el('a','',rDs,T('Где взять ключ ↗','Get a key ↗'));aDs.href='https://platform.deepseek.com/api_keys';aDs.target='_blank';aDs.rel='noopener noreferrer';
 const fbDs=el('p','settings-note settings-feedback',cDs,testOut.deepseek?.message||'');fbDs.setAttribute('role','status');
 svDs.addEventListener('click',()=>saveSettings({deepseekKey:dk.value.trim()||undefined,deepseek:{model:dm.value.trim()||'deepseek-chat',balanceManual:db.value.trim()}},fbDs));
 tsDs.addEventListener('click',async()=>{fbDs.textContent=T('Проверяю…','Testing…');const r=await api({op:'test',target:'deepseek'});testOut.deepseek=r?.deepseek||{message:r?.message};fbDs.textContent=testOut.deepseek?.message||'';await refresh();renderSettings(true);});
 // Голос
 const c2=el('section','settings-card',setRoot);const h2=el('div','settings-card-head',c2);el('h2','',h2,T('Голос совы — ElevenLabs','Owl voice — ElevenLabs'));el('span','settings-badge',h2,o.eleven.configured?T('Подключён','Connected'):T('Голос браузера','Browser voice'));
 const st2=el('p','vow-state',c2);st2.className='vow-state '+(o.eleven.lastError?'vow-bad':o.eleven.configured?'vow-ok':'vow-mut');const sub=voicesData?.subscription;st2.textContent=o.eleven.lastError?T('Ошибка: ','Error: ')+(o.eleven.lastError.message||o.eleven.lastError.code):o.eleven.configured?T('Ключ сохранён','Key saved')+(o.eleven.source==='env'?T(' (из переменной окружения)',' (from environment)'):o.eleven.savedAt?' · '+fmtTime(o.eleven.savedAt):'')+(sub&&sub.limit?` · ${T('тариф','plan')} ${sub.tier||''}: ${Number(sub.used||0).toLocaleString()} / ${Number(sub.limit).toLocaleString()} ${T('симв.','chars')}`:''):T('Ключа нет — сова говорит голосом браузера.','No key — the owl uses the browser voice.');
 const g2=el('div','vow-grid',c2);el('label','',g2,T('Ключ ElevenLabs','ElevenLabs key')).htmlFor='vowElKey';const ek=el('input','',g2);ek.type='password';ek.id='vowElKey';ek.autocomplete='off';ek.spellcheck=false;ek.placeholder=o.eleven.configured?T('•••••• сохранён — вставь новый, чтобы заменить','•••••• saved — paste a new one to replace'):'sk_…';
 const voices=(voicesData?.voices?.length?voicesData.voices:o.lunaVoices).map(v=>({...v}));
 const mkVoice=(id,label,cur)=>{el('label','',g2,label).htmlFor=id;const wrap=el('div','vow-row',g2);const sel=el('select','',wrap);sel.id=id;for(const v of voices){const op=el('option','',sel,`${v.name}${v.gender?' · '+(v.gender==='female'?T('жен.','female'):v.gender==='male'?T('муж.','male'):v.gender):''}${v.language?' · '+v.language:''}${v.descriptive?' · '+v.descriptive:''}`);op.value=v.id;}if(!voices.some(v=>v.id===cur)){const op=el('option','',sel,cur);op.value=cur;}sel.value=cur;const pv=el('button','btn',wrap,'▶');pv.type='button';pv.title=T('Прослушать образец','Play sample');pv.setAttribute('aria-label',pv.title);pv.addEventListener('click',()=>{const v=voices.find(x=>x.id===sel.value);if(v?.preview){stopSpeaking();const a=new Audio(v.preview);a.volume=volume();state.audio=a;a.play().catch(()=>{});}else if(o.eleven.configured)speakSample(sel.value,id==='vowVoiceEn'?'en':'ru');});return sel;};
 const vr=mkVoice('vowVoiceRu',T('Голос RU','Voice RU'),o.voice.voiceRu),ve=mkVoice('vowVoiceEn',T('Голос EN','Voice EN'),o.voice.voiceEn);
 el('label','',g2,T('Модель голоса','Voice model')).htmlFor='vowElModel';const em=el('select','',g2);em.id='vowElModel';for(const m of o.elevenModels){const op=el('option','',em,m.name);op.value=m.id;}if(![...em.options].some(x=>x.value===o.voice.model)){const op=el('option','',em,o.voice.model);op.value=o.voice.model;}em.value=o.voice.model;
 el('label','',g2,T('Скорость речи','Speech speed')).htmlFor='vowSpeed';const sp=el('input','settings-range',g2);sp.type='range';sp.id='vowSpeed';sp.min='0.8';sp.max='1.2';sp.step='0.05';sp.value=String(o.voice.speed);
 el('label','',g2,T('Лимит символов в день','Daily character limit')).htmlFor='vowDaily';const dc=el('input','',g2);dc.type='number';dc.id='vowDaily';dc.min='0';dc.max='1000000';dc.step='1000';dc.value=String(o.voice.dailyChars);
 el('label','',g2,T('Голос','Voice')).htmlFor='vowProvider';const pr=el('select','',g2);pr.id='vowProvider';for(const [v,l] of [['auto',T('Авто: ElevenLabs, если есть ключ','Auto: ElevenLabs when a key is saved')],['elevenlabs',T('Только ElevenLabs','ElevenLabs only')],['browser',T('Голос браузера (бесплатно)','Browser voice (free)')],['off',T('Без голоса','No voice')]]){const op=el('option','',pr,l);op.value=v;}pr.value=o.voice.provider;
 const cb=(id,label,val)=>{const row=el('label','settings-row',c2);row.htmlFor=id;el('span','',row,label);const i=el('input','',row);i.type='checkbox';i.id=id;i.checked=val;return i;};
 const wakeSettingsLabel=globalThis.VabesOwlWakeNames?.formatWakeSettingsLabel?.(lang())||T('Позывной: слушать «Вабс, …» или «Сова, …» (микрофон включён, пока вкладка открыта)','Wake word: listen for “Vabes, …” or “Owl, …” (mic stays on while this tab is open)');
 const wk=wakeCfg(),wrow=el('label','settings-row',c2);wrow.htmlFor='vowWake';el('span','',wrow,wakeSettingsLabel);const wcb=el('input','',wrow);wcb.type='checkbox';wcb.id='vowWake';wcb.checked=wk.enabled;if(!(globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition)){wcb.disabled=true;wrow.title=T('Браузер не умеет распознавать речь','This browser has no speech recognition');}
 const nrow=el('label','settings-row',c2);nrow.htmlFor='vowWakeName';el('span','',nrow,T('Имя совы для позывного','Owl name for the wake word'));const wn=el('input','',nrow);wn.type='text';wn.id='vowWakeName';wn.maxLength=24;wn.placeholder=T('Сова','Owl');wn.value=wk.name;
 const wsave=()=>{put('wake',{enabled:wcb.checked,name:wn.value.trim()});syncWake();};wcb.addEventListener('change',wsave);wn.addEventListener('change',wsave);
 el('p','settings-note',c2,T('Распознавание речи — сервис браузера (Chrome/Edge отправляет звук в облако распознавания). По умолчанию выключено; когда включено, на экране виден индикатор «Слушаю: скажи „Вабс, …“» — нажми его, чтобы выключить. Живой разговор с перебиванием (Gemini Live, как у Луны) — следующий шаг.','Speech recognition is a browser service (Chrome/Edge send audio to their cloud recogniser). Off by default; when on, a “Listening: say Vabes, …” badge is visible — click it to turn off. Live conversation with barge-in (Gemini Live, like Luna) is the next step.'));
 const sr=cb('vowSpeakReplies',T('Озвучивать ответы в чате','Speak chat replies'),o.voice.speakReplies!==false);
 el('label','',g2,T('Озвучивать события','Announce events')).htmlFor='vowSpeakEventsMode';
 const sem=el('select','',g2);sem.id='vowSpeakEventsMode';
 const evMode=eventAnnounce()?.normalizeSpeakEventsMode(o.voice)||(o.voice.speakEvents===false?'off':'important');
 for(const [v,l] of [['important',T('Важные и ответы архитектора','Important + architect replies')],['all',T('Все события','All events')],['off',T('Выкл','Off')]]){const op=el('option','',sem,l);op.value=v;}sem.value=evMode;
 el('p','settings-note',c2,T(`Сегодня озвучено ${o.usage.ttsChars} симв. (${o.usage.ttsCalls} фраз). Повторы фраз берутся из кэша и не тратят символы.`,`Voiced today: ${o.usage.ttsChars} chars (${o.usage.ttsCalls} phrases). Repeated phrases come from cache for free.`));
 const r2=el('div','vow-row',c2);const sv2=el('button','btn',r2,T('Сохранить','Save'));sv2.type='button';const ts2=el('button','btn',r2,T('Обновить голоса','Refresh voices'));ts2.type='button';const hear=el('button','btn',r2,T('Сказать фразу','Say a phrase'));hear.type='button';if(o.eleven.configured&&o.eleven.source==='file'){const del=el('button','btn',r2,T('Удалить ключ','Remove key'));del.type='button';del.addEventListener('click',()=>saveSettings({clearEleven:true}));}
 const a2=el('a','',r2,T('Где взять ключ ↗','Get a key ↗'));a2.href='https://elevenlabs.io/app/settings/api-keys';a2.target='_blank';a2.rel='noopener noreferrer';
 const fb2=el('p','settings-note settings-feedback',c2,testOut.eleven?.message||'');fb2.setAttribute('role','status');
 sv2.addEventListener('click',()=>saveSettings({elevenKey:ek.value.trim()||undefined,voice:{voiceRu:vr.value,voiceEn:ve.value,model:em.value,speed:Number(sp.value),dailyChars:Number(dc.value),provider:pr.value,speakReplies:sr.checked,speakEventsMode:sem.value,speakEvents:sem.value!=='off'}},fb2));
 ts2.addEventListener('click',async()=>{fb2.textContent=T('Загружаю голоса аккаунта…','Loading account voices…');const r=await api({op:'voices',force:true});if(r?.ok){voicesData=r;fb2.textContent=r.configured?T(`Голосов в аккаунте: ${r.voices.length}. Сверху — самые подходящие сове.`,`Voices in the account: ${r.voices.length}. Best owl matches first.`):(r.message||'');}else fb2.textContent=r?.message||T('Ошибка','Error');renderSettings(true);});
 hear.addEventListener('click',()=>speakSample(null,lang()));
 // Поручения
 const c3=el('section','settings-card',setRoot);const h3=el('div','settings-card-head',c3);el('h2','',h3,T('Поручения архитектору','Commands to the architect'));
 el('p','settings-note',c3,T('Сова записывает поручение в доску проекта (.dispatch/OWNER-ANSWERS.md, строка «КОМАНДА ВЛАДЕЛЬЦА») и в файл вопросов. Архитектор-агент (лейн O) забирает его в ближайшей итерации и отвечает строкой «ОТВЕТ АРХИТЕКТОРА» — ответ появится в разговоре. Секреты в доски не попадают.','The owl writes the command to the project board (.dispatch/OWNER-ANSWERS.md, “OWNER COMMAND” line) and the questions file. The architect agent (lane O) picks it up in its next iteration and replies with an “ARCHITECT REPLY” line — it shows up in the chat. Secrets never reach the boards.'));
 const row3=el('label','settings-row',c3);row3.htmlFor='vowFwd';el('span','',row3,T('Проект по умолчанию','Default project'));const fw=el('select','',row3);fw.id='vowFwd';for(const p of o.projects){const op=el('option','',fw,p.name);op.value=p.key;}fw.value=o.forwardDefault;fw.addEventListener('change',()=>saveSettings({forwardDefault:fw.value}));
 const cm=el('div','',c3);for(const c of (o.commands||[]).slice(0,5)){const n=el('div','vow-cmd'+(c.reply?' vow-done':''),cm);renderCmd(n,c);}
 if(!(o.commands||[]).length)el('p','settings-note',cm,T('Поручений пока не было.','No commands yet.'));
 el('p','settings-note',setRoot,T('Ключи хранятся только на этом компьютере (%LOCALAPPDATA%\\Vabes\\secrets) и больше не показываются. Сова видит только данные табло — не файлы проектов.','Keys stay on this computer only (%LOCALAPPDATA%\\Vabes\\secrets) and are never shown again. The owl only sees board data — not project files.'));
}
async function saveSettings(patch,feedback){
 if(feedback)feedback.textContent=T('Сохраняю…','Saving…');
 const r=await api({op:'save',...patch});
 if(r?.ok){state.owl=r.owl;if(feedback)feedback.textContent=r.message||T('Сохранено.','Saved.');if(patch.elevenKey){voicesData=null;const v=await api({op:'voices',force:true});if(v?.ok)voicesData=v;}renderChrome();renderSettings(true);const fb=setRoot?.querySelectorAll('.settings-feedback');if(fb&&feedback){const i=feedback===fb[0]?0:1;if(fb[i])fb[i].textContent=r.message||'';}}
 else if(feedback)feedback.textContent=r?.message||T('Не удалось сохранить.','Could not save.');
}
async function speakSample(voice,L){const text=L==='en'?'Hi Alex! I am the Vabes owl. Every cycle is under my watch — everything is under control.':'Привет, Алекс! Я сова Vabes. Все циклы у меня на виду — всё под контролем.';if(!voice)return speak(text,{kind:'sample'});stopSpeaking();const r=await api({op:'tts',text,voice,lang:L,preview:true},{binary:true});if(r?.ok&&r.blob){const u=URL.createObjectURL(r.blob),a=new Audio(u);a.volume=volume();state.audio=a;a.addEventListener('ended',()=>URL.revokeObjectURL(u),{once:true});a.play().catch(()=>{});}}
// первая загрузка настроек при открытии вкладки
doc.addEventListener('click',e=>{if(e.target.closest?.('[data-settings-page="voice"]'))setTimeout(async()=>{await refresh();if(state.owl?.eleven?.configured&&!voicesData){const v=await api({op:'voices'});if(v?.ok){voicesData=v;renderSettings(true);}}},30);});
doc.addEventListener('click',async e=>{const btn=e.target.closest?.('.vow-msg [data-chat-act]');if(!btn)return;const card=btn.closest('.vow-msg');const msgId=card?.dataset.chatMsgId||btn.dataset.chatMsgId;const entry=historyEntry(msgId);const text=entry?.text||chatMsgBodyText(card);const act=btn.dataset.chatAct;if(act==='copy'){try{await navigator.clipboard.writeText(text);toast?.(T('Скопировано.','Copied.'));}catch{}}else if(act==='listen')void speak(text,{kind:'reply'});else if(act==='up'||act==='down'){if(entry){entry.feedback=entry.feedback===(act==='up'?'up':'down')?null:(act==='up'?'up':'down');saveHistory();btn.parentElement?.querySelectorAll('[data-chat-act=up],[data-chat-act=down]').forEach(b=>{const on=b.dataset.chatAct==='up'&&entry.feedback==='up'||b.dataset.chatAct==='down'&&entry.feedback==='down';b.setAttribute('aria-pressed',on?'true':'false');});}}});
tabLabel();

globalThis.VabesOwlChat=Object.freeze({open:openPanel,close:closePanel,toggle,announce,announcePolicy,speak,stop:stopSpeaking,refresh,parseWake,wakeNames,syncWake,request:(body,opts)=>api(body,opts),get isOpen(){return state.open;}});
})();
