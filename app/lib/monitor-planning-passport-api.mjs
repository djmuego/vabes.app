import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chatRequestAuthorized } from './monitor-chat-api.mjs';
import { resolveChatDispatchDir, sanitizeThreadId } from './chat-sessions.mjs';
import { createConversationPassportStore } from './planning-conversation-passport-store.mjs';
import { loadPlanningPassportHandoff } from './planning-passport-handoff.mjs';

const CHAT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COMMAND = /^\/(?:memory|память)\s+(goal|scope|next|blocker|цель|границы|шаг|блокер)\s*:\s*(.+)$/isu;
const KINDS = { goal: 'goal-set', scope: 'scope-set', next: 'next-step-set', blocker: 'blocker-set', цель: 'goal-set', границы: 'scope-set', шаг: 'next-step-set', блокер: 'blocker-set' };

function fail(code, status = 400) { return Object.assign(new Error(code), { code, status }); }
function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 4000) { reject(fail('too-large', 413)); req.destroy(); }
      else chunks.push(chunk);
    });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(fail('bad-json')); } });
    req.on('error', reject);
  });
}

/** Resolve one exact named chat from its existing server mirror. */
export function readPlanningPassportChat({ projectKey, thread, chatId }, projects) {
  if (!CHAT_ID.test(String(chatId || '')) || typeof thread !== 'string' || sanitizeThreadId(thread) !== thread) throw fail('invalid-chat-identity');
  const resolved = resolveChatDispatchDir(projectKey, typeof projects === 'function' ? projects() : projects);
  if (!resolved.ok) throw fail(resolved.error, resolved.httpStatus || 404);
  const file = path.join(resolved.dispatchDir, 'chats', `planning-${thread}.json`);
  let state;
  try {
    if (!fs.lstatSync(file).isFile() || fs.statSync(file).size > 32 * 1024 * 1024) throw fail('chat-unavailable', 404);
    state = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch { throw fail('chat-unavailable', 404); }
  if (state?.v !== 1 || state.project !== resolved.key || state.thread !== thread) throw fail('chat-unavailable', 404);
  const candidates = [
    ...(state.activeMeta?.chatId === chatId ? [{ messages: state.messages }] : []),
    ...(Array.isArray(state.history) ? state.history.filter(row => row?.chatId === chatId) : []),
  ];
  if (candidates.length !== 1 || !Array.isArray(candidates[0].messages)) throw fail('chat-ambiguous', 409);
  return { projectKey: resolved.key, thread, chatId, messages: candidates[0].messages };
}

function findMessage(scope, messageId, projects) {
  const resolved = resolveChatDispatchDir(scope.projectKey, typeof projects === 'function' ? projects() : projects);
  if (!resolved.ok) return null;
  const dir = path.join(resolved.dispatchDir, 'chats');
  let files;
  try { files = fs.readdirSync(dir).filter(name => /^planning-(?:architect|project-architect|lane-\d{1,4}|task-[a-z0-9._-]+|agent-[a-z0-9-]+)\.json$/i.test(name)).slice(0, 200); }
  catch { return null; }
  const matches = [];
  for (const file of files) {
    const thread = file.slice('planning-'.length, -'.json'.length);
    try {
      const chat = readPlanningPassportChat({ projectKey: scope.projectKey, thread, chatId: scope.chatId }, projects);
      const message = chat.messages.find(row => row?.id === messageId);
      if (message) matches.push(message);
    } catch {}
  }
  return matches.length === 1 ? matches[0] : null;
}

export function createPlanningPassportRuntime({ rootDir, accountId, projects, token }) {
  const store = createConversationPassportStore({
    rootDir,
    resolveMessage: (scope, id) => {
      const message = findMessage(scope, id, projects);
      return message ? { id: message.id, role: message.role } : null;
    },
    resolveEvidence: () => null,
    authorizeDecision: () => false,
    verifyBudget: () => false,
  });
  const scoped = ({ projectKey, thread, chatId }) => {
    readPlanningPassportChat({ projectKey, thread, chatId }, projects);
    return { accountId, projectKey, chatId };
  };
  async function handoff(identity, options) {
    return loadPlanningPassportHandoff(store, scoped(identity), options);
  }
  async function handle(req, res) {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname !== '/api/planning-passport') return false;
    if (!chatRequestAuthorized(req, token)) { res.writeHead(403); res.end('forbidden'); return true; }
    try {
      if (req.method === 'GET') {
        const identity = { projectKey: url.searchParams.get('project'), thread: url.searchParams.get('thread'), chatId: url.searchParams.get('chatId') };
        const scope = scoped(identity);
        const loaded = store.load(scope);
        const checkpoint = await handoff(identity);
        send(res, 200, { ok: true, revision: loaded.revision, checkpoint });
        return true;
      }
      if (req.method === 'POST') {
        const body = await readBody(req);
        const identity = { projectKey: body.project, thread: body.thread, chatId: body.chatId };
        const scope = scoped(identity);
        const chat = readPlanningPassportChat(identity, projects);
        const message = chat.messages.find(row => row?.id === body.messageId && row?.role === 'user');
        const command = COMMAND.exec(String(message?.text || '').trim());
        if (!command) throw fail('explicit-owner-command-required');
        if (!Number.isSafeInteger(message.at) || message.at <= 0) throw fail('invalid-message-time');
        const event = {
          eventId: 'memory-' + crypto.createHash('sha256').update(`${scope.projectKey}|${scope.chatId}|${message.id}`).digest('hex').slice(0, 40),
          kind: KINDS[command[1].toLowerCase()],
          at: message.at, sourceMessageId: message.id,
          text: command[2].replace(/\s+/gu, ' ').trim(),
        };
        const result = store.append(scope, { expectedRevision: body.expectedRevision, event });
        send(res, 200, { ok: true, ...result, checkpoint: await handoff(identity) });
        return true;
      }
      send(res, 405, { ok: false, error: 'method-not-allowed' });
    } catch (error) {
      const code = error?.code || 'passport-unavailable';
      send(res, error?.status || (['stale-revision', 'replay-conflict'].includes(code) ? 409 : 400), { ok: false, error: code, ...(Number.isSafeInteger(error?.revision) ? { revision: error.revision } : {}) });
    }
    return true;
  }
  return { handoff, handle };
}
