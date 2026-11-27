import fs from 'node:fs/promises';
import path from 'node:path';
import { appendEvent, conversationV2Dir } from './store.mjs';

const REQUEST_KEY = /^[a-z0-9][a-z0-9_-]{15,63}$/i;
const POST_TEXT_MAX = 8000;
const POSTS_PER_HOUR = 30;
const HOUR_MS = 60 * 60 * 1000;

function journalPath(dispatchDir, conversationId) {
  return path.join(conversationV2Dir(dispatchDir, conversationId).dir, 'mcp-post-journal.jsonl');
}

async function readJournal(file) {
  let raw = '';
  try { raw = await fs.readFile(file, 'utf8'); } catch { return []; }
  const rows = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* skip */ }
  }
  return rows;
}

function postsInWindow(rows, now) {
  const start = now - HOUR_MS;
  const counts = new Map();
  for (const row of rows) {
    const t = Date.parse(row.at || '');
    if (!Number.isFinite(t) || t <= start) continue;
    const key = row.conversationId;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

/**
 * @param {{ dispatchDir: string, conversationId: string, project: string, text: string, requestId: string, clientName?: string, now?: () => number }} input
 */
export async function appendMcpChatPost(input, deps = {}) {
  const nowFn = input.now || deps.now || (() => Date.now());
  const conversationId = String(input.conversationId || '');
  const text = String(input.text || '');
  const requestId = String(input.requestId || '');
  const clientName = String(input.clientName || 'mcp-agent');
  if (!conversationId) return { ok: false, error: 'bad-conversation' };
  if (text.length < 1 || text.length > POST_TEXT_MAX) return { ok: false, error: 'invalid-text' };
  if (!REQUEST_KEY.test(requestId)) return { ok: false, error: 'invalid-request-id' };

  const file = journalPath(input.dispatchDir, conversationId);
  const prior = await readJournal(file);
  const hit = prior.find((row) => row.requestId === requestId);
  if (hit) return { ok: true, seq: hit.seq, duplicate: true };

  const window = postsInWindow(prior, nowFn());
  if ((window.get(conversationId) || 0) >= POSTS_PER_HOUR) {
    return { ok: false, error: 'rate-limit' };
  }

  const event = await appendEvent({
    dispatchDir: input.dispatchDir,
    conversationId,
    type: 'mcp.message',
    payload: {
      text,
      project: input.project,
      origin: 'mcp',
      untrusted: true,
      clientName,
      requestId,
      role: 'user',
    },
    now: nowFn,
  });

  const record = {
    at: event.at,
    conversationId,
    requestId,
    clientName,
    seq: event.seq,
  };
  await fs.appendFile(file, `${JSON.stringify(record)}\n`, 'utf8');
  return { ok: true, seq: event.seq, duplicate: false };
}