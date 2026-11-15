import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTelegramBotInbound, parseTelegramBotCommand } from './telegram-bot-inbound.mjs';

const TEST_TOKEN = '123456789:OFFLINE_TEST_TOKEN_ONLY_ABCDEFGHIJKLMN';
const testRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.tmp');

test('parseTelegramBotCommand accepts safe owner commands', () => {
  assert.deepEqual(parseTelegramBotCommand('/help'), { command: 'help' });
  assert.deepEqual(parseTelegramBotCommand('/ping'), { command: 'ping' });
  assert.deepEqual(parseTelegramBotCommand('/stop 12'), { command: 'stop', lane: 12 });
  assert.deepEqual(parseTelegramBotCommand('/answer vabes CMD-1 готово'), { command: 'answer', project: 'vabes', id: 'CMD-1', text: 'готово' });
  assert.equal(parseTelegramBotCommand('/stop xx').code, 'bad-lane');
});

test('inbound tick ignores non-owner private chats', async (t) => {
  const dir = fs.mkdtempSync(path.join(testRoot, 'tg-bot-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const stateFile = path.join(dir, 'telegram-bot-state.json');
  const requests = [];
  const updates = [
    { update_id: 10, message: { message_id: 1, chat: { id: 999, type: 'private' }, from: { id: 111111 }, text: '/ping' } },
    { update_id: 11, message: { message_id: 2, chat: { id: 555, type: 'private' }, from: { id: 42424242 }, text: '/ping' } },
  ];
  let cursor = 0;
  const bot = createTelegramBotInbound({
    stateFile,
    getRuntime: () => ({ token: TEST_TOKEN, ownerUserId: '42424242', botControlEnabled: true }),
    fetchImpl: async (url, init) => {
      const method = new URL(url).pathname.split('/').at(-1);
      const payload = JSON.parse(init.body);
      requests.push({ method, payload });
      if (method === 'getUpdates') {
        const slice = updates.slice(cursor);
        cursor = updates.length;
        return { ok: true, json: async () => ({ ok: true, result: slice }) };
      }
      return { ok: true, json: async () => ({ ok: true, result: { message_id: 99 } }) };
    },
    handlers: { ping: async () => 'ok' },
  });
  const result = await bot.tick();
  assert.equal(result.ok, true);
  assert.equal(requests.filter((r) => r.method === 'sendMessage').length, 1);
  assert.equal(requests.find((r) => r.method === 'sendMessage').payload.chat_id, 555);
});
