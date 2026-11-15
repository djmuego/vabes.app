/** Local conversation snapshots for the Vabes chat. The active thread remains the existing store. */

export const CHATS_HISTORY_PREFIX = 'vabes.chats.history.v1.';
export const CHATS_ACTIVE_META_PREFIX = 'vabes.chats.active.v1.';
export const CHATS_HISTORY_LIMIT = 100;

function historyKey(scope) {
  const id = String(scope || '').trim();
  if (!id || id.length > 120 || !/^[\w.-]+$/.test(id)) throw new TypeError('Invalid chat history scope');
  return CHATS_HISTORY_PREFIX + id;
}

function activeMetaKey(scope) {
  return CHATS_ACTIVE_META_PREFIX + historyKey(scope).slice(CHATS_HISTORY_PREFIX.length);
}

function normalizeName(value) {
  if (typeof value !== 'string' || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) return '';
  const name = value.replace(/\s+/g, ' ').trim();
  return name && name.length <= 80 ? name : '';
}

function readActiveMeta(storage, scope) {
  const key = activeMetaKey(scope);
  const raw = storage.getItem(key);
  if (raw == null || raw === '') return { meta: null, raw, key };
  const meta = JSON.parse(raw);
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) throw new TypeError('Invalid active chat metadata');
  return { meta, raw, key };
}

function readArray(storage, key) {
  const raw = storage.getItem(key);
  if (raw == null || raw === '') return { rows: [], raw };
  const rows = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new TypeError('Chat history is not an array');
  return { rows, raw };
}

function meaningful(messages) {
  return messages.some((row) =>
    row && typeof row.text === 'string' && (row.text.trim() || row.kind === 'image' && row.attachment?.id) &&
    row.id !== 'meta-architect-seed' && (row.role === 'user' || row.role === 'assistant'));
}

function titleFrom(messages) {
  const first = messages.find((row) => row?.role === 'user' && typeof row.text === 'string' && row.text.trim()) ||
    messages.find((row) => row?.id !== 'meta-architect-seed' && typeof row?.text === 'string' && row.text.trim());
  const text = String(first?.text || '').replace(/\s+/g, ' ').trim();
  return text ? (text.length > 84 ? text.slice(0, 81) + '…' : text) : 'Диалог';
}

function snapshot(messages, existing, now, activeMeta) {
  const stamp = Math.max(0, Math.trunc(Number(now()) || Date.now()));
  let suffix = 0;
  let id = `chat-${stamp}`;
  while (existing.some((row) => row?.id === id)) id = `chat-${stamp}-${++suffix}`;
  return {
    id,
    createdAt: Number(activeMeta?.createdAt) || Number(messages[0]?.at) || stamp,
    updatedAt: Number(messages.at(-1)?.at) || stamp,
    name: normalizeName(activeMeta?.name) || titleFrom(messages),
    title: normalizeName(activeMeta?.name) || titleFrom(messages),
    messages,
    ...(activeMeta?.chatId ? { chatId: activeMeta.chatId } : {}),
    ...(activeMeta?.compaction ? { compaction: activeMeta.compaction } : {}),
  };
}

function writeAll(storage, updates) {
  const applied = [];
  try {
    for (const item of updates) {
      storage.setItem(item.key, item.value);
      applied.push(item);
    }
  } catch (error) {
    for (const item of applied.reverse()) {
      try {
        if (item.previous == null) storage.removeItem(item.key);
        else storage.setItem(item.key, item.previous);
      } catch {}
    }
    throw error;
  }
}

/**
 * Save the active dialog before clearing it. A full or corrupt archive stops the operation.
 * @param {{storage: Storage, scope: string, activeKey: string, name: string, now?: () => number, limit?: number}} input
 */
export function startNewChat(input) {
  try {
    const { storage, activeKey } = input;
    const name = normalizeName(input.name);
    if (!name) return { ok: false, error: 'invalid-name' };
    const archiveKey = historyKey(input.scope);
    const activeMeta = readActiveMeta(storage, input.scope);
    if (!activeKey || activeKey === archiveKey || activeKey === activeMeta.key) return { ok: false, error: 'invalid-active-key' };
    const current = readArray(storage, activeKey);
    const archive = readArray(storage, archiveKey);
    const limit = Number.isInteger(input.limit) && input.limit > 0 ? input.limit : CHATS_HISTORY_LIMIT;
    if (meaningful(current.rows) && archive.rows.length >= limit) return { ok: false, error: 'history-full' };
    const now = input.now || Date.now;
    const saved = meaningful(current.rows) ? snapshot(current.rows, archive.rows, now, activeMeta.meta) : null;
    const stamp = Math.max(0, Math.trunc(Number(now()) || Date.now()));
    writeAll(storage, [
      { key: archiveKey, previous: archive.raw, value: JSON.stringify(saved ? [...archive.rows, saved] : archive.rows) },
      { key: activeMeta.key, previous: activeMeta.raw, value: JSON.stringify({ name, createdAt: stamp, updatedAt: stamp }) },
      { key: activeKey, previous: current.raw, value: '[]' },
    ]);
    return { ok: true, savedId: saved?.id || null, name };
  } catch {
    return { ok: false, error: 'storage-unavailable' };
  }
}

