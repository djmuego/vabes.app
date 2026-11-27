import fs from 'node:fs/promises';
import path from 'node:path';
import { authorizeLocalRequest } from './local-request-auth.mjs';
import { appendMcpChatPost } from './conversation/mcp-post-append.mjs';
import { resolveChatDispatchDir, sanitizeThreadId } from './chat-sessions.mjs';
import { createConversationService } from './conversation/service.mjs';
import { createConversationJobExecutor } from './conversation/job-executor.mjs';
import { history, readEvents } from './conversation/store.mjs';
import { importLegacyPlanningChat } from './conversation/import-legacy.mjs';

export const CONV_API_PATHS = Object.freeze([
  '/api/conv/send',
  '/api/conv/events',
  '/api/conv/history',
  '/api/conv/list',
  '/api/conv/cancel',
  '/api/conv/meta',
  '/api/conv/mcp-post',
]);

const BODY_LIMIT = 256 * 1024;

function authorized(req, deps) {
  const port = Number(deps.port || 7090);
  return authorizeLocalRequest(req, { token: deps.token, port, requireToken: true }).ok;
}

function readBody(req, limit = BODY_LIMIT) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        req.destroy();
        reject(Object.assign(new Error('too-large'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(Object.assign(new Error('bad-json'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, body, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** @type {Map<string, ReturnType<typeof createConversationService>>} */
const services = new Map();

function serviceForDispatch(dispatchDir, deps) {
  const key = path.resolve(dispatchDir);
  let svc = services.get(key);
  if (!svc) {
    svc = createConversationService({
      dispatchDir: key,
      getFreeBytes: deps.getFreeBytes,
      execute: createConversationJobExecutor({
        dispatchDir: key,
        mcpHost: deps.mcpHost,
        executor: deps.executor,
        streamingProviders: deps.streamingProviders !== false,
        settings: deps.settings,
        resolveCwd: deps.resolveCwd,
        adapterDeps: deps.adapterDeps,
      }),
    });
    services.set(key, svc);
  }
  return svc;
}

function conversationRow(meta, conversationId, busy) {
  return {
    conversationId,
    id: conversationId,
    ...meta,
    title: meta.title || meta.thread || '',
    leadProvider: meta.leadProvider || meta.provider || '',
    updatedAt: meta.updatedAt || meta.updated || '',
    busy: Boolean(busy),
  };
}

async function listConversations(dispatchDir, busyLookup) {
  const base = path.join(dispatchDir, 'chats', 'v2');
  let rows = [];
  try {
    const dirs = await fs.readdir(base);
    for (const name of dirs) {
      if (!/^[0-9a-f-]{36}$/i.test(name)) continue;
      try {
        const meta = JSON.parse(await fs.readFile(path.join(base, name, 'meta.json'), 'utf8'));
        const busy = typeof busyLookup === 'function' ? busyLookup(name) : false;
        rows.push(conversationRow(meta, name, busy));
      } catch { /* skip */ }
    }
  } catch { /* empty */ }
  return rows;
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ token: string, port?: number, projects: Record<string, unknown> | (() => Record<string, unknown>), mcpHost?: object, executor?: Function }} deps
 */
export async function handleConversationApi(req, res, deps) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = url.pathname;
  const port = Number(deps.port || 7090);
  if (!CONV_API_PATHS.includes(pathname)) {
    sendJson(res, { ok: false, error: 'not-found' }, 404);
    return;
  }
  if (!authorized(req, { ...deps, port })) {
    sendJson(res, { ok: false, error: 'forbidden' }, 403);
    return;
  }

  const projects = typeof deps.projects === 'function' ? deps.projects() : deps.projects;

  if (pathname === '/api/conv/list' && req.method === 'GET') {
    const resolved = resolveChatDispatchDir(url.searchParams.get('project'), projects);
    if (!resolved.ok) return sendJson(res, { ok: false, error: resolved.error }, resolved.httpStatus || 404);
    const svc = serviceForDispatch(resolved.dispatchDir, deps);
    const items = await listConversations(resolved.dispatchDir, (id) => svc.isBusy?.(id));
    return sendJson(res, { ok: true, items });
  }

  if (pathname === '/api/conv/history' && req.method === 'GET') {
    const conversationId = url.searchParams.get('conversationId');
    const project = url.searchParams.get('project');
    const resolved = resolveChatDispatchDir(project, projects);
    if (!resolved.ok) return sendJson(res, { ok: false, error: resolved.error }, resolved.httpStatus || 404);
    const events = await history({
      dispatchDir: resolved.dispatchDir,
      conversationId,
      beforeSeq: Number(url.searchParams.get('before') || Infinity),
      limit: Number(url.searchParams.get('limit') || 200),
    });
    return sendJson(res, { ok: true, events });
  }

  if (pathname === '/api/conv/events' && req.method === 'GET') {
    const conversationId = url.searchParams.get('conversationId');
    const project = url.searchParams.get('project');
    const after = Number(url.searchParams.get('after') || 0);
    const resolved = resolveChatDispatchDir(project, projects);
    if (!resolved.ok) return sendJson(res, { ok: false, error: resolved.error }, resolved.httpStatus || 404);
  const svc = serviceForDispatch(resolved.dispatchDir, deps);
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      connection: 'keep-alive',
    });
    const heart = setInterval(() => {
      try { res.write(': heartbeat\n\n'); } catch { clearInterval(heart); }
    }, 15000);
    const unsub = svc.subscribe(conversationId, after, (evt) => {
      try { res.write(`data: ${JSON.stringify(evt)}\n\n`); } catch { /* closed */ }
    });
    req.on('close', () => {
      clearInterval(heart);
      unsub();
    });
    return;
  }

  let body = {};
  if (req.method === 'POST') body = await readBody(req);

  const resolved = resolveChatDispatchDir(body.project || url.searchParams.get('project'), projects);
  if (!resolved.ok) return sendJson(res, { ok: false, error: resolved.error }, resolved.httpStatus || 404);
  const svc = serviceForDispatch(resolved.dispatchDir, deps);

  if (pathname === '/api/conv/send' && req.method === 'POST') {
    const thread = sanitizeThreadId(body.thread);
    if (!thread) return sendJson(res, { ok: false, error: 'bad-thread' }, 400);
    const conversationId = String(body.conversationId || '');
    if (!conversationId) return sendJson(res, { ok: false, error: 'bad-conversation' }, 400);
    const result = await svc.send({
      project: resolved.key,
      thread,
      conversationId,
      text: String(body.text || ''),
      clientId: String(body.clientId || ''),
      provider: body.provider,
      mode: body.mode,
      power: body.power,
    });
    return sendJson(res, { ok: true, ...result });
  }

  if (pathname === '/api/conv/cancel' && req.method === 'POST') {
    const result = await svc.cancel(body.jobId);
    return sendJson(res, { ok: true, ...result });
  }

  if (pathname === '/api/conv/meta' && req.method === 'POST') {
    const conversationId = String(body.conversationId || '');
    const thread = sanitizeThreadId(body.thread);
    if (!conversationId || !thread) return sendJson(res, { ok: false, error: 'bad-input' }, 400);
    if (body.importLegacy === true) {
      const imp = await importLegacyPlanningChat({
        dispatchDir: resolved.dispatchDir,
        conversationId,
        thread,
        project: resolved.key,
      });
      return sendJson(res, { ok: true, import: imp });
    }
    return sendJson(res, { ok: true, meta: { conversationId, thread, project: resolved.key } });
  }

  if (pathname === '/api/conv/mcp-post' && req.method === 'POST') {
    const conversationId = String(body.conversationId || '');
    if (!conversationId) return sendJson(res, { ok: false, error: 'bad-conversation' }, 400);
    const result = await appendMcpChatPost({
      dispatchDir: resolved.dispatchDir,
      conversationId,
      project: resolved.key,
      text: String(body.text || ''),
      requestId: String(body.requestId || ''),
      clientName: String(body.clientName || 'mcp-agent'),
      now: deps.now,
    });
    if (!result.ok) return sendJson(res, { ok: false, error: result.error }, result.error === 'rate-limit' ? 429 : 400);
    return sendJson(res, { ok: true, seq: result.seq, duplicate: Boolean(result.duplicate) });
  }

  sendJson(res, { ok: false, error: 'method-not-allowed' }, 405);
}

export function conversationApiEnabled(settings) {
  return settings?.chat?.serviceV2 === true;
}

export async function replayConvCatchUp({ dispatchDir, conversationId, afterSeq }) {
  return readEvents({ dispatchDir, conversationId, afterSeq });
}