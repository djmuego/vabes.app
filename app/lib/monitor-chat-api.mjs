/**
 * Loopback chat API for the board (W155). Token + local Origin, same as /api/plan.
 * CLI replies go through planning-architect-cli (windowsHide: true). Tests inject a fake executor.
 */
import { runMcpPrimaryWithFailover } from './vabes-connector-executor.mjs';
import {
  appendChatMessage,
  clipChatText,
  estimateChatContext,
  loadChatSession,
  maskChatSecrets,
  normalizeChatIntent,
  resolveChatDispatchDir,
  sanitizeThreadId,
} from './chat-sessions.mjs';

import { authorizeLocalRequest } from './local-request-auth.mjs';

export const CHAT_API_PATHS = Object.freeze(['/api/chat', '/api/chat/events']);
export const LOCAL_ORIGIN_RX = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;

/**
 * @param {{ headers?: Record<string, string>, method?: string }} req
 * @param {string} token
 * @param {number} [port]
 */
export function chatRequestAuthorized(req, token, port = 7090) {
  return authorizeLocalRequest(req, { token, port, requireToken: true }).ok;
}

/**
 * @param {string} event
 * @param {unknown} data
 */
export function formatChatSse(event, data) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * In-process fake executor — no spawn, no provider, no window.
 * @param {{ text: string, intent?: string, lang?: string, channel?: string, onDelta?: (chunk: string) => void }} input
 */
export function fakeChatExecutor(input = {}) {
  const intent = normalizeChatIntent(input.intent);
  const text = clipChatText(input.text);
  const reply = maskChatSecrets(`fake:${intent}:${text}`);
  if (typeof input.onDelta === 'function') {
    for (const chunk of reply.match(/.{1,24}/g) || [reply]) input.onDelta(chunk);
  }
  return { ok: true, source: 'fake', reply };
}

function pickExecutor(deps) {
  if (typeof deps.executor === 'function') return deps.executor;
  if (process.env.VABES_CHAT_FAKE === '1' || process.env.NODE_TEST_CONTEXT) return fakeChatExecutor;
  return (input) =>
    runMcpPrimaryWithFailover(input, { mcpHost: deps.mcpHost ?? null }).then((run) => {
      const reply = maskChatSecrets(String(run?.reply || run?.message || ''));
      if (run?.ok && typeof input.onDelta === 'function' && reply) input.onDelta(reply);
      return run;
    });
}

function sendJson(res, obj, code = 200) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function wantsStream(req, body) {
  if (body?.stream === true) return true;
  const accept = String(req.headers?.accept || '');
  return accept.includes('text/event-stream');
}

function historyPayload(resolved, session) {
  const context = estimateChatContext(session.messages);
  return {
    ok: true,
    project: resolved.key,
    name: resolved.pr?.name || resolved.key,
    thread: session.thread,
    messages: session.messages,
    context,
  };
}

/**
 * @param {{ project?: string, thread?: string }} query
 * @param {Record<string, unknown>} projects
 * @param {object} [io]
 */
export function handleChatHistoryGet(query, projects, io) {
  const resolved = resolveChatDispatchDir(query?.project, projects);
  if (!resolved.ok) {
    return {
      status: resolved.httpStatus || 404,
      body: { ok: false, error: resolved.error, message: resolved.error },
    };
  }
  const thread = sanitizeThreadId(query?.thread);
  if (!thread) return { status: 400, body: { ok: false, error: 'bad-thread' } };
  const loaded = loadChatSession(resolved.dispatchDir, thread, io);
  const session = { ...loaded.session, project: loaded.session.project || resolved.key };
  return { status: 200, body: historyPayload(resolved, session) };
}

/**
 * @param {{
 *   project?: string, thread?: string, text?: string, intent?: string,
 *   channel?: string, lang?: string, authorId?: string,
 * }} body
 * @param {Record<string, unknown>} projects
 * @param {{ executor?: Function, io?: object, onDelta?: Function }} [deps]
 */
