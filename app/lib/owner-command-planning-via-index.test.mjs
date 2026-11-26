import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { applyPlanningOwlChatCallOrigin } from './planning-owl-chat-request.mjs';

test('applyPlanningOwlChatCallOrigin passes via voice when resolver returns a turn', () => {
  const out = applyPlanningOwlChatCallOrigin(
    { op: 'chat', project: 'vabes', thread: 'architect' },
    () => ({ id: 't1' }),
  );
  assert.equal(out.via, 'voice');
  assert.equal(out.voice, true);
});

test('applyPlanningOwlChatCallOrigin keeps explicit via and rejects mutation dropping voice', () => {
  const explicit = applyPlanningOwlChatCallOrigin({ op: 'chat', via: 'chat', voice: false }, () => ({ id: 't1' }));
  assert.equal(explicit.via, 'chat');
  assert.equal(explicit.voice, false);
});

test('embedded planning owl request adds call origin inside the generated block only', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const start = html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_START -->');
  const end = html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_END -->');
  assert.ok(start >= 0 && end > start, 'planning owl marker block');
  const block = html.slice(start, end);
  assert.match(block, /applyPlanningOwlChatCallOrigin/);
  assert.match(block, /resolvePlanningVoiceTurn/);
  const submit = html.indexOf('async function submitProjectPlanningMessage(');
  const submitEnd = html.indexOf('function parseRouteHash(', submit);
  const section = html.slice(submit, submitEnd);
  assert.doesNotMatch(section, /via:voiceTurn/);
});

test('resolvePlanningVoiceTurn in the embed does not mint a second ticket', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const start = html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_START -->');
  const end = html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_END -->');
  const block = html.slice(start, end);
  const resolver = block.match(/function resolvePlanningVoiceTurn\([\s\S]*?\n\}/)?.[0] ?? '';
  assert.ok(resolver.length > 0, 'resolvePlanningVoiceTurn');
  assert.doesNotMatch(resolver, /captureChatsVoiceTurn/);
  assert.match(resolver, /CHATS_VOICE_TURN/);
});

test('planning owl request preserves the voice ticket for speak after pack build', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const block = html.slice(
    html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_START -->'),
    html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_END -->'),
  );
  const helpers = [
    'function buildPlanningOwlChatPack',
    'function applyPlanningOwlChatCallOrigin',
    'function resolvePlanningVoiceTurn',
  ].map((needle) => {
    const start = block.indexOf(needle);
    const end = block.indexOf('\n}', start) + 2;
    assert.ok(start >= 0, needle);
    return block.slice(start, end);
  }).join('\n');
  const spoke = [];
  const ctx = {
    console,
    SEC: 'chats',
    CHATS_VOICE_MODE: 'call',
    CHATS_VOICE: { active: true, speak: (text) => { spoke.push(text); return { ok: true }; } },
    CHATS_VOICE_CALL: 'call-fixture',
    voiceRequestCall: 'call-fixture',
    CHATS_VOICE_TURN: null,
    globalThis: {},
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(`function chatsVoiceChatIdentity(key,threadId){return key+'|'+threadId;}
function captureChatsVoiceTurn(key,threadId){
 if(SEC!=='chats'||CHATS_VOICE_MODE!=='call'||!CHATS_VOICE?.active||!CHATS_VOICE_CALL)return null;
 const chat=chatsVoiceChatIdentity(key,threadId); if(!chat)return null;
 return CHATS_VOICE_TURN=Object.freeze({call:CHATS_VOICE_CALL,controller:CHATS_VOICE,chat});
}
function speakChatsVoiceTurn(ticket,text){
 if(!ticket||ticket!==CHATS_VOICE_TURN)return false;
 CHATS_VOICE_TURN=null;
 return ticket.controller.speak(text)?.ok===true;
}
${helpers}
globalThis.probe=(key,threadId)=>{
 const voiceTurn=captureChatsVoiceTurn(key,threadId);
 const pack=buildPlanningOwlChatPack(applyPlanningOwlChatCallOrigin({op:'chat',project:key,thread:threadId,text:'hi'},resolvePlanningVoiceTurn),'ru');
 return {voiceTurn,pack,speakOk:speakChatsVoiceTurn(voiceTurn,'reply')};
};`, ctx);
  const out = ctx.probe('vabes', 'architect');
  assert.equal(out.pack.via, 'voice');
  assert.equal(out.pack.voice, true);
  assert.equal(out.speakOk, true);
  assert.equal(ctx.CHATS_VOICE_TURN, null);
  assert.deepEqual(spoke, ['reply']);
});

function vmPlanningVoiceProbe(setupLines, key, threadId, { captureFirst = false } = {}) {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const block = html.slice(
    html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_START -->'),
    html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_END -->'),
  );
  const helpers = [
    'function buildPlanningOwlChatPack',
    'function applyPlanningOwlChatCallOrigin',
    'function resolvePlanningVoiceTurn',
  ].map((needle) => {
    const start = block.indexOf(needle);
    const end = block.indexOf('\n}', start) + 2;
    return block.slice(start, end);
  }).join('\n');
  const ctx = {
    console,
    SEC: 'chats',
    CHATS_VOICE_MODE: 'call',
    CHATS_VOICE: { active: true, speak: () => ({ ok: true }) },
    CHATS_VOICE_CALL: 'call-fixture',
    voiceRequestCall: 'call-fixture',
    CHATS_VOICE_TURN: null,
    globalThis: {},
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(`function chatsVoiceChatIdentity(key,threadId){return key+'|'+threadId;}
function captureChatsVoiceTurn(key,threadId){
 if(SEC!=='chats'||CHATS_VOICE_MODE!=='call'||!CHATS_VOICE?.active||!CHATS_VOICE_CALL)return null;
 const chat=chatsVoiceChatIdentity(key,threadId); if(!chat)return null;
 return CHATS_VOICE_TURN=Object.freeze({call:CHATS_VOICE_CALL,controller:CHATS_VOICE,chat});
}
function speakChatsVoiceTurn(ticket,text){
 if(!ticket||ticket!==CHATS_VOICE_TURN)return false;
 CHATS_VOICE_TURN=null;
 return ticket.controller.speak(text)?.ok===true;
}
${helpers}
${setupLines}
globalThis.probe=(key,threadId)=>{
 ${captureFirst ? 'captureChatsVoiceTurn(key,threadId);' : ''}
 const pack=buildPlanningOwlChatPack(applyPlanningOwlChatCallOrigin({op:'chat',project:key,thread:threadId,text:'hi'},resolvePlanningVoiceTurn),'ru');
 return {pack};
};`, ctx);
  return ctx.probe(key, threadId);
}

test('resolvePlanningVoiceTurn does not treat another chat ticket as voice', () => {
  const out = vmPlanningVoiceProbe(
    `CHATS_VOICE_TURN=Object.freeze({call:CHATS_VOICE_CALL,controller:CHATS_VOICE,chat:'other|thread'});`,
    'vabes',
    'architect',
  );
  assert.equal(out.pack.via, 'chat');
  assert.equal(out.pack.voice, false);
});

test('resolvePlanningVoiceTurn does not treat voice outside the active call as voice', () => {
  const out = vmPlanningVoiceProbe(
    `voiceRequestCall='other-call';
CHATS_VOICE_TURN=Object.freeze({call:CHATS_VOICE_CALL,controller:CHATS_VOICE,chat:'vabes|architect'});`,
    'vabes',
    'architect',
  );
  assert.equal(out.pack.via, 'chat');
  assert.equal(out.pack.voice, false);
});