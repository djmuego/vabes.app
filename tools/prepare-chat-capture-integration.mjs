import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function once(source, before, after) {
  if(source.includes(after) || source.includes(after.replace(/\n/g,'\r\n')))return source;
  if(source.split(before).length !== 2)throw new Error('Capture integration anchor missing or ambiguous: '+before.slice(0,80));
  return source.replace(before,after);
}
function alreadyWired(source, markers, label) {
  const counts = markers.map(marker => [...source.matchAll(marker)].length);
  if (counts.every(count => count === 0)) return false;
  if (counts.every(count => count === 1)) return true;
  throw new Error('Capture integration incomplete or duplicated: ' + label);
}
const MONITOR_WIRE_MARKERS = [
  /import\s*\{[^}]*createMonitorChatImageRuntime[^}]*\}\s*from/g,
  /\bconst chatImageRuntime\s*=\s*createMonitorChatImageRuntime\s*\(/g,
  /\bchatImageRuntime\.start\s*\(\s*\)\s*;/g,
  /\bCHAT_IMAGE_PATHS\.has\s*\(\s*pathname\s*\)/g,
];
const INDEX_ASSET_MARKERS = [
  /<script defer src="\/chat-workspace\/capture-core\.js"><\/script>/g,
  /<script defer src="\/chat-workspace\/capture-ui\.js"><\/script>/g,
  /<script defer src="\/chat-workspace\/capture-message\.js"><\/script>/g,
  /<script defer src="\/chat-workspace\/capture-workspace\.js"><\/script>/g,
  /m\.kind==='image'&&m\.attachment\?\.id/g,
];
const INDEX_WORKSPACE_MARKERS = [
  /\blet CHATS_CAPTURE_WORKSPACE\s*=\s*null\s*;/g,
  /\bfunction installChatsCapture\s*\(/g,
  /\bCHATS_CAPTURE_WORKSPACE\s*=\s*VabesChatCaptureWorkspace\.install\s*\(/g,
  /document\.addEventListener\(\s*['"]DOMContentLoaded['"]\s*,\s*installChatsCapture/g,
  /\bfunction syncChatsBrowser\s*\(\)\s*\{\s*installChatsCapture\s*\(\s*\)\s*;/g,
];

export function wireCaptureMonitor(source) {
  if (alreadyWired(source, MONITOR_WIRE_MARKERS, 'monitor')) return source;
  source=once(source,"import http from 'node:http';","import http from 'node:http';\nimport { createMonitorChatImageRuntime, CHAT_IMAGE_PATHS } from './lib/monitor-chat-image-runtime.mjs';");
  source=once(source,'const server = http.createServer((req, res) => {',`const chatImageRuntime = createMonitorChatImageRuntime({ token: TOKEN, projects: () => cfg.projects || {}, settings: () => owlBrain.settings(), appDir: here });
chatImageRuntime.start();
const server = http.createServer((req, res) => {`);
  return once(source,"    const pathname = req.url?.split('?')[0];",`    const pathname = req.url?.split('?')[0];
    if (CHAT_IMAGE_PATHS.has(pathname)) {
      return void chatImageRuntime.handle(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, { ok: false, error: 'image-integration-unavailable' }, 503);
      });
    }`);
}
export function wireCaptureIndex(source) {
  const assetsWired = alreadyWired(source, INDEX_ASSET_MARKERS, 'index assets');
  if (!assetsWired) {
    source = once(source, '<script defer src="/chat-workspace/browser.js"></script>', `<script defer src="/chat-workspace/browser.js"></script>
<script defer src="/chat-workspace/capture-core.js"></script>
<script defer src="/chat-workspace/capture-ui.js"></script>
<script defer src="/chat-workspace/capture-message.js"></script>
<script defer src="/chat-workspace/capture-workspace.js"></script>`);
    source = once(source, "data.filter(m=>m&&typeof m.text==='string'&&m.text.trim())", "data.filter(m=>m&&typeof m.text==='string'&&(m.text.trim()||m.kind==='image'&&m.attachment?.id))");
  }
  // The module keeps the composer outside rerendered chat DOM, and rebinds the pencil without losing a crop.
  if (!alreadyWired(source, INDEX_WORKSPACE_MARKERS, 'index workspace')) source = once(source, 'function syncChatsBrowser(){', `// Browser region capture uses its own scoped image ledger and does not control voice.
let CHATS_CAPTURE_WORKSPACE=null;
function installChatsCapture(){
 if(CHATS_CAPTURE_WORKSPACE||!globalThis.VabesChatCaptureWorkspace)return;
 const current=()=>{
  if(SEC!=='chats')return null;
  const uiKey=chatsHubProjectKey(),thread=getPlanningActiveThread(uiKey)||'architect';
  const project=planningBackupProjectKey(uiKey,thread),scope=planningHistoryScope(project,thread);
  const named=VabesChatsHub.ensureActiveChatId({storage:localStorage,scope});
  if(!named.ok)return null;
  const label=VabesChatsHub.getActiveChatMetadata({storage:localStorage,scope})?.name||'Основной диалог';
  const head=document.querySelector('[data-chats-chat-head]');
  const projectLabel=head?.querySelector('.chats-vsc-chat-head-project')?.textContent||project;
  const architectLabel=head?.querySelector('.chats-vsc-chat-head-thread')?.textContent||'Архитектор';
  return {project,thread,chatId:named.chatId,channel:loadPlanningChannel(uiKey)||'auto',label:projectLabel+' · '+label+' · '+architectLabel};
 };
 CHATS_CAPTURE_WORKSPACE=VabesChatCaptureWorkspace.install({token:TOKEN,current,
  prepareChat:async identity=>{
   await ensurePlanningChatBackup(identity.project,identity.thread);
   queuePlanningChatBackup(identity.project,identity.thread);
   await flushPlanningChatBackup(identity.project,identity.thread);
   const id=planningBackupId(identity.project,identity.thread);
   if(PLANNING_BACKUP_DIRTY.has(id)||!PLANNING_BACKUP_LOADED.has(id))throw new Error('backup-unavailable');
  },
  readMessages:identity=>loadProjectPlanningMessages(identity.project,identity.thread),
  saveMessages:(identity,rows)=>saveProjectPlanningMessages(identity.project,rows,identity.thread),
  render:()=>{if(SEC==='chats')renderChatsPage(true);},
 });
}
document.addEventListener('DOMContentLoaded',installChatsCapture,{once:true});
function syncChatsBrowser(){
 installChatsCapture();`);
  return source;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=path.resolve(process.argv[2]||'.'), output=path.resolve(process.argv[3]||path.join(root,'.tmp','chat-capture-candidate'));
 fs.mkdirSync(output,{recursive:true});
 fs.writeFileSync(path.join(output,'index.html'),wireCaptureIndex(fs.readFileSync(path.join(root,'app/index.html'),'utf8')));
 fs.writeFileSync(path.join(output,'monitor.mjs'),wireCaptureMonitor(fs.readFileSync(path.join(root,'app/monitor.mjs'),'utf8')));
 console.log('Capture index/monitor candidates prepared; shared sources unchanged.');
}
