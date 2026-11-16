/** Stable browser conversation id mapping (AUD-08 scope 8 helper). */

export const CHATS_CONV_ID_PREFIX = 'vabes.conv.id.v1.';

export function conversationIdStorageKey(scope) {
  const id = String(scope || '').trim();
  if (!id || id.length > 120) throw new TypeError('invalid-scope');
  return CHATS_CONV_ID_PREFIX + id;
}

/**
 * @param {Storage} storage
 * @param {string} scope planningHistoryScope(project, thread)
 * @param {{ randomUUID?: () => string }} crypto
 */
export function getOrCreateConversationId(storage, scope, cryptoLike = globalThis.crypto) {
  const key = conversationIdStorageKey(scope);
  const existing = storage.getItem(key);
  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
  const gen = cryptoLike?.randomUUID?.bind(cryptoLike);
  const id = typeof gen === 'function' ? gen() : `00000000-0000-4000-8000-${Math.random().toString(16).slice(2, 14).padEnd(12, '0')}`;
  storage.setItem(key, id);
  return id;
}