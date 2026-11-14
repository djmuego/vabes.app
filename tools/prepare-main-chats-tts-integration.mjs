/** Reviewable transformations only. Shared-file owner applies these; importing never writes files. */
function chatsTtsEdit(source, edits) {
  const crlf = source.includes('\r\n');
  let next = source.replace(/\r\n/g, '\n');
  for (const [before, after] of edits) {
    const count = next.split(before).length - 1;
    if (count !== 1) throw new Error(`MAIN-CHATS-TTS anchor expected once, found ${count}: ${before.slice(0, 95)}`);
    next = next.replace(before, after);
  }
  return crlf ? next.replace(/\n/g, '\r\n') : next;
}

export function patchMainChatsTtsBundler(source) {
  if (source.includes('chats-voice-integration.mjs')) return source;
  return chatsTtsEdit(source, [
    ["const voicePath = path.join(root, 'app', 'lib', 'chats-voice-controller.mjs');", "const voicePath = path.join(root, 'app', 'lib', 'chats-voice-controller.mjs');\nconst ttsPath = path.join(root, 'app', 'lib', 'chats-tts-client.mjs');\nconst voiceIntegrationPath = path.join(root, 'app', 'lib', 'chats-voice-integration.mjs');"],
    ["${fs.readFileSync(voicePath, 'utf8')}", "${fs.readFileSync(voicePath, 'utf8')}\\n${fs.readFileSync(ttsPath, 'utf8')}\\n${fs.readFileSync(voiceIntegrationPath, 'utf8')}"],
    ['  createChatsVoiceController,', '  createChatsVoiceController,\n  createChatsVoiceIntegration,\n  chatsVoiceErrorText,\n  chatsVoicePlaybackText,'],
  ]);
}

export function patchMainChatsTtsController(source) {
  if (source.includes('// Preserve the playback/thinking phase while toggling the microphone.')) return source;
  return chatsTtsEdit(source, [
    ["      notify('mic-off');\n    } else if (state !== 'speaking' && state !== 'thinking') {", "      // Preserve the playback/thinking phase while toggling the microphone.\n      if (!utterance && state !== 'thinking') notify('mic-off');\n    } else if (!utterance && state !== 'thinking') {"],
    ["    next.onerror = () => {\n      if (active && utterance === next && currentSpeech === speechGeneration) fail('speech-failed');", "    next.onerror = (event) => {\n      if (active && utterance === next && currentSpeech === speechGeneration) fail(event?.error || 'speech-failed');"],
    ["    try {\n      synthesis.speak(next);\n      notify('speaking');", "    try {\n      notify('speaking');\n      if (!active || utterance !== next || currentSpeech !== speechGeneration) return { ok: false, error: 'session-off' };\n      synthesis.speak(next);"],
    ["    try { synthesis.cancel(); } catch {}\n    armRecognition(generation);\n    return { ok: true };", "    try { synthesis.cancel(); } catch {}\n    if (micMuted) notify('mic-off');\n    else armRecognition(generation);\n    return { ok: true };"],
  ]);
}

/** Keep the existing stale-ticket fixture focused on ticket ownership; new tests exercise real audio. */
export function patchMainChatsPlaybackTests(source) {
  if (source.includes('// MAIN-CHATS-TTS fixture bridge')) return source;
  return chatsTtsEdit(source, [
    ["  section('async function submitProjectPlanningMessage(', 'function parseRouteHash('),", "  section('async function submitProjectPlanningMessage(', 'function parseRouteHash('),\n  section(' let CHAT_MESSAGE_SPEECH=null;', \" document.addEventListener('click',async event=>{const btn=\"),"],
    ['    TextEncoder, console, document: doc,', '    TextEncoder, console, document: doc, window: { addEventListener() {} },'],
    ['    VabesChatsHub: { createChatsVoiceController },', `    // MAIN-CHATS-TTS fixture bridge: ticket tests use immediate fake playback; integration tests cover real MP3 lifecycle.
    VabesChatsHub: { createChatsVoiceController, createChatsVoiceIntegration: () => ({
      synthesis: { speak(value) { spoken.push(value); }, cancel() {} }, Utterance, cancel() {},
    }) },`],
  ]);
}

