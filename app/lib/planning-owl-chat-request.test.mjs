import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlanningOwlChatCallOrigin,
  buildPlanningOwlChatPack,
  peekPlanningVoiceTurn,
  requestPlanningOwlChatHttp,
} from './planning-owl-chat-request.mjs';
import { OWL_API_BODY_LIMIT_BYTES } from './owl-api-transport.mjs';

test('applyPlanningOwlChatCallOrigin defaults chat when no voice turn', () => {
  const out = applyPlanningOwlChatCallOrigin({ op: 'chat', text: 'hi' }, () => null);
  assert.equal(out.via, 'chat');
  assert.equal(out.voice, false);
});

test('peekPlanningVoiceTurn reuses the active ticket without minting', () => {
  const call = { id: 'call-1' };
  const ticket = Object.freeze({ call, chat: 'vabes|architect' });
  const runtime = {
    voiceRequestCall: call,
    CHATS_VOICE_CALL: call,
    CHATS_VOICE_TURN: ticket,
    chatsVoiceChatIdentity: (key, threadId) => `${key}|${threadId}`,
  };
  const peeked = peekPlanningVoiceTurn({ op: 'chat', project: 'vabes', thread: 'architect' }, runtime);
  assert.equal(peeked, ticket);
  const pack = applyPlanningOwlChatCallOrigin(
    { op: 'chat', project: 'vabes', thread: 'architect' },
    (body) => peekPlanningVoiceTurn(body, runtime),
  );
  assert.equal(pack.via, 'voice');
  assert.equal(runtime.CHATS_VOICE_TURN, ticket);
});

test('peekPlanningVoiceTurn rejects ticket for another chat', () => {
  const call = { id: 'call-1' };
  const runtime = {
    voiceRequestCall: call,
    CHATS_VOICE_CALL: call,
    CHATS_VOICE_TURN: Object.freeze({ call, chat: 'other|thread' }),
    chatsVoiceChatIdentity: (key, threadId) => `${key}|${threadId}`,
  };
  const peeked = peekPlanningVoiceTurn({ op: 'chat', project: 'vabes', thread: 'architect' }, runtime);
  assert.equal(peeked, null);
  const pack = applyPlanningOwlChatCallOrigin(
    { op: 'chat', project: 'vabes', thread: 'architect' },
    (body) => peekPlanningVoiceTurn(body, runtime),
  );
  assert.equal(pack.via, 'chat');
  assert.equal(pack.voice, false);
});

test('peekPlanningVoiceTurn rejects request outside the active call', () => {
  const call = { id: 'call-1' };
  const otherCall = { id: 'call-2' };
  const runtime = {
    voiceRequestCall: otherCall,
    CHATS_VOICE_CALL: call,
    CHATS_VOICE_TURN: Object.freeze({ call, chat: 'vabes|architect' }),
    chatsVoiceChatIdentity: (key, threadId) => `${key}|${threadId}`,
  };
  const peeked = peekPlanningVoiceTurn({ op: 'chat', project: 'vabes', thread: 'architect' }, runtime);
  assert.equal(peeked, null);
  const pack = applyPlanningOwlChatCallOrigin(
    { op: 'chat', project: 'vabes', thread: 'architect' },
    (body) => peekPlanningVoiceTurn(body, runtime),
  );
  assert.equal(pack.via, 'chat');
  assert.equal(pack.voice, false);
});

test('requestPlanningOwlChatHttp rejects oversized packs before fetch', async () => {
  const pack = buildPlanningOwlChatPack({ op: 'chat', text: 'ю'.repeat(600_000) }, 'ru');
  const out = await requestPlanningOwlChatHttp({ pack, token: 't' });
  assert.equal(out.ok, false);
  assert.equal(out.error, 'too-large');
  assert.match(out.message, /Сообщение слишком большое/);
});

test('requestPlanningOwlChatHttp maps HTTP 500 text body', async () => {
  const pack = buildPlanningOwlChatPack({ op: 'status' }, 'en');
  const out = await requestPlanningOwlChatHttp({
    pack,
    token: 't',
    fetchFn: async () => ({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      headers: { get: () => 'text/plain' },
      text: async () => 'provider exploded',
    }),
  });
  assert.equal(out.ok, false);
  assert.match(out.message, /^HTTP 500:/);
});

test('requestPlanningOwlChatHttp uses VabesOwlChat shim when present', async () => {
  const seen = [];
  const pack = buildPlanningOwlChatPack({ op: 'ping' }, 'ru');
  const out = await requestPlanningOwlChatHttp({
    pack,
    token: 't',
    owlChatRequest: async (body, opts) => {
      seen.push({ body, opts });
      return { ok: true, reply: 'pong' };
    },
  });
  assert.equal(out.reply, 'pong');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].opts.timeout, 270_000);
});