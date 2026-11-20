/** Pure handoff transforms. Importing or calling these functions never writes files. */
const oldMessage = ` let CHAT_MESSAGE_SPEECH=null;
 function stopChatMessageSpeech(){
  const current=CHAT_MESSAGE_SPEECH;CHAT_MESSAGE_SPEECH=null;
  if(current){current.button?.setAttribute('aria-pressed','false');CHATS_TTS_BRIDGE?.cancel();}
 }
 function playChatMessageText(text,button){
  if(CHAT_MESSAGE_SPEECH?.button===button){stopChatMessageSpeech();return;}
  stopChatMessageSpeech();
  if(CHATS_VOICE?.active)CHATS_VOICE.stop();
  const audio=getChatsTtsBridge();
  if(!audio){toast(LANG==='en'?'Voice module is unavailable.':'Голосовой модуль недоступен.');return;}
  CHATS_VOICE_ERROR='';
  const ticket={button,chat:chatsVoiceChatIdentity(),section:SEC};CHAT_MESSAGE_SPEECH=ticket;
  button.setAttribute('aria-pressed','true');
  const clear=()=>{if(CHAT_MESSAGE_SPEECH===ticket){CHAT_MESSAGE_SPEECH=null;button.setAttribute('aria-pressed','false');syncChatsVoiceUi();}};
  audio.speak(text,{language:LANG}).then(clear,error=>{
   if(CHAT_MESSAGE_SPEECH!==ticket)return;
   CHATS_VOICE_ERROR=error?.code||'speech-failed';
   toast(globalThis.VabesChatsHub?.chatsVoiceErrorText?.(CHATS_VOICE_ERROR,LANG)||CHATS_VOICE_ERROR);clear();
  });
 }
`;

export const messageGlue = ` // VOICE-MESSAGE-INTEGRATION-1119: message-only provider selection.
 let CHAT_MESSAGE_SPEECH=null,CHAT_MESSAGE_AUDIO=null;
 function getChatMessageAudio(){
  if(CHAT_MESSAGE_AUDIO)return CHAT_MESSAGE_AUDIO;
  const api=globalThis.VabesMessagePlayback;
  if(!api)return null;
  CHAT_MESSAGE_AUDIO=api.createMessagePlayback({
   getToken:()=>TOKEN,
   createElevenClient:options=>{
    const make=globalThis.VabesChatsHub?.createChatsVoiceIntegration;
    if(typeof make!=='function')throw Object.assign(new Error('message-reserve-unavailable'),{code:'message-reserve-unavailable'});
    return make(options);
   },
  });
  return CHAT_MESSAGE_AUDIO;
 }
 // Called only by an explicit message-provider control owned by the shared UI lane.
 function selectChatMessageSpeechProvider(provider){
  const audio=getChatMessageAudio();
  if(!audio)throw Object.assign(new Error('local-unavailable'),{code:'local-unavailable'});
  const selected=audio.selectProvider(provider);stopChatMessageSpeech();return selected;
 }
 function stopChatMessageSpeech(){
  const current=CHAT_MESSAGE_SPEECH;CHAT_MESSAGE_SPEECH=null;
  current?.button?.setAttribute('aria-pressed','false');CHAT_MESSAGE_AUDIO?.cancel();
 }
 function playChatMessageText(text,button){
  if(CHAT_MESSAGE_SPEECH?.button===button){stopChatMessageSpeech();return;}
  stopChatMessageSpeech();
  if(CHATS_VOICE?.active)CHATS_VOICE.stop();
  const audio=getChatMessageAudio();
  if(!audio){toast('Локальная озвучка недоступна. Проверьте установку и запуск пилота.');return;}
  CHATS_VOICE_ERROR='';
  const ticket={button,chat:chatsVoiceChatIdentity(),section:SEC};CHAT_MESSAGE_SPEECH=ticket;
  button.setAttribute('aria-pressed','true');
  const clear=()=>{if(CHAT_MESSAGE_SPEECH===ticket){CHAT_MESSAGE_SPEECH=null;button.setAttribute('aria-pressed','false');syncChatsVoiceUi();}};
  audio.speak(text,{language:LANG}).then(clear,error=>{
   if(CHAT_MESSAGE_SPEECH!==ticket)return;
   toast(globalThis.VabesMessagePlayback.messagePlaybackErrorText(error?.code));clear();
  });
 }
`;