/** Return summaries only; messages are loaded when a dialog is selected. */
export function listChatHistory(input) {
  try {
    const rows = readArray(input.storage, historyKey(input.scope)).rows;
    const summaries = rows.map((row) => ({
      id: String(row.id || ''),
      name: String(row.name || row.title || 'Диалог'),
      title: String(row.name || row.title || 'Диалог'),
      createdAt: Number(row.createdAt) || 0,
      updatedAt: Number(row.updatedAt) || Number(row.createdAt) || 0,
      count: Array.isArray(row.messages) ? row.messages.length : 0,
    }));
    const sort = input.sort === 'name' || input.sort === 'date' ? input.sort : 'updated';
    summaries.sort(sort === 'name'
      ? (a, b) => a.name.localeCompare(b.name, 'ru', { sensitivity: 'base' }) || b.updatedAt - a.updatedAt
      : sort === 'date'
        ? (a, b) => b.createdAt - a.createdAt || b.updatedAt - a.updatedAt
        : (a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
    return { ok: true, rows: summaries };
  } catch {
    return { ok: false, error: 'storage-unavailable', rows: [] };
  }
}

/**
 * Open an archived dialog while preserving the currently active one first.
 * The archived original remains available as a snapshot.
 * @param {{storage: Storage, scope: string, activeKey: string, id: string, now?: () => number, limit?: number}} input
 */
export function openChatHistory(input) {
  try {
    const { storage, activeKey } = input;
    const archiveKey = historyKey(input.scope);
    const activeMeta = readActiveMeta(storage, input.scope);
    if (!activeKey || activeKey === archiveKey || activeKey === activeMeta.key) return { ok: false, error: 'invalid-active-key' };
    const current = readArray(storage, activeKey);
    const archive = readArray(storage, archiveKey);
    const target = archive.rows.find((row) => row?.id === input.id);
    if (!target || !Array.isArray(target.messages)) return { ok: false, error: 'not-found' };
    const limit = Number.isInteger(input.limit) && input.limit > 0 ? input.limit : CHATS_HISTORY_LIMIT;
    if (meaningful(current.rows) && archive.rows.length >= limit) return { ok: false, error: 'history-full' };
    const saved = meaningful(current.rows) ? snapshot(current.rows, archive.rows, input.now || Date.now, activeMeta.meta) : null;
    const name = normalizeName(target.name || target.title) || titleFrom(target.messages);
    writeAll(storage, [
      { key: archiveKey, previous: archive.raw, value: JSON.stringify(saved ? [...archive.rows, saved] : archive.rows) },
      { key: activeMeta.key, previous: activeMeta.raw, value: JSON.stringify({ name, createdAt: Number(target.createdAt) || 0, updatedAt: Number(target.updatedAt) || 0, compaction: target.compaction, chatId: target.chatId }) },
      { key: activeKey, previous: current.raw, value: JSON.stringify(target.messages) },
    ]);
    return { ok: true, openedId: target.id, savedId: saved?.id || null, name };
  } catch {
    return { ok: false, error: 'storage-unavailable' };
  }
}

export function getActiveChatMetadata(input) {
  try {
    const result = readActiveMeta(input.storage, input.scope);
    return { ok: true, name: normalizeName(result.meta?.name) || '', createdAt: Number(result.meta?.createdAt) || 0 };
  } catch {
    return { ok: false, error: 'storage-unavailable', name: '', createdAt: 0 };
  }
}

/** Give each active dialog a stable identity without exposing provider session IDs. */
export function ensureActiveChatId(input) {
  try {
    const active = readActiveMeta(input.storage, input.scope);
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(active.meta?.chatId || ''))) {
      return { ok: true, chatId: active.meta.chatId };
    }
    const chatId = globalThis.crypto?.randomUUID?.();
    if (!chatId) return { ok: false, error: 'identity-unavailable' };
    input.storage.setItem(active.key, JSON.stringify({ ...(active.meta || {}), chatId }));
    return { ok: true, chatId };
  } catch {
    return { ok: false, error: 'storage-unavailable' };
  }
}
