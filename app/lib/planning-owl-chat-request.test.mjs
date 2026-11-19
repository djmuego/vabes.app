import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlanningOwlChatCallOrigin,
  buildPlanningOwlChatPack,
  requestPlanningOwlChatHttp,
} from './planning-owl-chat-request.mjs';
import { OWL_API_BODY_LIMIT_BYTES } from './owl-api-transport.mjs';

test('applyPlanningOwlChatCallOrigin defaults chat when no voice turn', () => {
  const out = applyPlanningOwlChatCallOrigin({ op: 'chat', text: 'hi' }, () => null);
  assert.equal(out.via, 'chat');
  assert.equal(out.voice, false);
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