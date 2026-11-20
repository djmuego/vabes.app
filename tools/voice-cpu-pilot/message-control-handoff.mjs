import { prepareMessagePage } from './prepare-message-playback.mjs';

export const controlStyle = `[data-message-provider-control]{display:flex;flex:none;align-items:center;flex-wrap:wrap;gap:6px 10px;padding:6px 12px;border-bottom:1px solid var(--line);color:var(--mut);font:inherit;font-size:12px}
[data-message-provider-control] select{font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:6px;padding:5px 8px;max-width:100%;min-height:32px}
[data-message-provider-control] select:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
[data-message-provider-unavailable]{font-size:11px}`;

export const controlGlue = `// VOICE-MESSAGE-CONTROL-1120: separate message control, no call or project-menu ownership.
function syncChatMessageProviderControl(){
 const host=document.getElementById('chatsHubHost');
 const head=host?.querySelector('[data-chats-chat-head]');
 if(!head)return;
 let panel=host.querySelector('[data-message-provider-control]');
 if(!panel){
  panel=document.createElement('label');panel.dataset.messageProviderControl='1';
  const caption=document.createElement('span');caption.textContent='Озвучка сообщений';
  const select=document.createElement('select');select.dataset.messageProvider='1';select.setAttribute('aria-label','Движок озвучки сообщений');
  for(const [value,text] of [['local','Локально (CPU)'],['elevenlabs','ElevenLabs (платно)'],['off','Выключено']]){
   const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);
  }
  select.addEventListener('change',()=>{
   try{selectChatMessageSpeechProvider(select.value);}
   catch(error){toast(globalThis.VabesMessagePlayback?.messagePlaybackErrorText(error?.code)||'Локальная озвучка недоступна.');}
   syncChatMessageProviderControl();
  });
  const unavailable=document.createElement('span');unavailable.dataset.messageProviderUnavailable='1';unavailable.setAttribute('role','status');unavailable.textContent='Модуль озвучки недоступен';
  panel.append(caption,select,unavailable);head.after(panel);
 }
 const select=panel.querySelector('[data-message-provider]');
 select.value=CHAT_MESSAGE_AUDIO?.provider||'local';
 select.disabled=typeof globalThis.VabesMessagePlayback?.createMessagePlayback!=='function';
 panel.querySelector('[data-message-provider-unavailable]').hidden=!select.disabled;
}

let CHAT_MESSAGE_RETURN=null;
function rememberChatMessageReturn(){
 if(SEC!=='chats')return;
 const project=chatsHubProjectKey(),thread=getPlanningActiveThread(project);
 CHAT_MESSAGE_RETURN=project&&thread?{project,thread,focus:CHATS_NAV_FOCUS,identity:chatsVoiceChatIdentity(project,thread)}:null;
}
function restoreChatMessageReturn(){
 const ticket=CHAT_MESSAGE_RETURN;CHAT_MESSAGE_RETURN=null;
 if(!ticket)return false;
 const projectExists=projectPowerList().some(project=>project.key===ticket.project);
 const threadExists=['architect','project-architect'].includes(ticket.thread)||loadPlanningThreadsMeta(ticket.project).some(thread=>thread.id===ticket.thread&&!thread.archived);
 if(!projectExists||!threadExists||!ticket.identity||chatsVoiceChatIdentity(ticket.project,ticket.thread)!==ticket.identity){
  toast('Предыдущий диалог изменился или недоступен. Открыт чат метаархитектора.');return false;
 }
 setChatsHubProjectKey(ticket.project);setChatsNavFocus(ticket.focus);setPlanningActiveThread(ticket.project,ticket.thread);
 return true;
}
`;

const moduleReady = 'globalThis.VabesMessagePlayback = messagePlayback;';
const renderer = ' syncChatsVoiceUi();\n CHATS_STATUS_POLL_SIG=chatsHubLanePollSig(key);';
const navLeave = 'function setSec(v){if(v!==SEC)stopChatMessageSpeech();';
const navReturn = "if(v==='chats'){openChatsWithMetaArchitect();renderChatsPage(true);}";
const edits = [
  [moduleReady, `${moduleReady}\nglobalThis.syncChatMessageProviderControl?.();`],
  ['<script type="module" data-message-playback="1119">', `<style data-message-control="1120">${controlStyle}</style>\n<script type="module" data-message-playback="1119">`],
  [' let CHAT_MESSAGE_SPEECH=null,CHAT_MESSAGE_AUDIO=null;', `${controlGlue}\n let CHAT_MESSAGE_SPEECH=null,CHAT_MESSAGE_AUDIO=null;`],
  [renderer, ' syncChatsVoiceUi();\n syncChatMessageProviderControl();\n CHATS_STATUS_POLL_SIG=chatsHubLanePollSig(key);'],
  [navLeave, 'function setSec(v){if(v!==SEC){rememberChatMessageReturn();stopChatMessageSpeech();}'],
  [navReturn, "if(v==='chats'){if(!restoreChatMessageReturn())openChatsWithMetaArchitect();renderChatsPage(true);}"],
];

/** A proposed shared-owner patch only; no writes and no navigation/provider side effects. */
export function prepareMessageControlPage(source, { projectNavigation = false } = {}) {
  const scopedReturn = `if(v==='chats'){
 if(projectChatKey){setChatsHubProjectKey(projectChatKey);setChatsNavFocus('project');setPlanningActiveThread(projectChatKey,PROJECT_ARCHITECT_THREAD_ID);}
 else openChatsWithMetaArchitect();renderChatsPage(true);
}`;
  const selectedEdits = projectNavigation ? edits.map(([before, next]) => {
    if (before === navLeave) return ["function setSec(v,projectChatKey=''){if(v!==SEC)stopChatMessageSpeech();",
      "function setSec(v,projectChatKey=''){if(v!==SEC||projectChatKey){rememberChatMessageReturn();stopChatMessageSpeech();}"];
    if (before === navReturn) return [scopedReturn, scopedReturn
      .replace('if(projectChatKey){', 'if(projectChatKey){CHAT_MESSAGE_RETURN=null;')
      .replace('else openChatsWithMetaArchitect();', 'else if(!restoreChatMessageReturn())openChatsWithMetaArchitect();')];
    return [before, next];
  }) : edits;
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const normalized = source.replaceAll('\r\n', '\n');
  if (normalized.includes('\r')) throw Error('Invalid line endings');
  const counts = selectedEdits.map(([, next]) => normalized.split(next).length - 1);
  if (counts.every(count => count === 1)) {
    const rest = selectedEdits.reduce((text, [, next]) => text.replace(next, ''), normalized);
    if (selectedEdits.some(([before]) => rest.includes(before))) throw Error('Duplicate message control source');
    return source;
  }
  if (counts.some(count => count > 0) || normalized.includes('VOICE-MESSAGE-CONTROL-1120')) throw Error('Partial or duplicate message control');
  let candidate = prepareMessagePage(source).replaceAll('\r\n', '\n');
  for (const [before, next] of selectedEdits) {
    if (candidate.split(before).length !== 2) throw Error('Missing or duplicate message control anchor');
    candidate = candidate.replace(before, next);
  }
  return candidate.replaceAll('\n', eol);
}

/** Boundaries identify existing production functions without evaluating the full app. */
export function extractFunction(page, name, nextName) {
  const start = page.indexOf(`function ${name}(`);
  const end = page.indexOf(`\nfunction ${nextName}(`, start);
  if (start < 0 || end < 0) throw Error(`Missing function anchors: ${name}`);
  return page.slice(start, end);
}