export async function handleChatSend(body, projects, deps = {}) {
  const resolved = resolveChatDispatchDir(body?.project, projects);
  if (!resolved.ok) {
    return {
      status: resolved.httpStatus || 404,
      body: { ok: false, error: resolved.error, message: resolved.error },
    };
  }
  const thread = sanitizeThreadId(body?.thread);
  if (!thread) return { status: 400, body: { ok: false, error: 'bad-thread' } };
  const text = clipChatText(body?.text);
  if (!text) return { status: 400, body: { ok: false, error: 'empty-text' } };
  const intent = normalizeChatIntent(body?.intent);
  const lang = body?.lang === 'en' ? 'en' : 'ru';
  const io = deps.io;
  const earlier = loadChatSession(resolved.dispatchDir, thread, io).session.messages;
  const user = appendChatMessage(
    resolved.dispatchDir,
    thread,
    {
      role: 'user',
      authorId: String(body?.authorId || 'owner').slice(0, 64),
      kind: 'text',
      intent,
      text,
    },
    { project: resolved.key },
    io,
  );
  if (!user.ok) return { status: 400, body: { ok: false, error: user.error } };
  if (typeof deps.onUser === 'function') deps.onUser(user.message);

  const deferred = intent === 'note' || intent === 'assignment';
  if (deferred) {
    const loaded = loadChatSession(resolved.dispatchDir, thread, io);
    return {
      status: 200,
      body: {
        ...historyPayload(resolved, loaded.session),
        user: user.message,
        deferred: true,
        planHook: intent === 'assignment' ? 'not-wired' : undefined,
      },
    };
  }

  const executor = pickExecutor(deps);
  let run;
  try {
    if (typeof deps.beforeEntitlementAction === 'function') deps.beforeEntitlementAction('architect.send');
    const licenseActive =
      typeof deps.licenseActive === 'function' ? deps.licenseActive() : deps.licenseActive;
    const reasoning = typeof deps.reasoning === 'function' ? deps.reasoning() : deps.reasoning;
    const mcp = typeof deps.mcpSettings === 'function' ? deps.mcpSettings() : deps.mcpSettings;
    const mcpSnapshot = typeof deps.mcpSnapshot === 'function' ? deps.mcpSnapshot() : deps.mcpSnapshot;
    run = await Promise.resolve(
      executor({
        text,
        intent,
        lang,
        channel: String(body?.channel || 'cursor').toLowerCase(),
        projectLabel: resolved.pr?.name || resolved.key,
        history: earlier.slice(-12).map(row => ({ role: row.role, text: row.text })),
        onDelta: deps.onDelta,
        licenseActive,
        reasoning,
        mcp,
        mcpSnapshot,
      }),
    );
    if (run && typeof run.then === 'function') run = await run;
  } catch (e) {
    run = { ok: false, source: 'executor', message: maskChatSecrets(String(e?.message || e)) };
  }

  const replyText = clipChatText(run?.ok ? run.reply : run?.message);
  const assistant = appendChatMessage(
    resolved.dispatchDir,
    thread,
    {
      role: 'assistant',
      authorId: 'architect',
      kind: run?.ok ? 'text' : 'error',
      intent: 'message',
      text: replyText || (lang === 'en' ? 'No reply.' : 'Нет ответа.'),
      source: run?.source || 'local',
    },
    { project: resolved.key },
    io,
  );
  const loaded = loadChatSession(resolved.dispatchDir, thread, io);
  return {
    status: run?.ok ? 200 : 502,
    body: {
      ...historyPayload(resolved, loaded.session),
      user: user.message,
      assistant: assistant.message,
      source: run?.source,
      ok: Boolean(run?.ok),
      error: run?.ok ? undefined : run?.message || 'executor-failed',
    },
  };
}

function readBody(req, limit = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        tooBig = true;
        req.destroy();
        reject(Object.assign(new Error('too large'), { code: 'too-large' }));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (tooBig) return;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function openSse(res) {
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-store',
    connection: 'keep-alive',
  });
}

