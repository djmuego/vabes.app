import fs from 'node:fs';
import path from 'node:path';
import { chatRequestAuthorized, LOCAL_ORIGIN_RX } from './monitor-chat-api.mjs';
import { resolveChatDispatchDir, sanitizeThreadId } from './chat-sessions.mjs';
import { buildExternalOpen, chatIdentityKey } from './chat-external-session.mjs';
import { ensureArchitectMcpConfig } from './architect-mcp-config.mjs';
import { resolveArchitectCli } from './planning-architect-cli.mjs';
import { createClaudeChatSessionBridge } from './claude-chat-session.mjs';
import { appendArchitectChannelJournal } from './architect-channel-journal.mjs';
import { conversationApiEnabled } from './monitor-conversation-api.mjs';

const MAX_BODY_BYTES = 8192;
const OWNER_HEADER = 'external-open';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('body-too-large'), { code: 'body-too-large' });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('bad-json'), { code: 'bad-json' }); }
}

function resolveWorkFolder(project, thread, projects, repoRoot) {
  if (String(thread || '') === 'architect') return repoRoot;
  const record = projects?.[project];
  const folder = record?.folder;
  if (typeof folder === 'string' && path.isAbsolute(folder) && fs.existsSync(folder)) return folder;
  const resolved = resolveChatDispatchDir(project, projects);
  if (!resolved.ok) return null;
  const cwd = path.dirname(resolved.dispatchDir);
  return fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory() ? cwd : null;
}

export const CHAT_EXTERNAL_OPEN_PATH = '/api/chat/external-open';

/**
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 */
export async function handleChatExternalOpenApi(req, res, ctx) {
  const pathname = req.url?.split('?')[0] || '';
  if (pathname !== CHAT_EXTERNAL_OPEN_PATH || req.method !== 'POST') return false;
  const port = Number(ctx.port ?? 7090);
  if (!chatRequestAuthorized(req, ctx.token, port)) {
    json(res, 403, { ok: false, error: 'forbidden' });
    return true;
  }
  const origin = String(req.headers?.origin || '');
  if (origin && !LOCAL_ORIGIN_RX.test(origin)) {
    json(res, 403, { ok: false, error: 'forbidden-origin' });
    return true;
  }
  if (String(req.headers?.['x-vabes-owner-action'] || '') !== OWNER_HEADER) {
    json(res, 403, { ok: false, error: 'owner-action-required' });
    return true;
  }
  let body;
  try { body = await readBody(req); }
  catch (e) {
    json(res, e.code === 'body-too-large' ? 413 : 400, { ok: false, error: e.code || 'bad-input' });
    return true;
  }
  const project = String(body?.project || '').toLowerCase();
  const thread = sanitizeThreadId(body?.thread);
  const chatId = String(body?.chatId || '');
  const target = String(body?.target || '').toLowerCase();
  const mode = String(body?.mode || 'advice');
  const identity = { project, thread, chatId };
  const projects = ctx.projects || {};
  if (!projects[project]) {
    json(res, 404, { ok: false, error: 'unknown-project' });
    return true;
  }
  if (!thread || !UUID.test(chatId) || !['terminal', 'copy'].includes(target)) {
    json(res, 400, { ok: false, error: 'bad-input' });
    return true;
  }
  const bridge = ctx.bridge || createClaudeChatSessionBridge(ctx.owlDir);
  const serviceV2 = conversationApiEnabled(ctx.settings?.());
  const resolved = resolveChatDispatchDir(project, projects);
  const binding = await bridge.lookup(identity, {
    serviceV2,
    dispatchDir: resolved.ok ? resolved.dispatchDir : '',
    conversationId: chatId,
  });
  if (binding.status === 'corrupt') {
    json(res, 409, { ok: false, error: 'binding-corrupt' });
    return true;
  }
  if (binding.status !== 'ok' || !binding.sessionId) {
    json(res, 409, { ok: false, error: 'no-binding', message: 'Сначала отправьте в этот чат одно сообщение по маршруту Claude' });
    return true;
  }
  if (bridge.isBusy(identity)) {
    json(res, 409, { ok: false, error: 'vabes-turn-active', message: 'Архитектор сейчас отвечает в Vabes — дождитесь ответа' });
    return true;
  }
  if (ctx.externalOpen?.isOpen?.(identity)) {
    json(res, 409, { ok: false, error: 'already-open-outside', message: 'Беседа уже открыта в Claude Code' });
    return true;
  }
  const folder = resolveWorkFolder(project, thread, projects, ctx.repoRoot);
  if (!folder) {
    json(res, 404, { ok: false, error: 'workspace-unavailable' });
    return true;
  }
  const mcpConfigPath = ensureArchitectMcpConfig(ctx.owlDir, { nodePath: process.execPath });
  let exe;
  try {
    exe = ctx.resolveCli ? await ctx.resolveCli() : await resolveArchitectCli('claude');
  } catch {
    json(res, 503, { ok: false, error: 'cli-unavailable' });
    return true;
  }
  if (bridge.isBusy(identity) || ctx.externalOpen?.isOpen?.(identity)) {
    json(res, 409, {
      ok: false,
      error: bridge.isBusy(identity) ? 'vabes-turn-active' : 'already-open-outside',
      message: bridge.isBusy(identity)
        ? 'Архитектор сейчас отвечает в Vabes — дождитесь ответа'
        : 'Беседа уже открыта в Claude Code',
    });
    return true;
  }
  let built;
  try {
    built = buildExternalOpen({
      exe,
      sessionId: binding.sessionId,
      folder,
      mode,
      mcpConfigPath,
      allowedProjects: project === 'vabes' ? 'vabes' : [project, 'vabes'],
    });
  } catch (e) {
    json(res, 400, { ok: false, error: e.code || 'build-failed' });
    return true;
  }
  if (target === 'copy') {
    appendArchitectChannelJournal({
      channel: 'claude-external-open',
      ok: true,
      projectKey: project,
      detail: `${thread}:${target}`,
    });
    json(res, 200, { ok: true, command: built.command });
    return true;
  }
  const terminal = ctx.terminal;
  if (!terminal?.createShellSession) {
    json(res, 503, { ok: false, error: 'terminal-unavailable' });
    return true;
  }
  const title = typeof body?.title === 'string' ? body.title.slice(0, 80) : 'Claude Code';
  const openKey = chatIdentityKey(identity);
  const created = terminal.createShellSession(project, {
    name: `Claude Code · ${title}`,
    bootstrap: built.command,
    externalOpenKey: openKey,
    cwd: folder,
  });
  if (!created.ok) {
    appendArchitectChannelJournal({
      channel: 'claude-external-open',
      ok: false,
      projectKey: project,
      detail: `${thread}:${target}:${created.error || 'terminal-failed'}`,
    });
    json(res, created.status || 409, { ok: false, error: created.error || 'terminal-failed' });
    return true;
  }
  ctx.externalOpen?.register(identity, created.session.id);
  appendArchitectChannelJournal({
    channel: 'claude-external-open',
    ok: true,
    projectKey: project,
    detail: `${thread}:${target}`,
  });
  json(res, 200, { ok: true, terminalSessionId: created.session.id, command: built.command });
  return true;
}