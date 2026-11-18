import fs from 'node:fs/promises';
import fssync from 'node:fs';
import path from 'node:path';
import { appendEvent, conversationV2Dir, ensureConversationStore } from './store.mjs';

function readPlanningFile(dispatchDir, thread) {
  const file = path.join(dispatchDir, 'chats', `planning-${thread}.json`);
  try {
    const raw = JSON.parse(fssync.readFileSync(file, 'utf8'));
    if (raw?.v !== 1) return null;
    return raw;
  } catch {
    return null;
  }
}

/**
 * @param {{ dispatchDir: string, conversationId: string, thread: string, project?: string }} input
 */
export async function importLegacyPlanningChat(input) {
  const id = String(input.conversationId || '');
  const thread = String(input.thread || '');
  if (!id || !thread) throw new Error('bad-input');
  const paths = conversationV2Dir(input.dispatchDir, id);
  await ensureConversationStore({
    dispatchDir: input.dispatchDir,
    conversationId: id,
    metaSeed: { project: input.project, thread, legacyImported: false },
  });
  let meta;
  try {
    meta = JSON.parse(await fs.readFile(paths.metaPath, 'utf8'));
  } catch {
    meta = {};
  }
  if (meta.legacyImported === true) return { imported: 0, duplicate: true };

  const legacy = readPlanningFile(input.dispatchDir, thread);
  if (!legacy) return { imported: 0, missing: true };

  const chatId = legacy.activeMeta?.chatId;
  const messages = Array.isArray(legacy.messages) ? legacy.messages : [];
  if (chatId && chatId !== id) return { imported: 0, chatIdMismatch: true };

  let count = 0;
  for (const row of messages) {
    if (!row || typeof row.text !== 'string') continue;
    const type = row.role === 'assistant' ? 'assistant.message' : 'user.message';
    await appendEvent({
      dispatchDir: input.dispatchDir,
      conversationId: id,
      type,
      id: row.id || undefined,
      at: row.at ? new Date(row.at).toISOString() : undefined,
      payload: { text: row.text, role: row.role, legacy: true },
    });
    count += 1;
  }
  meta.legacyImported = true;
  meta.importedAt = new Date().toISOString();
  meta.project = input.project || legacy.project;
  meta.thread = thread;
  const tmp = `${paths.metaPath}.import.tmp`;
  await fs.writeFile(tmp, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, paths.metaPath);
  if (count > 0) {
    await appendEvent({
      dispatchDir: input.dispatchDir,
      conversationId: id,
      type: 'import.external',
      payload: { source: 'planning-json', count },
    });
  }
  return { imported: count };
}