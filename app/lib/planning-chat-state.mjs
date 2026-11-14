/** Durable mirror of the planning UI chat, kept inside each project's .dispatch/chats. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { summarizePlanningContext } from './planning-context.mjs';
import { resolveChatDispatchDir, sanitizeThreadId } from './chat-sessions.mjs';

const MAX_BODY_BYTES = 32 * 1024 * 1024;
const LOCAL_ORIGIN = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;

function send(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function location(project, thread, projects) {
  const resolved = resolveChatDispatchDir(project, projects);
  if (!resolved.ok) return { error: resolved.error, status: resolved.httpStatus || 404 };
  const id = sanitizeThreadId(thread);
  if (!id) return { error: 'bad-thread', status: 400 };
  const dir = path.join(resolved.dispatchDir, 'chats');
  return { file: path.join(dir, `planning-${id}.json`), dir, project: resolved.key, thread: id };
}

function read(loc) {
  try {
    const data = JSON.parse(fs.readFileSync(loc.file, 'utf8'));
    if (data?.v === 1 && data.project === loc.project && data.thread === loc.thread) return data;
  } catch (error) {
    if (error?.code !== 'ENOENT') return { corrupt: true };
  }
  return null;
}

function safeArray(value) { return Array.isArray(value) ? value : []; }

function normalizeCompaction(value) {
  if (!value || typeof value.through !== 'string' || typeof value.summary !== 'string' ||
      !Number.isSafeInteger(value.stamp) || value.stamp <= 0) return undefined;
  return { through: value.through.slice(0, 160), summary: value.summary.slice(0, 1200), stamp: value.stamp };
}

function normalized(loc, raw) {
  const messages = safeArray(raw?.messages).filter(row => row && typeof row === 'object' && typeof row.text === 'string');
  const history = safeArray(raw?.history).filter(row => row && typeof row === 'object' && typeof row.id === 'string' && Array.isArray(row.messages));
  const threadsMeta = safeArray(raw?.threadsMeta).filter(row => row && typeof row === 'object' && typeof row.id === 'string');
  const activeMeta = raw?.activeMeta && typeof raw.activeMeta === 'object' && !Array.isArray(raw.activeMeta) ? raw.activeMeta : {};
  return {
    v: 1, project: loc.project, thread: loc.thread,
    stamp: Number.isSafeInteger(raw?.stamp) && raw.stamp > 0 ? raw.stamp : Date.now(),
    activeThread: sanitizeThreadId(raw?.activeThread) || loc.thread,
    activeMeta: { ...activeMeta, compaction: normalizeCompaction(activeMeta.compaction) }, messages, history, threadsMeta,
    contextLimit: raw?.contextLimit === 6 ? 6 : 12,
  };
}

function mergeRows(older, newer) {
  const rows = new Map();
  for (const row of [...safeArray(older), ...safeArray(newer)]) {
    if (row && typeof row.id === 'string' && row.id) rows.set(row.id, row);
  }
  return [...rows.values()];
}

function mergeState(previous, incoming) {
  if (!previous) return incoming;
  const oldSession = Number(previous.activeMeta?.createdAt) || Number(previous.messages?.[0]?.at) || 0;
  const newSession = Number(incoming.activeMeta?.createdAt) || 0;
  const changed = oldSession > 0 && newSession > 0 && oldSession !== newSession;
  const archived = changed && previous.messages.length
    ? [{ id: `file-${oldSession}`, name: String(previous.activeMeta?.name || 'Dialog'), createdAt: oldSession,
        updatedAt: previous.stamp, messages: previous.messages, compaction: previous.activeMeta?.compaction,
        chatId: previous.activeMeta?.chatId }]
    : [];
  const savedCompaction = normalizeCompaction(previous.activeMeta?.compaction);
  const suppliedCompaction = incoming.activeMeta.compaction;
  const keepSaved = !changed && savedCompaction && savedCompaction.stamp > (suppliedCompaction?.stamp || 0);
  return {
    ...incoming,
    activeMeta: keepSaved ? { ...incoming.activeMeta, compaction: savedCompaction } : incoming.activeMeta,
    messages: changed ? incoming.messages : mergeRows(previous.messages, incoming.messages),
    history: mergeRows(previous.history, mergeRows(archived, incoming.history)),
  };
}

function writeJson(file, state) {
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(state), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    try { fs.unlinkSync(tmp); } catch {}
  }
}

function writeArchive(loc, name, snapshot) {
  const dir = path.join(loc.dir, 'archive', loc.thread);
  fs.mkdirSync(dir, { recursive: true });
  const ignore = path.join(loc.dir, 'archive', '.gitignore');
  try { fs.writeFileSync(ignore, '*\n!.gitignore\n', { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const file = path.join(dir, name + '.json');
  if (!fs.existsSync(file)) writeJson(file, { v: 1, project: loc.project, thread: loc.thread, ...snapshot });
}

function write(loc, state) {
  fs.mkdirSync(loc.dir, { recursive: true });
  try { fs.writeFileSync(path.join(loc.dir, '.gitignore'), 'planning-*.json\n', { flag: 'wx', mode: 0o600 }); } catch {}
  for (const row of state.history) {
    const key = crypto.createHash('sha256').update(row.id).digest('hex');
    const { id, name, title, createdAt, updatedAt, messages, compaction, chatId } = row;
    writeArchive(loc, 'session-' + key, { id, name, title, createdAt, updatedAt, messages, compaction, chatId });
  }
  writeJson(loc.file, state);
}

function body(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('too-large'), { status: 413 }));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { reject(Object.assign(new Error('bad-json'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

/** Token-protected project-folder backup. The browser cache is never the only copy. */
export async function handlePlanningChatState(req, res, { token, projects }) {
  const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
  if (pathname !== '/api/planning-chat-state') return false;
  const origin = req.headers.origin || '';
  if (!token || req.headers['x-loops-token'] !== token || (origin && !LOCAL_ORIGIN.test(origin))) {
    res.writeHead(403); res.end('forbidden'); return true;
  }
  const registry = typeof projects === 'function' ? projects() : projects || {};
  try {
    if (req.method === 'GET') {
      const url = new URL(req.url, 'http://127.0.0.1');
      const loc = location(url.searchParams.get('project'), url.searchParams.get('thread'), registry);
      if (loc.error) { send(res, loc.status, { ok: false, error: loc.error }); return true; }
      const state = read(loc);
      if (state?.corrupt) send(res, 500, { ok: false, error: 'corrupt-backup' });
      else send(res, 200, { ok: true, state });
      return true;
    }
    if (req.method === 'POST') {
      const input = await body(req);
      const loc = location(input.project, input.thread, registry);
      if (loc.error) { send(res, loc.status, { ok: false, error: loc.error }); return true; }
      const previous = read(loc);
      if (previous?.corrupt) { send(res, 500, { ok: false, error: 'corrupt-backup' }); return true; }
      const state = normalized(loc, input);
      if (previous && (state.stamp < previous.stamp || (input.action === 'compact' && state.stamp === previous.stamp))) {
        send(res, 409, { ok: false, error: 'stale-snapshot', state: previous }); return true;
      }
      const merged = mergeState(previous, state);
      if (input.action === 'compact') {
        const compact = summarizePlanningContext(merged.messages, merged.activeMeta.compaction);
        if (!compact) { send(res, 409, { ok: false, error: 'nothing-to-compact' }); return true; }
        const archiveId = 'compact-' + crypto.randomUUID();
        writeArchive(loc, archiveId, { stamp: state.stamp, activeMeta: merged.activeMeta, messages: merged.messages });
        merged.activeMeta = { ...merged.activeMeta, compaction: { ...compact, stamp: state.stamp } };
      }
      write(loc, merged);
      send(res, 200, { ok: true, stamp: merged.stamp, ...(input.action === 'compact' ? { activeMeta: merged.activeMeta } : {}) });
      return true;
    }
    send(res, 405, { ok: false, error: 'method-not-allowed' });
  } catch (error) {
    if (!res.headersSent) send(res, error?.status || 500, { ok: false, error: error?.status === 413 ? 'too-large' : error?.status === 400 ? 'bad-json' : 'backup-failed' });
  }
  return true;
}
