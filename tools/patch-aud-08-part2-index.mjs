/** Surgical index.html patches for AUD-08 part 2 (scope 5–10 wiring). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

function replaceOnce(old, neu, label) {
  if (!html.includes(old)) {
    if (html.includes(neu.split('\n')[0])) return;
    throw new Error(`patch miss: ${label}`);
  }
  const count = html.split(old).length - 1;
  if (count !== 1) throw new Error(`patch not unique: ${label} (${count})`);
  html = html.replace(old, neu);
}

const scriptMarker = '<!-- AUD-08 conv scripts -->';
if (!html.includes(scriptMarker)) {
  const anchor = '<script defer src="/chat-workspace/browser.js"></script>';
  if (!html.includes(anchor)) throw new Error('browser.js script tag missing');
  html = html.replace(
    anchor,
    `${scriptMarker}
<script src="/chats-conv-client.js" defer></script>
<script src="/chats-conv-page.js" defer></script>
${anchor}`,
  );
}

if (!html.includes('function chatServiceV2Enabled()')) {
  const anchor = 'function renderChatsPage(force){';
  html = html.replace(
    anchor,
    `function chatServiceV2Enabled(){return D?.owl?.settings?.chat?.serviceV2===true;}
function convSidebarStoreView(conversationId){
 if(!chatServiceV2Enabled()||!globalThis.VabesChatsConvClient)return null;
 const client=globalThis.__vabesConvUiClient;
 return client?.store?.snapshot?.(conversationId)||null;
}
async function ensureChatsConvScripts(){
 if(!chatServiceV2Enabled())return;
 if(globalThis.VabesChatsConvPage&&globalThis.VabesChatsConvClient)return;
 if(!globalThis.VabesChatMarkdown){try{const m=await import('./lib/chat-markdown.mjs');globalThis.VabesChatMarkdown=m;}catch{}}
 if(globalThis.VabesChatsConvPage&&globalThis.VabesChatsConvClient)return;
 const text=(ru,en)=>LANG==='en'?en:ru;
 toast(text('Модуль бесед не загрузился.','Conversation module did not load.'));
}
async function bootChatsConvThread(key,threadId,ctx){
 if(!chatServiceV2Enabled())return;
 await ensureChatsConvScripts();
 if(!globalThis.VabesChatsConvPage)return;
 const scope=planningHistoryScope(key,threadId);
 if(!globalThis.__vabesConvUiClient&&globalThis.VabesChatsConvClient){
  globalThis.__vabesConvUiClient=globalThis.VabesChatsConvClient.createChatsConvClient({getToken:()=>TOKEN,origin:location.origin});
 }
 await globalThis.VabesChatsConvPage.ensureThreadBooted({
  storage:localStorage,getToken:()=>TOKEN,origin:location.origin,fetch,
  projectKey:key,threadId, historyScope:scope,
  companion:planningCompanionLabel(),threadHeroId:loadPlanningHero(key),
  activeChannels:[loadPlanningChannel(key)],
  esc,language:LANG,
  syncSidebarBusy:(conversationId,view)=>{syncChatsConvSidebarDot(key,threadId,view);},
  onUserAccepted:(text)=>{try{captureChatsVoiceTurn(key,threadId);}catch{}},
  onAssistantFinal:(text)=>{
   speakChatsVoiceTurn(CHATS_VOICE_MODE==='call'?CHATS_VOICE_CALL:null,text);
   try{if(globalThis.document?.querySelector?.('vabes-owl')?.pulse)globalThis.document.querySelector('vabes-owl').pulse(2);}catch{}
   try{globalThis.VabesOwlChat?.refresh?.();}catch{}
  },
  scrollToEnd:()=>{scrollPlanningChatToEnd();scrollChatsHubToEnd();},
 });
 if(ctx&&globalThis.VabesChatsConvPage.refreshIncrementalTranscript){
  globalThis.VabesChatsConvPage.refreshIncrementalTranscript({esc,language:LANG},ctx);
 }
}
function syncChatsConvSidebarDot(key,threadId,view){
 const dot=document.querySelector('[data-chats-thread="'+threadId+'"][data-chats-project="'+key+'"] [data-chats-busy-dot]');
 if(dot)dot.hidden=!view?.busy;
 const unread=document.querySelector('[data-chats-thread="'+threadId+'"][data-chats-project="'+key+'"] [data-chats-unread-dot]');
 if(unread)unread.hidden=!view?.unread;
}
async function submitProjectPlanningMessageConv(key,bundle,opts){
 const outbound=typeof bundle==='string'?bundle:String(bundle?.outbound||'').trim();
 const display=typeof bundle==='string'?bundle:String(bundle?.display||outbound).trim();
 key=resolvePlanningProjectKey(key);
 const threadId=planningMessagesThreadId(key);
 if(!key||!outbound)return false;
 const scope=planningHistoryScope(key,threadId);
 const input=document.querySelector('[data-planning-form][data-planning-key="'+key+'"] [data-planning-input]');
 const clearCompose=()=>{if(input)input.value='';};
 const res=await globalThis.VabesChatsConvPage.submitMessage({
  projectKey:key,threadId,historyScope:scope,outbound,display,
  esc,language:LANG,storage:localStorage,getToken:()=>TOKEN,origin:location.origin,fetch,
  companion:planningCompanionLabel(),threadHeroId:loadPlanningHero(key),
  activeChannels:[loadPlanningChannel(key)],
  provider:planningRouteToArchitectProvider(loadPlanningChannel(key)),
  mode:loadPlanningArchitectMode(key,threadId),power:loadPlanningExecutorPower(key),
  onUserAccepted:()=>{try{captureChatsVoiceTurn(key,threadId);}catch{}},
  scrollToEnd:()=>{scrollPlanningChatToEnd();scrollChatsHubToEnd();},
 });
 if(res.ok){clearCompose();return true;}
 if(input)input.value=display||outbound;
 toast(LANG==='en'?'Message was not sent. Try again.':'Сообщение не отправилось. Повтори.');
 return false;
}
${anchor}`,
  );
}

replaceOnce(
  ` const threadId=planningMessagesThreadId(key);
 if(!key||!outbound||PLANNING_BUSY)return false;`,
  ` const threadId=planningMessagesThreadId(key);
 if(chatServiceV2Enabled()){await ensureChatsConvScripts();if(globalThis.VabesChatsConvPage)return submitProjectPlanningMessageConv(key,bundle,opts);}
 if(!key||!outbound||PLANNING_BUSY)return false;`,
  'v2 send branch',
);

if (!html.includes('bootChatsConvThread(key,planningActiveThread')) {
  replaceOnce(
    ' const messages=loadProjectPlanningMessages(key,planningActiveThread);',
    ' const messages=chatServiceV2Enabled()?[]:loadProjectPlanningMessages(key,planningActiveThread);\n void bootChatsConvThread(key,planningActiveThread,{messages,projectKey:key,companion:planningCompanionLabel(),threadHeroId:loadPlanningHero(key),activeChannels:[loadPlanningChannel(key)]});',
    'conv boot on render',
  );
}

if (!html.includes('globalThis.VabesChatsConvPage?.detach')) {
  replaceOnce(
    'function parseRouteHash(raw){',
    `window.addEventListener('hashchange',()=>{if(!chatServiceV2Enabled())return;globalThis.VabesChatsConvPage?.detach?.();});
function parseRouteHash(raw){`,
    'detach on route',
  );
}

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('AUD-08 part 2 index patches applied');