/**
 * Monitor entry: returns true when the request was handled.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ token: string, projects: Record<string, unknown> | (() => Record<string, unknown>), log?: Function, executor?: Function, io?: object, sseKeepAliveMs?: number }} deps
 */
export async function handleChatApi(req, res, deps = {}) {
  const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
  if (!CHAT_API_PATHS.includes(pathname)) return false;

  const port = Number(deps.port) || 7090;
  if (!chatRequestAuthorized(req, deps.token, port)) {
    res.writeHead(403);
    res.end('forbidden');
    return true;
  }

  const projects = typeof deps.projects === 'function' ? deps.projects() : deps.projects || {};
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const log = deps.log || (() => {});

  try {
    if (pathname === '/api/chat' && req.method === 'GET') {
      const { status, body } = handleChatHistoryGet(
        { project: url.searchParams.get('project'), thread: url.searchParams.get('thread') },
        projects,
        deps.io,
      );
      sendJson(res, body, status);
      return true;
    }

    if (pathname === '/api/chat/events' && req.method === 'GET') {
      const { status, body } = handleChatHistoryGet(
        { project: url.searchParams.get('project'), thread: url.searchParams.get('thread') },
        projects,
        deps.io,
      );
      if (status !== 200) {
        sendJson(res, body, status);
        return true;
      }
      openSse(res);
      const after = url.searchParams.get('after') || '';
      let messages = body.messages;
      if (after) {
        const idx = body.messages.findIndex((m) => m.id === after);
        messages = idx >= 0 ? body.messages.slice(idx + 1) : body.messages;
      }
      res.write(formatChatSse('snapshot', { ...body, messages }));
      const keep = Number.isFinite(deps.sseKeepAliveMs)
        ? deps.sseKeepAliveMs
        : process.env.NODE_TEST_CONTEXT
          ? 0
          : 15000;
      if (!keep) {
        res.end();
        return true;
      }
      const timer = setInterval(() => {
        try {
          res.write(': heartbeat\n\n');
        } catch {
          clearInterval(timer);
        }
      }, keep);
      req.on('close', () => {
        clearInterval(timer);
        try {
          res.end();
        } catch {
          /* */
        }
      });
      if (typeof timer.unref === 'function') timer.unref();
      return true;
    }

    if (pathname === '/api/chat' && req.method === 'POST') {
      let raw;
      try {
        raw = await readBody(req);
      } catch (e) {
        if (e?.code === 'too-large') {
          res.writeHead(413);
          res.end('too large');
          return true;
        }
        sendJson(res, { ok: false, error: 'bad-body' }, 400);
        return true;
      }
      let body;
      try {
        body = JSON.parse(raw || '{}');
      } catch {
        sendJson(res, { ok: false, error: 'bad-json' }, 400);
        return true;
      }
      if (wantsStream(req, body)) {
        openSse(res);
        const out = await handleChatSend(body, projects, {
          ...deps,
          onUser: (row) => res.write(formatChatSse('user', row)),
          onDelta: (chunk) => res.write(formatChatSse('delta', { text: chunk })),
        });
        if (out.body?.ok === false || out.status >= 400) {
          res.write(formatChatSse('error', { ok: false, error: out.body?.error, status: out.status }));
        } else {
          res.write(formatChatSse('done', out.body));
        }
        res.end();
        return true;
      }
      const out = await handleChatSend(body, projects, deps);
      sendJson(res, out.body, out.status);
      return true;
    }

    res.writeHead(405);
    res.end('method not allowed');
    return true;
  } catch (e) {
    log('chat api error ' + maskChatSecrets(String(e && e.stack ? e.stack : e)));
    try {
      if (!res.headersSent) sendJson(res, { ok: false, error: 'internal' }, 500);
      else res.end();
    } catch {
      /* */
    }
    return true;
  }
}
