import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { handleConversationApi, conversationApiEnabled } from './monitor-conversation-api.mjs';
import { readEvents } from './conversation/store.mjs';
import { resolveChatDispatchDir } from './chat-sessions.mjs';
import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const token = 'fixture-token';
const conversationId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

async function waitFor(read, message) {
  const deadline = performance.now() + 5000;
  do {
    const result = await read();
    if (result) return result;
    await delay(10);
  } while (performance.now() < deadline);
  assert.fail(message);
}

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'conv-http-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(path.join(dispatch, 'chats'), { recursive: true });
  fs.writeFileSync(path.join(dispatch, 'status.json'), JSON.stringify({ project: 'demo' }), 'utf8');
  return {
    root,
    projects: { demo: { statusFile: path.join(dispatch, 'status.json') } },
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

async function http(projects, method, url, body) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = loopbackHeadersWithToken(token);
  req.destroy = () => {};
  const res = {
    code: 0,
    raw: '',
    headers: {},
    headersSent: false,
    writeHead(code, hdrs) { this.code = code; this.headers = hdrs || {}; this.headersSent = true; },
    write(chunk) { this.raw += chunk; return true; },
    end(value = '') { this.raw += value; },
  };
  const done = handleConversationApi(req, res, { token, port: 7090, projects, executor: async (input) => ({ ok: true, reply: `echo:${input.text}` }) });
  if (body !== undefined) queueMicrotask(() => { req.emit('data', Buffer.from(JSON.stringify(body))); req.emit('end'); });
  await done;
  let parsed;
  try { parsed = JSON.parse(res.raw); } catch { parsed = res.raw; }
  return { code: res.code, body: parsed, raw: res.raw, headers: res.headers };
}

test('conversation switch default off in settings shape', () => {
  assert.equal(conversationApiEnabled({ chat: { serviceV2: false } }), false);
  assert.equal(conversationApiEnabled({ chat: { serviceV2: true } }), true);
  assert.equal(conversationApiEnabled({}), false);
});

test('HTTP send authorisation body limit and SSE catch-up', async () => {
  const f = fixture();
  try {
    const sent = await http(f.projects, 'POST', '/api/conv/send', { project: 'demo', thread: 'architect', conversationId, text: 'hi', clientId: 'c1' });
    const noAuth = await (async () => {
      const req = new EventEmitter();
      req.method = 'POST';
      req.url = '/api/conv/send';
      req.headers = { host: '127.0.0.1:7090' };
      const res = { code: 0, raw: '', headersSent: false, writeHead(c) { this.code = c; this.headersSent = true; }, end(v = '') { this.raw += v; } };
      await handleConversationApi(req, res, { token, port: 7090, projects: f.projects });
      queueMicrotask(() => { req.emit('data', Buffer.from(JSON.stringify({ project: 'demo', thread: 'architect', conversationId, text: 'x', clientId: 'z' }))); req.emit('end'); });
      return res.code;
    })();
    assert.equal(noAuth, 403);
    assert.equal(sent.code, 200);
    assert.equal(sent.body.ok, true);
    const resolved = resolveChatDispatchDir('demo', f.projects);
    const finished = await waitFor(async () => {
      const events = await readEvents({ dispatchDir: resolved.dispatchDir, conversationId });
      return events.find((e) => e.type === 'job.finished' && e.jobId === sent.body.jobId);
    }, 'The sent job did not finish before SSE catch-up');
    const req = new EventEmitter();
    req.method = 'GET';
    req.url = `/api/conv/events?project=demo&conversationId=${conversationId}&after=0`;
    req.headers = loopbackHeadersWithToken(token);
    const res = { code: 0, raw: '', headers: {}, headersSent: false, writeHead(c, h) { this.code = c; this.headers = h; this.headersSent = true; }, write(c) { this.raw += c; return true; }, end() {} };
    try {
      await handleConversationApi(req, res, { token, port: 7090, projects: f.projects });
      assert.equal(res.headers['content-type'], 'text/event-stream; charset=utf-8');
      await waitFor(
        () => res.raw.includes(`data: ${JSON.stringify(finished)}\n\n`),
        'SSE did not replay the persisted job.finished event',
      );
    } finally {
      req.emit('close');
    }
  } finally { f.cleanup(); }
});

test('mcp-post requires page token and never runs a job', async () => {
  const f = fixture();
  const pageToken = 'page-token-fixture-32-chars-abcdef';
  try {
    const req = new EventEmitter();
    req.method = 'POST';
    req.url = '/api/conv/mcp-post';
    req.headers = {
      host: '127.0.0.1:7090',
      'x-loops-token': pageToken,
      'content-type': 'application/json',
    };
    const res = {
      code: 0,
      raw: '',
      headersSent: false,
      writeHead(c) { this.code = c; this.headersSent = true; },
      end(v = '') { this.raw += v; },
    };
    const body = {
      project: 'demo',
      conversationId,
      text: 'agent summary',
      requestId: 'mcp-http-test-00001',
      clientName: 'claude-code',
    };
    const done = handleConversationApi(req, res, {
      token: pageToken,
      port: 7090,
      projects: f.projects,
      executor: async () => { throw new Error('job should not start'); },
    });
    queueMicrotask(() => { req.emit('data', Buffer.from(JSON.stringify(body))); req.emit('end'); });
    await done;
    assert.equal(res.code, 200);
    const parsed = JSON.parse(res.raw);
    assert.equal(parsed.ok, true);
    assert.equal(typeof parsed.seq, 'number');
    const events = await readEvents({ dispatchDir: resolveChatDispatchDir('demo', f.projects).dispatchDir, conversationId, limit: 10 });
    assert.equal(events.some((e) => e.type === 'mcp.message' && e.text === 'agent summary' && e.role === 'mcp'), true);
    assert.equal(events.some((e) => e.type === 'job.started'), false);
  } finally {
    f.cleanup();
  }
});

test('conv send rejects bridge token without page token', async () => {
  const f = fixture();
  try {
    const req = new EventEmitter();
    req.method = 'POST';
    req.url = '/api/conv/send';
    req.headers = {
      host: '127.0.0.1:7090',
      'x-vabes-bridge-token': 'bridge-fixture-32-chars-abcdefghij',
      'content-type': 'application/json',
    };
    const res = {
      code: 0,
      raw: '',
      headersSent: false,
      writeHead(c) { this.code = c; this.headersSent = true; },
      end(v = '') { this.raw += v; },
    };
    const done = handleConversationApi(req, res, {
      token: 'page-token',
      port: 7090,
      projects: f.projects,
    });
    queueMicrotask(() => { req.emit('data', Buffer.from('{}')); req.emit('end'); });
    await done;
    assert.equal(res.code, 403);
  } finally {
    f.cleanup();
  }
});
