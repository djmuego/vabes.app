/**
 * Project chat sessions (W155/W124 terminal slice).
 * History lives under the project's .dispatch/chats/; secrets are masked on load and save.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { maskOwlSecrets } from '../owl-brain.mjs';
import { dispatchDirFromStatusFile } from './plan-model.mjs';
import { resolveProjectRecord } from './monitor-plan-api.mjs';

export const CHAT_STORE_VERSION = 1;
export const CHAT_MAX_TEXT = 24000;
export const CHAT_MAX_MESSAGES = 200;
export const CHAT_CONTEXT_LIMIT = 128000;
export const CHAT_INTENTS = Object.freeze(['message', 'question', 'note', 'assignment']);
export const CHAT_ROLES = Object.freeze(['user', 'assistant', 'system']);

const THREAD_ARCHITECT = /^architect$/;
const THREAD_PROJECT_ARCHITECT = /^project-architect$/;
const THREAD_LANE = /^lane-\d{1,4}$/;
const THREAD_TASK = /^task-[a-z0-9][a-z0-9._-]{0,47}$/;
const THREAD_AGENT = /^agent-[a-z0-9][a-z0-9-]{3,64}$/;

export function maskChatSecrets(value) {
  return maskOwlSecrets(value);
}

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
export function sanitizeThreadId(raw) {
  const s = String(raw || 'architect')
    .trim()
    .toLowerCase();
  if (!s) return 'architect';
  if (THREAD_ARCHITECT.test(s) || THREAD_PROJECT_ARCHITECT.test(s) || THREAD_LANE.test(s) || THREAD_TASK.test(s) || THREAD_AGENT.test(s)) {
    return s;
  }
  return null;
}

/**
 * @param {string} dispatchDir
 * @param {string} threadId
 */