export function patchMainChatsTtsIndex(source) {
  if (source.includes('await ensurePlanningChatBackup(key,threadId);') && !source.includes('const voiceRequestCall=')) {
    source = chatsTtsEdit(source, [
      [" if(!key||!outbound||PLANNING_BUSY)return false;\n await ensurePlanningChatBackup(key,threadId);", " if(!key||!outbound||PLANNING_BUSY)return false;\n const voiceRequestCall=CHATS_VOICE_MODE==='call'&&CHATS_VOICE?.active?CHATS_VOICE_CALL:null;\n await ensurePlanningChatBackup(key,threadId);"],
      [' const voiceTurn=captureChatsVoiceTurn(key,threadId);', ' const voiceTurn=voiceRequestCall&&voiceRequestCall===CHATS_VOICE_CALL?captureChatsVoiceTurn(key,threadId):null;'],
    ]);
  }
  if (source.includes('function getChatsTtsBridge(){')) return source;
  return chatsTtsEdit(source, [
    ['let CHATS_VOICE_CALL=null,CHATS_VOICE_TURN=null;', `let CHATS_VOICE_CALL=null,CHATS_VOICE_TURN=null;
let CHATS_VOICE_CHAT=null,CHATS_TTS_BRIDGE=null,CHATS_VOICE_ERROR='';
function getChatsTtsBridge(){
 if(CHATS_TTS_BRIDGE)return CHATS_TTS_BRIDGE;
 const make=globalThis.VabesChatsHub?.createChatsVoiceIntegration;
 if(typeof make!=='function')return null;
 CHATS_TTS_BRIDGE=make({
  getToken:()=>TOKEN,
  synthesis:globalThis.speechSynthesis,Utterance:globalThis.SpeechSynthesisUtterance,
  onPlayback:event=>{
   if(event.state==='error')CHATS_VOICE_ERROR=event.code||'speech-failed';
   else if(event.state==='preparing'||event.state==='playing')CHATS_VOICE_ERROR='';
   syncChatsVoiceUi();
  },
 });
 return CHATS_TTS_BRIDGE;
}`],
    ['function syncChatsVoiceTurn(){\n const ticket=CHATS_VOICE_TURN;', `function syncChatsVoiceTurn(){
 if(CHATS_VOICE?.active&&CHATS_VOICE_MODE==='call'&&CHATS_VOICE_CHAT&&(SEC!=='chats'||CHATS_VOICE_CHAT!==chatsVoiceChatIdentity())){
  CHATS_VOICE.stop();return;
 }
 if(CHAT_MESSAGE_SPEECH&&(CHAT_MESSAGE_SPEECH.section!==SEC||CHAT_MESSAGE_SPEECH.chat!==chatsVoiceChatIdentity()))stopChatMessageSpeech();
 const ticket=CHATS_VOICE_TURN;`],
    [" const statusLine=globalThis.VabesChatsHub?.callLobbyStatusText?.(LANG,state,!!CHATS_VOICE?.micMuted)||'';", " const speechLine=globalThis.VabesChatsHub?.chatsVoicePlaybackText?.(CHATS_TTS_BRIDGE?.playback,LANG)||'';\n const voiceError=CHATS_VOICE_ERROR?globalThis.VabesChatsHub?.chatsVoiceErrorText?.(CHATS_VOICE_ERROR,LANG):'';\n const statusLine=voiceError||speechLine||globalThis.VabesChatsHub?.callLobbyStatusText?.(LANG,state,!!CHATS_VOICE?.micMuted)||'';"],
    ["if(status){status.textContent=onCall?statusLine:", "if(status){status.textContent=voiceError||speechLine||(onCall?statusLine:"],
    ["state==='speaking'?(LANG==='en'?'Speaking':'Отвечаю'):'';status.hidden=!status.textContent;}", "state==='speaking'?(LANG==='en'?'Speaking':'Отвечаю'):'');status.hidden=!status.textContent;}"],
    [" if(typeof factory!=='function')return null;\n CHATS_VOICE=factory({", " if(typeof factory!=='function')return null;\n const audio=getChatsTtsBridge();if(!audio)return null;\n CHATS_VOICE=factory({"],
    ['  synthesis:globalThis.speechSynthesis,\n  Utterance:globalThis.SpeechSynthesisUtterance,', '  synthesis:audio.synthesis,\n  Utterance:audio.Utterance,'],
    ["   CHATS_VOICE_CALL=Object.freeze({});CHATS_VOICE_TURN=null;", "   CHATS_VOICE_CALL=Object.freeze({});CHATS_VOICE_TURN=null;CHATS_VOICE_CHAT=null;"],
    ["   setSec('chats');\n   CHATS_CALL_LOBBY_COLLAPSED=false;", "   setSec('chats');\n   CHATS_VOICE_CHAT=chatsVoiceChatIdentity();\n   CHATS_CALL_LOBBY_COLLAPSED=false;"],
    ["   if(state==='error')toast(LANG==='en'?`Voice error: ${detail||'unknown'}`:`Ошибка голоса: ${detail||'неизвестно'}`);", "   if(state==='error'){CHATS_VOICE_ERROR=detail||'speech-failed';toast(globalThis.VabesChatsHub?.chatsVoiceErrorText?.(CHATS_VOICE_ERROR,LANG)||CHATS_VOICE_ERROR);}"],
    ["   if(state==='idle'||state==='error'){CHATS_VOICE_MODE=null;CHATS_VOICE_CALL=null;CHATS_VOICE_TURN=null;}", "   if(state==='idle'||state==='error'){CHATS_VOICE_MODE=null;CHATS_VOICE_CALL=null;CHATS_VOICE_TURN=null;CHATS_VOICE_CHAT=null;}"],
    ['function endChatsCall(){\n CHATS_VOICE_CALL=null;CHATS_VOICE_TURN=null;', 'function endChatsCall(){\n stopChatMessageSpeech();CHATS_TTS_BRIDGE?.cancel();\n CHATS_VOICE_CALL=null;CHATS_VOICE_TURN=null;CHATS_VOICE_CHAT=null;'],
    [' CHATS_VOICE_MODE=mode;\n CHATS_VOICE_CALL=', " stopChatMessageSpeech();CHATS_VOICE_ERROR='';CHATS_VOICE_CHAT=chatsVoiceChatIdentity();\n CHATS_VOICE_MODE=mode;\n CHATS_VOICE_CALL="],
    ["function setSec(v){if(v!=='chats'", "function setSec(v){if(v!==SEC)stopChatMessageSpeech();if(v!=='chats'"],
    [oldMessageSpeech, newMessageSpeech],
  ]);
}

