import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHATS_ACTIVE_META_PREFIX,
  CHATS_HISTORY_PREFIX,
  ensureActiveChatId,
  getActiveChatMetadata,
  listChatHistory,
  openChatHistory,
  startNewChat,
} from './chats-history-store.mjs';

function memoryStorage(seed = {}, failKey = null) {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) {
      if (key === failKey) throw new Error('quota');
      data.set(key, String(value));
    },
    removeItem(key) { data.delete(key); },
  };
}

const scope = 'meta-architect';
const activeKey = 'project.planning.msgs.meta-architect.architect';
const messages = [
  { id: 'meta-architect-seed', role: 'assistant', text: 'Hello', at: 100 },
  { id: 'u1', role: 'user', text: 'Help me with the project', at: 200 },
  { id: 'a1', role: 'assistant', text: 'I can help.', at: 300 },
];

test('new chat archives the current dialog before clearing active messages', () => {
  const storage = memoryStorage({ [activeKey]: JSON.stringify(messages) });
  const result = startNewChat({ storage, scope, activeKey, name: 'Новый проект', now: () => 400 });
  assert.equal(result.ok, true);
  assert.equal(result.savedId, 'chat-400');
  assert.equal(result.name, 'Новый проект');
  assert.deepEqual(JSON.parse(storage.getItem(activeKey)), []);
  const listed = listChatHistory({ storage, scope });
  assert.deepEqual(listed.rows, [{ id: 'chat-400', name: 'Help me with the project', title: 'Help me with the project', createdAt: 100, updatedAt: 300, count: 3 }]);
  assert.deepEqual(JSON.parse(storage.getItem(CHATS_HISTORY_PREFIX + scope))[0].messages, messages);
  assert.deepEqual(getActiveChatMetadata({ storage, scope }), { ok: true, name: 'Новый проект', createdAt: 400 });
});

test('prefixed browser storage archives visible messages and restores them', () => {
  const visibleKey = 'tb6.' + activeKey;
  const storage = memoryStorage({ [visibleKey]: JSON.stringify(messages) });
  const created = startNewChat({ storage, scope, activeKey: visibleKey, name: 'Next', now: () => 400 });
  assert.equal(created.ok, true);
  assert.equal(created.savedId, 'chat-400');
  assert.deepEqual(JSON.parse(storage.getItem(visibleKey)), []);
  assert.equal(storage.getItem(activeKey), null);
  assert.deepEqual(listChatHistory({ storage, scope }).rows.map(row => row.count), [3]);
  const opened = openChatHistory({ storage, scope, activeKey: visibleKey, id: 'chat-400' });
  assert.equal(opened.ok, true);
  assert.deepEqual(JSON.parse(storage.getItem(visibleKey)), messages);
});

test('Claude chat identity remains stable, archives with its dialog, and changes for a new chat', () => {
  const storage = memoryStorage({ [activeKey]: JSON.stringify(messages) });
  const first = ensureActiveChatId({ storage, scope });
  assert.equal(first.ok, true);
  assert.equal(ensureActiveChatId({ storage, scope }).chatId, first.chatId);
  assert.equal(startNewChat({ storage, scope, activeKey, name: 'Fresh', now: () => 400 }).ok, true);
  const second = ensureActiveChatId({ storage, scope });
  assert.equal(second.ok, true);
  assert.notEqual(second.chatId, first.chatId);
  assert.equal(openChatHistory({ storage, scope, activeKey, id: 'chat-400', now: () => 500 }).ok, true);
  assert.equal(ensureActiveChatId({ storage, scope }).chatId, first.chatId);
});

test('opening an old dialog preserves the active dialog as another snapshot', () => {
  const storage = memoryStorage({ [activeKey]: JSON.stringify(messages) });
  startNewChat({ storage, scope, activeKey, name: 'Новый проект', now: () => 400 });
  const fresh = [{ id: 'u2', role: 'user', text: 'Fresh topic', at: 500 }];
  storage.setItem(activeKey, JSON.stringify(fresh));
  const opened = openChatHistory({ storage, scope, activeKey, id: 'chat-400', now: () => 600 });
  assert.deepEqual(opened, { ok: true, openedId: 'chat-400', savedId: 'chat-600', name: 'Help me with the project' });
  assert.deepEqual(JSON.parse(storage.getItem(activeKey)), messages);
  const listed = listChatHistory({ storage, scope });
  assert.deepEqual(listed.rows.map((row) => row.id), ['chat-600', 'chat-400']);
  assert.equal(listed.rows[0].title, 'Новый проект');
  assert.equal(getActiveChatMetadata({ storage, scope }).name, 'Help me with the project');
});