export function chatStorePath(dispatchDir, threadId) {
  const id = sanitizeThreadId(threadId);
  if (!id) return { ok: false, error: 'bad-thread' };
  const base = path.resolve(String(dispatchDir || ''));
  if (!base) return { ok: false, error: 'bad-dispatch' };
  const file = path.resolve(base, 'chats', `${id}.json`);
  const rel = path.relative(base, file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return { ok: false, error: 'path-escape' };
  return { ok: true, file, thread: id, dir: path.dirname(file) };
}

/**
 * @param {unknown} text
 */
export function clipChatText(text) {
  return maskChatSecrets(String(text ?? '').replace(/\u0000/g, ''))
    .trim()
    .slice(0, CHAT_MAX_TEXT);
}

/**
 * @param {unknown} intent
 */
export function normalizeChatIntent(intent) {
  const id = String(intent || 'message').trim().toLowerCase();
  return CHAT_INTENTS.includes(id) ? id : 'message';
}

/**
 * @param {unknown} role
 */
function normalizeRole(role) {
  const id = String(role || 'user').trim().toLowerCase();
  return CHAT_ROLES.includes(id) ? id : 'user';
}

/**
 * @param {Record<string, unknown>} raw
 * @param {{ project?: string, thread?: string }} [meta]
 */
export function normalizeChatMessage(raw, meta = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const text = clipChatText(raw.text);
  if (!text) return null;
  const id = String(raw.id || '').trim() || `m-${crypto.randomUUID()}`;
  return {
    id,
    role: normalizeRole(raw.role),
    authorId: String(raw.authorId || (raw.role === 'assistant' ? 'architect' : 'owner')).slice(0, 64),
    kind: String(raw.kind || 'text').slice(0, 32),
    intent: normalizeChatIntent(raw.intent),
    text,
    at: String(raw.at || new Date().toISOString()),
    source: raw.source ? String(raw.source).slice(0, 32) : undefined,
    project: meta.project ? String(meta.project) : undefined,
    thread: meta.thread ? String(meta.thread) : undefined,
  };
}

/**
 * @param {unknown} text
 * @param {{ project?: string, thread?: string }} [meta]
 */
export function parseChatSession(text, meta = {}) {
  const thread = sanitizeThreadId(meta.thread) || 'architect';
  const project = String(meta.project || '').trim();
  let parsed;
  try {
    parsed = JSON.parse(String(text || '{}').replace(/^\uFEFF/, ''));
  } catch {
    return emptyChatSession({ project, thread, reason: 'bad-json' });
  }
  const messages = (Array.isArray(parsed?.messages) ? parsed.messages : [])
    .map((row) => normalizeChatMessage(row, { project, thread }))
    .filter(Boolean);
  return {
    v: CHAT_STORE_VERSION,
    project: String(parsed?.project || project || ''),
    thread: sanitizeThreadId(parsed?.thread) || thread,
    updatedAt: String(parsed?.updatedAt || messages.at(-1)?.at || new Date().toISOString()),
    messages,
  };
}

/**
 * @param {{ project?: string, thread?: string, reason?: string }} [meta]
 */
export function emptyChatSession(meta = {}) {
  const thread = sanitizeThreadId(meta.thread) || 'architect';
  return {
    v: CHAT_STORE_VERSION,
    project: String(meta.project || ''),
    thread,
    updatedAt: new Date().toISOString(),
    messages: [],
    ...(meta.reason ? { reason: meta.reason } : {}),
  };
}

/**
 * Approximate context fill: 4 chars ≈ 1 token. UI indicator only; not a hard model cap.
 * @param {Array<{ text?: string }>} messages
 * @param {number} [limit]
 */
export function estimateChatContext(messages, limit = CHAT_CONTEXT_LIMIT) {
  const cap = Number(limit) > 0 ? Number(limit) : CHAT_CONTEXT_LIMIT;
  const used = (Array.isArray(messages) ? messages : []).reduce(
    (n, m) => n + Math.ceil(String(m?.text || '').length / 4),
    0,
  );
  const pct = Math.min(100, Math.round((used / cap) * 100));
  return { used, limit: cap, pct };
}

function defaultIo() {
  return {
    readFile: (p) => fs.readFileSync(p, 'utf8'),
    writeFile: (p, s) => fs.writeFileSync(p, s, 'utf8'),
    mkdir: (p) => fs.mkdirSync(p, { recursive: true }),
    exists: (p) => fs.existsSync(p),
    rename: (from, to) => fs.renameSync(from, to),
    unlink: (p) => fs.unlinkSync(p),
  };
}

/**
 * @param {string} dispatchDir
 * @param {string} threadId
 * @param {ReturnType<typeof defaultIo>} [io]
 */
export function loadChatSession(dispatchDir, threadId, io = defaultIo()) {
  const loc = chatStorePath(dispatchDir, threadId);
  if (!loc.ok) return { ok: false, error: loc.error, session: emptyChatSession({ thread: threadId }) };
  if (!io.exists(loc.file)) {
    return { ok: true, file: loc.file, session: emptyChatSession({ thread: loc.thread }) };
  }
  let text;
  try {
    text = io.readFile(loc.file);
  } catch {
    return { ok: true, file: loc.file, session: emptyChatSession({ thread: loc.thread, reason: 'unreadable' }) };
  }
  const session = parseChatSession(text, { thread: loc.thread });
  return { ok: true, file: loc.file, session };
}

/**
 * @param {string} dispatchDir
 * @param {ReturnType<typeof emptyChatSession>} session
 * @param {ReturnType<typeof defaultIo>} [io]
 */
export function saveChatSession(dispatchDir, session, io = defaultIo()) {
  const loc = chatStorePath(dispatchDir, session?.thread);
  if (!loc.ok) return { ok: false, error: loc.error };
  const messages = (Array.isArray(session?.messages) ? session.messages : [])
    .map((row) => normalizeChatMessage(row, { project: session.project, thread: loc.thread }))
    .filter(Boolean);
  const out = {
    v: CHAT_STORE_VERSION,
    project: String(session?.project || ''),
    thread: loc.thread,
    updatedAt: new Date().toISOString(),
    messages,
  };
  io.mkdir(loc.dir);
  const payload = JSON.stringify(out, null, 2);
  if (typeof io.rename === 'function') {
    const tmp = `${loc.file}.${process.pid}.tmp`;
    io.writeFile(tmp, payload);
    try {
      io.rename(tmp, loc.file);
    } catch {
      io.writeFile(loc.file, payload);
      try {
        io.unlink?.(tmp);
      } catch {
        /* leftover tmp is non-fatal */
      }
    }
  } else {
    io.writeFile(loc.file, payload);
  }
  return { ok: true, file: loc.file, session: out };
}

/**
 * @param {string} dispatchDir
 * @param {string} threadId
 * @param {Record<string, unknown>} message
 * @param {{ project?: string }} [meta]
 * @param {ReturnType<typeof defaultIo>} [io]
 */
export function appendChatMessage(dispatchDir, threadId, message, meta = {}, io = defaultIo()) {
  const loaded = loadChatSession(dispatchDir, threadId, io);
  if (!loaded.ok && loaded.error === 'bad-thread') return loaded;
  const session = loaded.session;
  session.project = session.project || String(meta.project || '');
  const row = normalizeChatMessage(
    { ...message, at: message?.at || new Date().toISOString() },
    { project: session.project, thread: session.thread },
  );
  if (!row) return { ok: false, error: 'empty-text', session };
  session.messages.push(row);
  const saved = saveChatSession(dispatchDir, session, io);
  return { ...saved, message: row };
}

/**
 * Resolve the project's `.dispatch` dir from the monitor registry record.
 * @param {string} projectKey
 * @param {Record<string, { statusFile?: string, folder?: string }>} projects
 */
export function resolveChatDispatchDir(projectKey, projects) {
  const { key, pr } = resolveProjectRecord(projectKey, projects);
  if (!key) return { ok: false, error: 'missing-project', httpStatus: 400 };
  if (!pr) return { ok: false, error: 'unknown-project', httpStatus: 404 };
  const fromStatus = dispatchDirFromStatusFile(pr.statusFile);
  if (fromStatus) return { ok: true, key, pr, dispatchDir: fromStatus };
  const folder = pr.folder ? String(pr.folder) : '';
  if (!folder) return { ok: false, error: 'missing-dispatch', httpStatus: 404, key, pr };
  return { ok: true, key, pr, dispatchDir: path.join(folder, '.dispatch') };
}
