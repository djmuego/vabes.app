/** One-shot: strip W89 drawer embed + vow-panel owl chat from app/index.html (W175). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const indexPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app', 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

const drawerBlock =
  /<!-- VABES_OWL_CHAT_DRAWER_RUNTIME_START -->[\s\S]*?<!-- VABES_OWL_CHAT_DRAWER_RUNTIME_END -->\r?\n?/;
if (!drawerBlock.test(html)) {
  console.error('drawer block not found');
  process.exit(1);
}
html = html.replace(drawerBlock, '');

const stub = `/* Vabes owl slide-out chat removed (W175) — shim for /api/owl + navigation to Чаты */
(() => {'use strict';
if(globalThis.VabesOwlChat)return;
const lang=()=>document.documentElement.lang==='en'?'en':'ru';
function goChats(){try{if(typeof setSec==='function'){setSec('chats');return true;}}catch{}return false;}
async function request(body,opts){
  const ctl=new AbortController();
  const ms=Number(opts?.timeout);
  const t=Number.isFinite(ms)&&ms>0?setTimeout(()=>ctl.abort(),ms):null;
  try{
    const r=await fetch('/api/owl',{method:'POST',headers:{'content-type':'application/json','x-loops-token':typeof TOKEN!=='undefined'?TOKEN:''},body:JSON.stringify(body),signal:opts?.signal||ctl.signal});
    return await r.json();
  }finally{if(t)clearTimeout(t);}
}
globalThis.VabesOwlChat=Object.freeze({
  open:goChats,close:()=>{},toggle:goChats,openHub:goChats,
  announce:()=>{},announcePolicy:()=>{},
  speak:async()=>{},stop:()=>{},refresh:async()=>{},
  parseWake:()=>null,wakeNames:()=>[],syncWake:()=>{},
  request,
  get isOpen(){return false},
});
})();`;

const owlPanel =
  /\/\* Vabes · чат с совой[\s\S]*?globalThis\.VabesOwlChat=Object\.freeze\(\{[\s\S]*?\}\);\r?\n\}\)\(\);/;
if (!owlPanel.test(html)) {
  console.error('owl chat panel block not found');
  process.exit(1);
}
html = html.replace(owlPanel, stub);

fs.writeFileSync(indexPath, html);
console.log('index.html: drawer removed, owl panel replaced with shim');
