/** AUD-13 chat tools: scoped list/read/post over an injected board transport (item 2 deferred). */
import { normalizeMcpProjectKey, workProjectAllowed } from './vabes-mcp-board-status.mjs';

const PROJECT_KEY = /^[a-z0-9_-]{1,64}$/i;
const REQUEST_KEY = /^[a-z0-9][a-z0-9_-]{15,63}$/i;
const LIST_MAX = 30;
const READ_LIMIT_MAX = 30;
const MSG_CHARS = 4000;
const READ_TOTAL_CHARS = 40_000;
const POST_TEXT_MAX = 8000;

function toolErr(code) {
  return Object.assign(new Error(code), { code, mcp: true });
}

function assertAllowedProject(project, env) {
  if (typeof project !== 'string' || !PROJECT_KEY.test(project)) throw toolErr('invalid-project');
  const norm = normalizeMcpProjectKey(project);
  if (!workProjectAllowed(norm, env)) throw toolErr('project-not-allowed');
  return norm;
}

function clipText(text, max) {
  const s = String(text ?? '');
  return s.length <= max ? s : s.slice(0, max);
}

export function mcpChatToolDefinitions() {
  return [{
    name: 'vabes_conversations_list',
    description: 'List up to 30 conversations for one allowed project. Read-only.',
    inputSchema: {
      type: 'object',
      properties: { project: { type: 'string', minLength: 1, maxLength: 64 } },
      required: ['project'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_chat_read',
    description: 'Read bounded messages from one conversation (limit ≤ 30, optional beforeSeq). Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string', minLength: 1, maxLength: 64 },
        conversationId: { type: 'string', minLength: 1, maxLength: 64 },
        limit: { type: 'integer', minimum: 1, maximum: READ_LIMIT_MAX },
        beforeSeq: { type: 'integer', minimum: 0 },
      },
      required: ['project', 'conversationId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_chat_post',
    description: 'Append an untrusted MCP message (never starts a provider job). Idempotent on requestId.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string', minLength: 1, maxLength: 64 },
        conversationId: { type: 'string', minLength: 1, maxLength: 64 },
        text: { type: 'string', minLength: 1, maxLength: POST_TEXT_MAX },
        requestId: { type: 'string', minLength: 16, maxLength: 64 },
      },
      required: ['project', 'conversationId', 'text', 'requestId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  }];
}

export function createMcpChatBoardClient({
  fetch: fetchFn,
  getBoardHeaders,
  port = 7090,
  baseUrl = `http://127.0.0.1:${port}`,
} = {}) {
  if (typeof fetchFn !== 'function') throw new Error('fetch required');
  async function request(path, init = {}) {
    const auth = typeof getBoardHeaders === 'function' ? getBoardHeaders() : null;
    if (!auth) return { unavailable: true, error: 'board-unavailable' };
    try {
      const res = await fetchFn(`${baseUrl}${path}`, {
        ...init,
        headers: { ...auth, ...(init.headers || {}) },
      });
      let body = null;
      try { body = await res.json(); } catch { body = null; }
      if (!res.ok) return { unavailable: false, ok: false, status: res.status, body };
      return { unavailable: false, ok: true, status: res.status, body };
    } catch {
      return { unavailable: true, error: 'board-unavailable' };
    }
  }
  return {
    async listConversations(project) {
      return request(`/api/conv/list?project=${encodeURIComponent(project)}`, { method: 'GET' });
    },
    async readHistory(project, conversationId, { limit = READ_LIMIT_MAX, beforeSeq } = {}) {
      const q = new URLSearchParams({ project, conversationId, limit: String(Math.min(limit, READ_LIMIT_MAX)) });
      if (beforeSeq !== undefined && beforeSeq !== null) q.set('before', String(beforeSeq));
      return request(`/api/conv/history?${q}`, { method: 'GET' });
    },
    async postMessage(project, conversationId, { text, requestId, clientName }) {
      return request('/api/conv/mcp-post', {
        method: 'POST',
        body: JSON.stringify({
          project,
          conversationId,
          text,
          requestId,
          clientName: clientName || 'mcp-agent',
          origin: 'mcp',
          untrusted: true,
        }),
      });
    },
  };
}

export function createMcpChatHandlers(deps = {}) {
  const env = deps.env ?? process.env;
  const client = deps.client ?? (deps.fetch
    ? createMcpChatBoardClient({
      fetch: deps.fetch,
      getBoardHeaders: deps.getBoardHeaders,
      port: deps.port,
      baseUrl: deps.baseUrl,
    })
    : null);
  const clientName = deps.clientName ?? 'mcp-agent';

  function mapList(rows) {
    const slice = (Array.isArray(rows) ? rows : []).slice(0, LIST_MAX);
    return slice.map((row) => ({
      id: row.conversationId || row.id,
      title: clipText(row.title || row.thread || '', 200),
      leadProvider: row.leadProvider || row.provider || '',
      updatedAt: row.updatedAt || row.updated || '',
      busy: Boolean(row.busy),
    }));
  }

  function mapEvents(events) {
    let total = 0;
    const out = [];
    for (const evt of Array.isArray(events) ? events : []) {
      const text = clipText(evt.text ?? evt.content ?? '', MSG_CHARS);
      total += text.length;
      if (total > READ_TOTAL_CHARS) break;
      out.push({
        seq: evt.seq,
        role: evt.role || evt.from || 'unknown',
        origin: evt.origin || '',
        at: evt.at || evt.ts || '',
        text,
      });
      if (out.length >= READ_LIMIT_MAX) break;
    }
    return { messages: out, truncated: out.length < (events?.length ?? 0) || total > READ_TOTAL_CHARS };
  }

  return {
    async list(input) {
      try {
        const project = assertAllowedProject(input?.project, env);
        if (!client) return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
        const res = await client.listConversations(project);
        if (res.unavailable) return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
        if (!res.ok) return { isError: true, content: [{ type: 'text', text: res.body?.error || 'board-error' }] };
        const conversations = mapList(res.body?.items);
        return { content: [{ type: 'text', text: JSON.stringify({ project, conversations }) }] };
      } catch (error) {
        if (error?.mcp) return { isError: true, content: [{ type: 'text', text: error.code }] };
        return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
      }
    },
    async read(input) {
      try {
        const project = assertAllowedProject(input?.project, env);
        const conversationId = String(input?.conversationId || '');
        if (!conversationId) throw toolErr('invalid-conversation');
        const limit = Number(input?.limit ?? READ_LIMIT_MAX);
        if (!Number.isInteger(limit) || limit < 1 || limit > READ_LIMIT_MAX) throw toolErr('invalid-limit');
        if (!client) return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
        const res = await client.readHistory(project, conversationId, {
          limit,
          beforeSeq: input?.beforeSeq,
        });
        if (res.unavailable) return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
        if (!res.ok) return { isError: true, content: [{ type: 'text', text: res.body?.error || 'board-error' }] };
        const mapped = mapEvents(res.body?.events);
        return { content: [{ type: 'text', text: JSON.stringify({ project, conversationId, ...mapped }) }] };
      } catch (error) {
        if (error?.mcp) return { isError: true, content: [{ type: 'text', text: error.code }] };
        return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
      }
    },
    async post(input) {
      try {
        const project = assertAllowedProject(input?.project, env);
        const conversationId = String(input?.conversationId || '');
        const text = String(input?.text || '');
        const requestId = String(input?.requestId || '');
        if (!conversationId) throw toolErr('invalid-conversation');
        if (text.length < 1 || text.length > POST_TEXT_MAX) throw toolErr('invalid-text');
        if (!REQUEST_KEY.test(requestId)) throw toolErr('invalid-request-id');
        if (!client) return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
        const res = await client.postMessage(project, conversationId, { text, requestId, clientName });
        if (res.unavailable) return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
        if (!res.ok && res.status === 429) {
          return { isError: true, content: [{ type: 'text', text: 'rate-limit' }] };
        }
        if (!res.ok) return { isError: true, content: [{ type: 'text', text: res.body?.error || 'board-error' }] };
        const record = {
          project,
          conversationId,
          requestId,
          clientName,
          seq: res.body?.seq ?? null,
          duplicate: Boolean(res.body?.duplicate),
        };
        return { content: [{ type: 'text', text: JSON.stringify(record) }] };
      } catch (error) {
        if (error?.mcp) return { isError: true, content: [{ type: 'text', text: error.code }] };
        return { isError: true, content: [{ type: 'text', text: 'board-unavailable' }] };
      }
    },
  };
}