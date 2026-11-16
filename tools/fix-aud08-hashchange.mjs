import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const old =
  "window.addEventListener('hashchange',()=>{if(!chatServiceV2Enabled())return;globalThis.VabesChatsConvPage?.detach?.();});";
const neu =
  "typeof window!=='undefined'&&window.addEventListener('hashchange',()=>{if(!chatServiceV2Enabled())return;globalThis.VabesChatsConvPage?.detach?.();});";
if (html.includes(old)) html = html.replace(old, neu);
fs.writeFileSync(htmlPath, html);
console.log('hashchange guarded');