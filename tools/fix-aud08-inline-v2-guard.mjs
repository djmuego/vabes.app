import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const inlineGuard = 'D?.owl?.settings?.chat?.serviceV2===true';
html = html.replace(
  'if(chatServiceV2Enabled()){await ensureChatsConvScripts();if(globalThis.VabesChatsConvPage)return submitProjectPlanningMessageConv(key,bundle,opts);}',
  `if(${inlineGuard}){await ensureChatsConvScripts();if(globalThis.VabesChatsConvPage)return submitProjectPlanningMessageConv(key,bundle,opts);}`,
);

// Define helpers before renderChatsPage for page boot path hoisting
if (!html.includes('function chatServiceV2Enabled(){return D?.owl?.settings?.chat?.serviceV2===true;}')) {
  html = html.replace(
    'function renderChatsPage(force){',
    'function chatServiceV2Enabled(){return D?.owl?.settings?.chat?.serviceV2===true;}\nfunction renderChatsPage(force){',
  );
}

// Remove duplicate chatServiceV2Enabled from conv helper block (keep one before render)
const dup = `function chatServiceV2Enabled(){return D?.owl?.settings?.chat?.serviceV2===true;}\n`;
const first = html.indexOf(dup);
const second = html.indexOf(dup, first + dup.length);
if (second > 0) {
  html = html.slice(0, second) + html.slice(second + dup.length);
}

fs.writeFileSync(htmlPath, html);
console.log('inline v2 guard on submit');