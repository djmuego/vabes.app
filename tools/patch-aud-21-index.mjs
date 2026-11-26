/** Surgical index.html patches for AUD-21 part 1. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AUD21_MIN_TARGET_CSS } from '../app/lib/ui-layout-min-targets.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

function replaceOnce(old, neu, label) {
  if (!html.includes(old)) {
    if (html.includes(neu)) return;
    throw new Error(`patch miss: ${label}`);
  }
  html = html.replace(old, neu);
}

const marker = '/* AUD-21-P1 min interactive targets */';
if (!html.includes(marker)) {
  const anchor = '/* AUD-05 architect-mode chip */';
  if (html.includes(anchor)) {
    html = html.replace(anchor, `${AUD21_MIN_TARGET_CSS}\n${anchor}`);
  } else {
    const styleEnd = html.indexOf('</style>');
    if (styleEnd < 0) throw new Error('style block missing');
    html = html.slice(0, styleEnd) + `\n${AUD21_MIN_TARGET_CSS}\n` + html.slice(styleEnd);
  }
}

replaceOnce(
  "renderTelegramSettings();renderAttentionPolicySettings();renderSettingsNavigation();",
  "renderOwlVoiceSettings();renderTelegramSettings();renderAttentionPolicySettings();renderSettingsNavigation();",
  'renderSettings call',
);

if (!html.includes('async function renderOwlVoiceSettings')) {
  const anchor = 'function renderSettings(){';
  const fn = `
async function renderOwlVoiceSettings(){
 const host=$('owlVoiceSettings');if(!host)return;
 const en=LANG==='en';
 if(!window.__vabesOwlVoiceWire){try{window.__vabesOwlVoiceWire=await import('./lib/owl-voice-settings-wire.mjs');}catch{host.textContent=en?'Voice settings module did not load.':'Модуль настроек голоса не загрузился.';return;}}
 const doc=window.__vabesOwlVoiceWire.buildVoiceSettingsDocument({lang:en?'en':'ru',owl:D?.owl,wakeEnabled:!!(window.VabesDashboard?.status?.wakeEnabled),micGranted:window.VabesDashboard?.status?.micGranted??null});
 host.replaceChildren();host.insertAdjacentHTML('beforeend',doc.html);
}
`;
  html = html.replace(anchor, fn + anchor);
}

if (!html.includes('header-disk-sensor.mjs')) {
  const anchor = 'function renderHeaderSystemSensors(){';
  const inject = `
let __headerDiskSensor;
async function headerDiskSensorMod(){if(__headerDiskSensor)return __headerDiskSensor;try{__headerDiskSensor=await import('./lib/header-disk-sensor.mjs');}catch{}return __headerDiskSensor;}
`;
  html = html.replace(anchor, inject + anchor);
  replaceOnce(
    "    ['disk','D:',disk,en?'Used space on disk D:':'Занято места на диске D:'],",
    "    ['disk','D:',disk,null],",
    'disk title placeholder',
  );
  replaceOnce(
    `  const readings=visible.map(([key,label,value,title])=>[key,label,formatMachineUsagePercent(value),title]);`,
    `  const diskMod=await headerDiskSensorMod();
  const diskTitle=diskMod?diskMod.diskSensorTooltip(D?.machine?.disk,en?'en':'ru'):(en?'Used space on disk D:':'Занято места на диске D:');
  const diskWarn=diskMod&&diskMod.diskSensorWarn(disk);
  const readings=visible.map(([key,label,value,title])=>{
   if(key==='disk')return [key,label,formatMachineUsagePercent(value),diskTitle];
   return [key,label,formatMachineUsagePercent(value),title];
  });`,
    'disk tooltip',
  );
  replaceOnce(
    'function renderHeaderSystemSensors(){',
    'async function renderHeaderSystemSensors(){',
    'async sensors',
  );
  replaceOnce(
    `    \`<span class="header-sys-sensor" data-sensor="\${key}" title="\${esc(title)}"><span>\${label}</span> <b>\${reading}</b></span>\``,
    `    \`<span class="header-sys-sensor\${key==='disk'&&diskWarn?' header-sys-sensor--warn':''}" data-sensor="\${key}" title="\${esc(title)}"><span>\${label}</span> <b>\${reading}</b></span>\``,
    'disk warn class',
  );
}

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('patch-aud-21-index: OK');