const oldMessageSpeech = ` let CHAT_MESSAGE_SPEECH=null;
 function playChatMessageText(text,button){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){toast(LANG==='en'?'Speech is unavailable in this browser.':'Озвучка недоступна в этом браузере.');return;}
  if(CHAT_MESSAGE_SPEECH?.button===button){speechSynthesis.cancel();CHAT_MESSAGE_SPEECH=null;button.setAttribute('aria-pressed','false');return;}
  CHAT_MESSAGE_SPEECH?.button?.setAttribute('aria-pressed','false');
  speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=LANG==='en'?'en-US':'ru-RU';
  utterance.rate=1;
  const voice=speechSynthesis.getVoices().find(item=>item.lang?.toLowerCase().startsWith(LANG==='en'?'en':'ru'));
  if(voice)utterance.voice=voice;
  CHAT_MESSAGE_SPEECH={button,utterance};
  button.setAttribute('aria-pressed','true');
  const clear=()=>{if(CHAT_MESSAGE_SPEECH?.utterance===utterance)CHAT_MESSAGE_SPEECH=null;button.setAttribute('aria-pressed','false');};
  utterance.onend=clear;utterance.onerror=clear;
  speechSynthesis.speak(utterance);
 }`;

const newMessageSpeech = ` let CHAT_MESSAGE_SPEECH=null;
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
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopChatMessageSpeech();});
 window.addEventListener('pagehide',stopChatMessageSpeech);`;
