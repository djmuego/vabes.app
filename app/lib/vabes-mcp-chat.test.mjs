import test from 'node:test';
import assert from 'node:assert/strict';
import { createMcpChatBoardClient, createMcpChatHandlers } from './vabes-mcp-chat.mjs';

function env(allowed = 'demo') {
  return { VABES_MCP_ALLOWED_PROJECTS: allowed, VABES_MCP_BOARD_PORT: '7090' };
}

const fixtureHeaders = () => ({
  'content-type': 'application/json',
  'x-fixture-board-auth': 'injected-only',
});

test('chat tools refuse projects outside the allowlist', async () => {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ items: [] }) };
  };
  const handlers = createMcpChatHandlers({ fetch, getBoardHeaders: fixtureHeaders, env: env('demo') });
  const list = await handlers.list({ project: 'other' });
  assert.equal(list.isError, true);
  assert.equal(list.content[0].text, 'project-not-allowed');
  assert.equal(calls.length, 0);
  const read = await handlers.read({ project: 'other', conversationId: 'c1' });
  assert.equal(read.content[0].text, 'project-not-allowed');
  const post = await handlers.post({
    project: 'other',
    conversationId: 'c1',
    text: 'hi',
    requestId: 'mcp-chat-test-0001',
  });
  assert.equal(post.content[0].text, 'project-not-allowed');
});

test('chat board client uses only injected headers, never the page token', async () => {
  const seen = [];
  const fetch = async (url, init) => {
    seen.push(init.headers);
    return { ok: true, json: async () => ({ items: [] }) };
  };
  const client = createMcpChatBoardClient({
    fetch,
    getBoardHeaders: fixtureHeaders,
    port: 7091,
    baseUrl: 'http://127.0.0.1:7091',
  });
  await client.listConversations('demo');
  assert.equal(seen.length, 1);
  assert.equal(seen[0]['x-fixture-board-auth'], 'injected-only');
  assert.equal(seen[0]['x-loops-token'], undefined);
  assert.equal(seen[0]['x-vabes-bridge-token'], undefined);
});

test('chat read bounds messages and refuses oversize limits', async () => {
  const long = 'x'.repeat(5000);
  const events = Array.from({ length: 40 }, (_, i) => ({ seq: i + 1, role: 'user', text: long }));
  const fetch = async () => ({ ok: true, json: async () => ({ events }) });
  const handlers = createMcpChatHandlers({ fetch, getBoardHeaders: fixtureHeaders, env: env('demo') });
  const bad = await handlers.read({ project: 'demo', conversationId: 'abc', limit: 99 });
  assert.equal(bad.content[0].text, 'invalid-limit');
  const good = await handlers.read({ project: 'demo', conversationId: 'abc', limit: 30 });
  const parsed = JSON.parse(good.content[0].text);
  assert.equal(parsed.messages.length, 10);
  assert.equal(parsed.messages[0].text.length, 4000);
  assert.equal(parsed.truncated, true);
});

test('chat post is idempotent, rate-limited, and hits mcp-post', async () => {
  const seen = new Map();
  const fetch = async (url, init) => {
    if (String(url).includes('mcp-post')) {
      const body = JSON.parse(init.body);
      if (seen.has(body.requestId)) {
        return { ok: true, json: async () => ({ seq: seen.get(body.requestId), duplicate: true }) };
      }
      const seq = seen.size + 1;
      seen.set(body.requestId, seq);
      assert.equal(body.origin, 'mcp');
      assert.equal(body.untrusted, true);
      if (seen.size > 30) return { ok: false, status: 429, json: async () => ({ error: 'rate-limit' }) };
      return { ok: true, json: async () => ({ seq }) };
    }
    return { ok: true, json: async () => ({ items: [] }) };
  };
  const handlers = createMcpChatHandlers({
    fetch,
    getBoardHeaders: fixtureHeaders,
    env: env('demo'),
    clientName: 'codex-fixture',
  });
  const body = {
    project: 'demo',
    conversationId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    text: 'hello',
    requestId: 'mcp-chat-test-0002',
  };
  const first = await handlers.post(body);
  const r1 = JSON.parse(first.content[0].text);
  assert.equal(r1.seq, 1);
  const dup = await handlers.post(body);
  const r2 = JSON.parse(dup.content[0].text);
  assert.equal(r2.duplicate, true);
  assert.equal(seen.size, 1);
  for (let i = 0; i < 29; i++) {
    const rid = `mcp-chat-rate-${String(i).padStart(4, '0')}`;
    const res = await handlers.post({ ...body, requestId: rid, text: `m${i}` });
    assert.notEqual(res.content[0].text, 'rate-limit', `post ${i}`);
  }
  const blocked = await handlers.post({
    ...body,
    requestId: 'mcp-chat-rate-9999',
    text: 'one more',
  });
  assert.equal(blocked.content[0].text, 'rate-limit');
});

test('without injected board headers yields board-unavailable', async () => {
  const handlers = createMcpChatHandlers({
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    env: env('demo'),
  });
  const list = await handlers.list({ project: 'demo' });
  assert.equal(list.content[0].text, 'board-unavailable');
});