test('seed-only dialog does not create an empty history entry', () => {
  const storage = memoryStorage({ [activeKey]: JSON.stringify([messages[0]]) });
  assert.deepEqual(startNewChat({ storage, scope, activeKey, name: 'Пустой чат', now: () => 400 }), { ok: true, savedId: null, name: 'Пустой чат' });
  assert.deepEqual(listChatHistory({ storage, scope }).rows, []);
});

test('corrupt or full history refuses to clear the active dialog', () => {
  const corrupt = memoryStorage({ [activeKey]: JSON.stringify(messages), [CHATS_HISTORY_PREFIX + scope]: '{bad' });
  assert.equal(startNewChat({ storage: corrupt, scope, activeKey, name: 'Новый' }).ok, false);
  assert.deepEqual(JSON.parse(corrupt.getItem(activeKey)), messages);
  const full = memoryStorage({ [activeKey]: JSON.stringify(messages), [CHATS_HISTORY_PREFIX + scope]: JSON.stringify([{ id: 'old', messages }]) });
  assert.equal(startNewChat({ storage: full, scope, activeKey, name: 'Новый', limit: 1 }).error, 'history-full');
  assert.deepEqual(JSON.parse(full.getItem(activeKey)), messages);
});

test('failed active write leaves original chat intact', () => {
  const storage = memoryStorage({ [activeKey]: JSON.stringify(messages) }, activeKey);
  assert.equal(startNewChat({ storage, scope, activeKey, name: 'Новый', now: () => 400 }).ok, false);
  assert.deepEqual(JSON.parse(storage.getItem(activeKey)), messages);
  assert.equal(storage.getItem(CHATS_HISTORY_PREFIX + scope), null);
  assert.equal(storage.getItem(CHATS_ACTIVE_META_PREFIX + scope), null);
});

test('new chat requires a nonempty safe name and preserves a legacy chat on rejection', () => {
  const storage = memoryStorage({ [activeKey]: JSON.stringify(messages) });
  assert.deepEqual(startNewChat({ storage, scope, activeKey, name: '  ' }), { ok: false, error: 'invalid-name' });
  assert.equal(startNewChat({ storage, scope, activeKey, name: 'Bad\u0000name' }).error, 'invalid-name');
  assert.equal(startNewChat({ storage, scope, activeKey, name: 'x'.repeat(81) }).error, 'invalid-name');
  assert.deepEqual(JSON.parse(storage.getItem(activeKey)), messages);
  assert.equal(storage.getItem(CHATS_HISTORY_PREFIX + scope), null);
});

test('archive uses the active chat name and sorts by name, date or last update', () => {
  const archive = [
    { id: 'a', name: 'Бета', createdAt: 100, updatedAt: 350, messages: [] },
    { id: 'b', name: 'Альфа', createdAt: 200, updatedAt: 250, messages: [] },
    { id: 'c', name: 'Гамма', createdAt: 300, updatedAt: 450, messages: [] },
  ];
  const storage = memoryStorage({
    [activeKey]: JSON.stringify(messages),
    [CHATS_ACTIVE_META_PREFIX + scope]: JSON.stringify({ name: 'Текущий план', createdAt: 50 }),
    [CHATS_HISTORY_PREFIX + scope]: JSON.stringify(archive),
  });
  assert.equal(startNewChat({ storage, scope, activeKey, name: 'Следующий план', now: () => 500 }).ok, true);
  const archived = JSON.parse(storage.getItem(CHATS_HISTORY_PREFIX + scope));
  assert.equal(archived.at(-1).name, 'Текущий план');
  assert.equal(archived.at(-1).createdAt, 50);
  assert.deepEqual(listChatHistory({ storage, scope, sort: 'name' }).rows.map((row) => row.id), ['b', 'a', 'c', 'chat-500']);
  assert.deepEqual(listChatHistory({ storage, scope, sort: 'date' }).rows.map((row) => row.id), ['c', 'b', 'a', 'chat-500']);
  assert.deepEqual(listChatHistory({ storage, scope, sort: 'updated' }).rows.map((row) => row.id), ['c', 'a', 'chat-500', 'b']);
});
