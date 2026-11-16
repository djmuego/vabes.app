import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(
  /<script type="module">import\{renderChatMarkdown as r\}from '\.\/lib\/chat-markdown\.mjs';globalThis\.VabesChatMarkdown=\{renderChatMarkdown:r\};<\/script>\n?/,
  '',
);
const old = `async function ensureChatsConvScripts(){
 if(!chatServiceV2Enabled())return;
 if(globalThis.VabesChatsConvPage&&globalThis.VabesChatsConvClient)return;
 const text=(ru,en)=>LANG==='en'?en:ru;`;
const neu = `async function ensureChatsConvScripts(){
 if(!chatServiceV2Enabled())return;
 if(!globalThis.VabesChatMarkdown){try{const m=await import('./lib/chat-markdown.mjs');globalThis.VabesChatMarkdown=m;}catch{}}
 if(globalThis.VabesChatsConvPage&&globalThis.VabesChatsConvClient)return;
 const text=(ru,en)=>LANG==='en'?en:ru;`;
if (html.includes(old)) html = html.replace(old, neu);
fs.writeFileSync(htmlPath, html);
console.log('fixed module tag');