function occurrences(text, value) { return text.split(value).length - 1; }
function transform(source, edits, label, legacy) {
  if (typeof source !== 'string' || /\r(?!\n)/.test(source) || (source.includes('\r\n') && /(?<!\r)\n/.test(source))) throw new Error(`${label}: mixed or invalid line endings`);
  if (source.includes('\r\n')) edits = edits.map(pair => pair.map(text => text.replaceAll('\n', '\r\n')));
  if (legacy.some(value => source.includes(value))) throw new Error(`${label}: prior pilot patch present; reconcile instead of stacking`);
  const applied = edits.map(([, next]) => occurrences(source, next));
  if (applied.every(n => n === 1)) {
    const remainder = edits.reduce((text, [, next]) => text.replace(next, ''), source);
    if (edits.some(([before]) => remainder.includes(before))) throw new Error(`${label}: duplicate source anchor`);
    return source;
  }
  if (applied.some(n => n > 0)) throw new Error(`${label}: partial or duplicate handoff`);
  for (const [before, next] of edits) {
    if (occurrences(source, before) !== 1) throw new Error(`${label}: missing or duplicate source anchor`);
    source = source.replace(before, next);
  }
  return source;
}

const headAnchor = '</head><body class="nav-top" data-source-file="app/index.html">';
const pageEdits = [[headAnchor, `<script type="module" data-message-playback="1119">
import * as messagePlayback from '/voice-cpu-pilot/message-playback.mjs';
globalThis.VabesMessagePlayback = messagePlayback;
</script>
${headAnchor}`], [oldMessage, messageGlue]];

export function prepareMessagePage(source) {
  if (occurrences(source, 'let CHAT_MESSAGE_SPEECH=') !== 1) throw new Error('index.html: missing or duplicate message declaration');
  return transform(source, pageEdits, 'index.html', ['VabesLocalMessagePlayback', 'CHAT_MESSAGE_LOCAL_AUDIO']);
}

const monitorHead = '// Vabes local cycle dashboard. Physical workspace: D:\\project\\vabes.app.';
const monitorInit = 'const localSttApi = createLocalSttApi({ token: TOKEN });';
const monitorRoute = "    const pathname = req.url?.split('?')[0];";
const monitorEdits = [
  [monitorHead, `import { createCpuEngine } from '../tools/voice-cpu-pilot/engine.mjs';
import { createMessagePlaybackHandler } from '../tools/voice-cpu-pilot/message-playback-api.mjs';
${monitorHead}`],
  [monitorInit, `// VOICE-MESSAGE-INTEGRATION-1119: explicit local paths; worker starts on first playback.
const messagePlaybackEngine = createCpuEngine({ python: process.env.VABES_PILOT_PYTHON, model: process.env.VABES_PILOT_MODEL });
const messagePlaybackHandler = createMessagePlaybackHandler({ engine: messagePlaybackEngine, token: TOKEN, getPort: () => PORT });
process.once('exit', () => { void messagePlaybackEngine.close(); });
${monitorInit}`],
  [monitorRoute, `${monitorRoute}
    if (['/api/tts', '/voice-cpu-pilot/client.mjs', '/voice-cpu-pilot/message-playback.mjs'].includes(pathname)) {
      return void messagePlaybackHandler(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, { error: 'local-unavailable' }, 503);
        else if (!res.writableEnded) res.end();
      });
    }`],
];

export function prepareMessageMonitor(source) {
  return transform(source, monitorEdits, 'monitor.mjs', ['messageCpuEngine', 'messageCpuHandler']);
}

/** Extract the real button handler and lifecycle glue for offline execution. */
export function messageFixtureSource(page) {
  const start = page.indexOf(' // VOICE-MESSAGE-INTEGRATION-1119: message-only');
  const end = page.indexOf('\nfunction closeChatsComposeOverflowMenus(){', start);
  if (start < 0 || end < 0) throw new Error('Missing production message fixture anchors');
  return page.slice(start, end);
}
