#!/usr/bin/env node
/** Surgical index.html patches for AUD-05 (do not open the file in an editor). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const indexPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app', 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

const cssNeedle = '.chats-vsc-chat-head-thread{color:var(--vsc-ink);font-weight:600;letter-spacing:-.01em}';
const cssInsert = `${cssNeedle}
.chats-vsc-architect-mode{flex:none;font:600 11px/1 var(--sans);padding:3px 8px;border-radius:999px;border:1px solid var(--vsc-border);background:var(--vsc-sidebar);color:var(--vsc-ink);cursor:pointer}
.chats-vsc-architect-mode[data-mode="work"]{border-color:color-mix(in srgb,var(--brand) 55%,var(--vsc-border));color:var(--brand)}`;
if (!html.includes('.chats-vsc-architect-mode')) {
  assertAtLeast(html, cssNeedle, 1);
  html = html.replace(cssNeedle, cssInsert);
}

const modeFns = `const ARCHITECT_MODE_LS='vabes.architect-mode.v1';
function planningArchitectModeKey(key,threadId){const tid=String(threadId||getPlanningActiveThread(key)||'architect');return ARCHITECT_MODE_LS+'.'+planningMessagesStoreKey(key,tid)+'.'+tid;}
function loadPlanningArchitectMode(key,threadId){return ls(planningArchitectModeKey(key,threadId),'advice')==='work'?'work':'advice';}
function architectModeChipLabels(lang,mode){return mode==='work'?(lang==='en'?['Work','Advice']:['Работа','Совет']):(lang==='en'?['Advice','Work']:['Совет','Работа']);}
function syncArchitectModeChip(key,threadId){const chip=document.querySelector('[data-architect-mode-chip]');if(!chip)return;const mode=loadPlanningArchitectMode(key,threadId);const labels=architectModeChipLabels(LANG,mode);chip.dataset.mode=mode;chip.textContent=labels[0];chip.setAttribute('aria-pressed',mode==='work'?'true':'false');chip.title=mode==='work'?(LANG==='en'?'Work mode: the architect may change files in the project folder.':'Режим «Работа»: архитектор может менять файлы в папке проекта.'):(LANG==='en'?'Advice mode: read-only recommendations.':'Режим «Совет»: только рекомендации без изменений.');}
async function togglePlanningArchitectMode(key,threadId){
 const cur=loadPlanningArchitectMode(key,threadId);
 const next=cur==='work'?'advice':'work';
 if(next==='work'){
  const confirmKey=planningArchitectModeKey(key,threadId)+'.work-confirmed';
  if(ls(confirmKey,'0')!=='1'){
   const folder=(D?.projects||[]).find(p=>p.key===key)?.folder||key;
   const ok=confirm(LANG==='en'?'Work mode allows the architect to change files in:\\n'+folder+'\\n\\nContinue?':'Режим «Работа» позволяет архитектору менять файлы в:\\n'+folder+'\\n\\nПродолжить?');
   if(!ok)return;
   lsSet(confirmKey,'1');
  }
 }
 lsSet(planningArchitectModeKey(key,threadId),next);
 syncArchitectModeChip(key,threadId);
}
`;
if (!html.includes('function loadPlanningArchitectMode')) {
  const fnNeedle = 'function loadPlanningChannel(key){';
  assertAtLeast(html, fnNeedle, 1);
  html = html.replace(fnNeedle, modeFns + fnNeedle);
}

const sendNeedle =
  "try{r=await requestPlanningOwlChat({op:'chat',text:outbound,history,project:key,thread:threadId,chatId:chatIdentity.chatId,passportReady,geminiModel,architectProvider:activeProvider,executorPower,planningHero,architectProjectKeys,context:planContext,fromPlanning:planContext==='planning',orchestrator:threadId==='architect'});}";
const sendRepl =
  "try{r=await requestPlanningOwlChat({op:'chat',text:outbound,history,project:key,thread:threadId,chatId:chatIdentity.chatId,passportReady,geminiModel,architectProvider:activeProvider,architectMode:loadPlanningArchitectMode(key,threadId),executorPower,planningHero,architectProjectKeys,context:planContext,fromPlanning:planContext==='planning',orchestrator:threadId==='architect'});}";
if (!html.includes('architectMode:loadPlanningArchitectMode')) {
  assertAtLeast(html, sendNeedle, 1);
  html = html.replace(sendNeedle, sendRepl);
}

const chipTpl =
  '    <span class="chats-vsc-chat-head-name" title="${chatName}">${chatName}</span>\n    </div>\n    <div class="chats-vsc-chat-head-actions" data-chats-chat-head-actions>';
const chipTplNew =
  '    <span class="chats-vsc-chat-head-name" title="${chatName}">${chatName}</span>\n    </div>\n    <button type="button" class="chats-vsc-architect-mode" data-architect-mode-chip data-mode="advice" aria-pressed="false">${esc(tr(language, \'Совет\', \'Advice\'))}</button>\n    <div class="chats-vsc-chat-head-actions" data-chats-chat-head-actions>';
if (!html.includes('data-architect-mode-chip')) {
  assertAtLeast(html, chipTpl, 1);
  html = html.split(chipTpl).join(chipTplNew);
}

const redrawNeedle = ' redraw=()=>{';
const redrawRepl = ' redraw=()=>{syncArchitectModeChip(key,threadId);';
if (!html.includes('syncArchitectModeChip(key,threadId);')) {
  const idx = html.indexOf('const redraw=()=>{');
  if (idx < 0) throw new Error('redraw block not found');
  html = html.slice(0, idx) + html.slice(idx).replace(redrawNeedle, redrawRepl, 1);
}

const clickGuard =
  "document.addEventListener('click',event=>{const histBtn=event.target.closest?.('[data-planning-chat-history]');";
const clickWithMode =
  "document.addEventListener('click',event=>{const modeChip=event.target.closest?.('[data-architect-mode-chip]');if(modeChip){const key=chatsHubProjectKey();const thread=planningMessagesThreadId(key);void togglePlanningArchitectMode(key,thread);return;}const histBtn=event.target.closest?.('[data-planning-chat-history]');";
if (!html.includes('togglePlanningArchitectMode(key,thread)')) {
  assertAtLeast(html, clickGuard, 1);
  html = html.replace(clickGuard, clickWithMode);
}

const afterRender = 'function renderChatsPage(force){';
const afterRenderRepl =
  "function renderChatsPage(force){const uiKey=chatsHubProjectKey();if(uiKey)syncArchitectModeChip(uiKey,planningMessagesThreadId(uiKey));";
if (!html.includes('syncArchitectModeChip(uiKey,planningMessagesThreadId(uiKey))')) {
  assertAtLeast(html, afterRender, 1);
  html = html.replace(afterRender, afterRenderRepl);
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('AUD-05 index patches applied');

function assertAtLeast(haystack, needle, min) {
  const n = haystack.split(needle).length - 1;
  if (n < min) throw new Error(`Expected at least ${min} match(es) for patch (${n} found)`);
}