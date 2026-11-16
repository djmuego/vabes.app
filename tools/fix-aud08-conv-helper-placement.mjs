import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const blockStart = 'function chatServiceV2Enabled(){return D?.owl?.settings?.chat?.serviceV2===true;}';
const blockEnd = 'async function submitProjectPlanningMessageConv(key,bundle,opts){';
const startIdx = html.indexOf(blockStart);
const submitIdx = html.indexOf('async function submitProjectPlanningMessage(key,bundle');
if (startIdx < 0 || submitIdx < 0) throw new Error('anchors missing');

let endIdx = html.indexOf(blockEnd, startIdx);
if (endIdx < 0) throw new Error('conv block end missing');
endIdx = html.indexOf('\n}', endIdx) + 2;
const block = html.slice(startIdx, endIdx);

// Remove block from renderChatsPage region (keep one copy only)
let without = html.slice(0, startIdx) + html.slice(endIdx);
if (without.indexOf(blockStart) >= 0) {
  throw new Error('duplicate conv block remains');
}

if (!without.includes(blockStart)) {
  without = without.replace(
    'async function submitProjectPlanningMessage(key,bundle,{projectOnly=false}={}){',
    `${block}\nasync function submitProjectPlanningMessage(key,bundle,{projectOnly=false}={}){`,
  );
}

fs.writeFileSync(htmlPath, without);
console.log('moved conv helper block before submit');