import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { asDiskFullUserError, guardDiskSpace } from '../fs-disk-full.mjs';

const V2_GITIGNORE = 'events.jsonl\nmeta.json\n';

/**
 * @param {string} dispatchDir project .dispatch path
 * @param {string} conversationId UUID
 */
export function conversationV2Dir(dispatchDir, conversationId) {
  const base = path.resolve(String(dispatchDir || ''));
  const id = String(conversationId || '').trim();
  if (!base || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error('bad-conversation-id');
  const dir = path.join(base, 'chats', 'v2', id);
  const rel = path.relative(base, dir);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('path-escape');
  return { dir, metaPath: path.join(dir, 'meta.json'), eventsPath: path.join(dir, 'events.jsonl'), gitignorePath: path.join(dir, '..', '.gitignore') };
}

export async function ensureConversationStore({ dispatchDir, conversationId, metaSeed }, { writeFile = fs.writeFile, mkdir = fs.mkdir } = {}) {
  const paths = conversationV2Dir(dispatchDir, conversationId);
  await mkdir(paths.dir, { recursive: true });
  try { await fs.access(paths.metaPath); } catch {
    const meta = {
      id: conversationId,
      ...metaSeed,
      createdAt: metaSeed?.createdAt || new Date().toISOString(),
      updatedAt: metaSeed?.updatedAt || new Date().toISOString(),
      lastSeq: 0,
    };
    await writeMeta(paths.metaPath, meta, { writeFile });
  }
  try {
    await fs.access(paths.gitignorePath);
  } catch {
    await writeFile(paths.gitignorePath, V2_GITIGNORE, 'utf8');
  }
  await fs.access(paths.eventsPath).catch(() => writeFile(paths.eventsPath, '', 'utf8'));
  return paths;
}

async function writeMeta(metaPath, meta, { writeFile = fs.writeFile, unlink = fs.unlink } = {}) {
  const tmp = `${metaPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await writeFile(tmp, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  try { await unlink(metaPath); } catch { /* first write */ }
  await fs.rename(tmp, metaPath);
}

async function readMeta(metaPath) {
  const raw = await fs.readFile(metaPath, 'utf8');
  return JSON.parse(raw);
}

/**
 * @param {{ dispatchDir: string, conversationId: string, type: string, payload?: object, id?: string, at?: string, now?: () => number }} input
 */
export async function appendEvent(input, deps = {}) {
  const { appendFile = fs.appendFile, writeFile = fs.writeFile } = deps;
  const paths = conversationV2Dir(input.dispatchDir, input.conversationId);
  await ensureConversationStore({ dispatchDir: input.dispatchDir, conversationId: input.conversationId, metaSeed: {} }, { writeFile });
  const meta = await readMeta(paths.metaPath);
  const seq = Number(meta.lastSeq || 0) + 1;
  const event = {
    seq,
    at: input.at || new Date(input.now ? input.now() : Date.now()).toISOString(),
    type: input.type,
    id: input.id || crypto.randomUUID(),
    ...(input.payload && typeof input.payload === 'object' ? input.payload : {}),
  };
  try {
    guardDiskSpace(deps.freeBytes);
    await appendFile(paths.eventsPath, JSON.stringify(event) + '\n', 'utf8');
    meta.lastSeq = seq;
    meta.updatedAt = event.at;
    await writeMeta(paths.metaPath, meta, { writeFile });
  } catch (err) {
    throw asDiskFullUserError(err);
  }
  return event;
}

/**
 * @param {{ dispatchDir: string, conversationId: string, afterSeq?: number, limit?: number }} query
 */
export async function readEvents(query) {
  const paths = conversationV2Dir(query.dispatchDir, query.conversationId);
  let raw;
  try { raw = await fs.readFile(paths.eventsPath, 'utf8'); } catch { return []; }
  const after = Number(query.afterSeq || 0);
  const limit = Number(query.limit || 1000);
  const events = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let parsed;
    try { parsed = JSON.parse(line); } catch { continue; }
    if (Number(parsed.seq) > after) events.push(parsed);
    if (events.length >= limit) break;
  }
  return events;
}

export async function history(query) {
  const paths = conversationV2Dir(query.dispatchDir, query.conversationId);
  let raw;
  try { raw = await fs.readFile(paths.eventsPath, 'utf8'); } catch { return []; }
  const before = Number(query.beforeSeq || Infinity);
  const limit = Number(query.limit || 200);
  const events = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let parsed;
    try { parsed = JSON.parse(line); } catch { continue; }
    if (!/message$/.test(String(parsed.type))) continue;
    if (Number(parsed.seq) >= before) continue;
    events.push(parsed);
  }
  return events.slice(-limit);
}