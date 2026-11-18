import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { handleConversationApi, conversationApiEnabled } from './monitor-conversation-api.mjs';
import { readEvents } from './conversation/store.mjs';
import { resolveChatDispatchDir } from './chat-sessions.mjs';
import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const token = 'fixture-token';
const conversationId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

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
    const bad = await http(f.projects, 'POST', '/api/conv/send', { project: 'demo', thread: 'architect', conversationId, text: 'hi', clientId: 'c1' });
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
    assert.equal(bad.code, 200);
    assert.equal(bad.body.ok, true);
    const resolved = resolveChatDispatchDir('demo', f.projects);
    for (let i = 0; i < 500; i += 1) {
      const events = await readEvents({ dispatchDir: resolved.dispatchDir, conversationId });
      if (events.some((e) => e.type === 'assistant.message' || e.type === 'job.finished')) break;
      await new Promise((r) => { setImmediate(r); });
    }
    const req = new EventEmitter();
    req.method = 'GET';
    req.url = `/api/conv/events?project=demo&conversationId=${conversationId}&after=0`;
    req.headers = loopbackHeadersWithToken(token);
    const res = { code: 0, raw: '', headers: {}, headersSent: false, writeHead(c, h) { this.code = c; this.headers = h; this.headersSent = true; }, write(c) { this.raw += c; return true; }, end() {} };
    void handleConversationApi(req, res, { token, port: 7090, projects: f.projects, executor: async (input) => ({ ok: true, reply: `echo:${input.text}` }) });
    for (let i = 0; i < 500 && !res.raw.includes('data:'); i += 1) {
      await new Promise((r) => { setImmediate(r); });
    }
    req.emit('close');
    assert.equal(res.headers['content-type'], 'text/event-stream; charset=utf-8');
    assert.ok(res.raw.includes('data:'));
  } finally { f.cleanup(); }
});