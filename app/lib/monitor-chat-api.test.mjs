import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import {
  CHAT_API_PATHS,
  chatRequestAuthorized,
  fakeChatExecutor,
  formatChatSse,
  handleChatApi,
  handleChatHistoryGet,
  handleChatSend,
} from './monitor-chat-api.mjs';
import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const TOKEN = 'session-fixture';
const AUTH = loopbackHeadersWithToken(TOKEN);
const here = path.dirname(fileURLToPath(import.meta.url));
const SECRET_FIXTURE = path.join(here, 'fixtures', 'chat', 'history-with-secret.json');

function tmpProject() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-chat-api-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(path.join(dispatch, 'chats'), { recursive: true });
  return {
    root,
    dispatch,
    projects: { demo: { name: 'Demo', statusFile: path.join(dispatch, 'status.json') } },
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function mockRes() {
  const chunks = [];
  return {
    headersSent: false,
    status: 0,
    headers: {},
    writeHead(code, headers) {
      this.status = code;
      this.headers = headers || {};
      this.headersSent = true;
    },
    write(s) {
      chunks.push(String(s));
    },
    end(s) {
      if (s) chunks.push(String(s));
      this.ended = true;
    },
    get body() {
      return chunks.join('');
    },
  };
}

function mockReq({ method, url, headers, body }) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = headers || {};
  req.destroy = () => req.emit('error', Object.assign(new Error('destroyed'), { code: 'too-large' }));
  queueMicrotask(() => {
    if (body != null) {
      const raw = typeof body === 'string' ? body : JSON.stringify(body);
      req.emit('data', Buffer.from(raw));
    }
    req.emit('end');
  });
  return req;
}

test('chatRequestAuthorized matches /api/plan token + local Origin', () => {
  assert.equal(chatRequestAuthorized({ headers: AUTH }, TOKEN), true);
  assert.equal(
    chatRequestAuthorized({ headers: { ...AUTH, origin: 'http://127.0.0.1:7090' } }, TOKEN),
    true,
  );
  assert.equal(chatRequestAuthorized({ headers: {} }, TOKEN), false);
  assert.equal(
    chatRequestAuthorized({ headers: { ...AUTH, origin: 'https://evil.test' } }, TOKEN),
    false,
  );
});

test('fakeChatExecutor never needs a CLI and masks secrets in the echo', () => {
  const chunks = [];
  const r = fakeChatExecutor({
    text: 'hi sk-abcdefghijklmnopqrstuvwxyz0123456789',
    intent: 'question',
    onDelta: (c) => chunks.push(c),
  });
  assert.equal(r.ok, true);
  assert.equal(r.source, 'fake');
  assert.match(r.reply, /fake:question:/);
  assert.match(r.reply, /\[SECRET\]/);
  assert.doesNotMatch(r.reply, /sk-abcdefghijklmnopqrstuvwxyz0123456789/);
  assert.ok(chunks.join('').includes('[SECRET]'));
});

test('handleChatSend + history with injected fake executor (no spawn)', async () => {
  const f = tmpProject();
  try {
    const sent = await handleChatSend(
      { project: 'demo', thread: 'architect', text: 'ping', intent: 'question' },
      f.projects,
      { executor: fakeChatExecutor },
    );
    assert.equal(sent.status, 200);
    assert.equal(sent.body.ok, true);
    assert.equal(sent.body.user.intent, 'question');
    assert.match(sent.body.assistant.text, /fake:question:ping/);
    assert.equal(sent.body.source, 'fake');
    const hist = handleChatHistoryGet({ project: 'demo', thread: 'architect' }, f.projects);
    assert.equal(hist.status, 200);
    assert.equal(hist.body.messages.length, 2);
    assert.ok(hist.body.context.pct >= 0);
  } finally {
    f.cleanup();
  }
});

test('note and assignment are stored without calling the executor', async () => {
  const f = tmpProject();
  let calls = 0;
  const executor = () => {
    calls += 1;
    return { ok: true, source: 'nope', reply: 'should-not-run' };
  };
  try {
    const note = await handleChatSend(
      { project: 'demo', thread: 'lane-1', text: 'for next turn', intent: 'note' },
      f.projects,
      { executor },
    );
    assert.equal(note.body.deferred, true);
    assert.equal(note.body.messages.length, 1);
    const asg = await handleChatSend(
      { project: 'demo', thread: 'task-w155', text: 'put on plan', intent: 'assignment' },
      f.projects,
      { executor },
    );
    assert.equal(asg.body.planHook, 'not-wired');
    assert.equal(calls, 0);
  } finally {
    f.cleanup();
  }
});

test('GET /api/chat requires token; POST send streams SSE with fake executor', async () => {
  const f = tmpProject();
  try {
    const forbidden = mockRes();
    const handled403 = await handleChatApi(
      mockReq({ method: 'GET', url: '/api/chat?project=demo', headers: {} }),
      forbidden,
      { token: TOKEN, projects: f.projects, sseKeepAliveMs: 0 },
    );
    assert.equal(handled403, true);
    assert.equal(forbidden.status, 403);

    fs.copyFileSync(SECRET_FIXTURE, path.join(f.dispatch, 'chats', 'architect.json'));
    const hist = mockRes();
    await handleChatApi(
      mockReq({
        method: 'GET',
        url: '/api/chat?project=demo&thread=architect',
        headers: AUTH,
      }),
      hist,
      { token: TOKEN, port: 7090, projects: f.projects },
    );
    assert.equal(hist.status, 200);
    assert.match(hist.body, /\[SECRET\]/);
    assert.doesNotMatch(hist.body, /sk-abcdefghijklmnopqrstuvwxyz0123456789/);

    const sse = mockRes();
    await handleChatApi(
      mockReq({
        method: 'GET',
        url: '/api/chat/events?project=demo&thread=architect',
        headers: AUTH,
      }),
      sse,
      { token: TOKEN, port: 7090, projects: f.projects, sseKeepAliveMs: 0 },
    );
    assert.equal(sse.headers['content-type'], 'text/event-stream; charset=utf-8');
    assert.match(sse.body, /event: snapshot/);

    const post = mockRes();
    await handleChatApi(
      mockReq({
        method: 'POST',
        url: '/api/chat',
        headers: { ...AUTH, accept: 'text/event-stream' },
        body: { project: 'demo', thread: 'architect', text: 'stream me', stream: true },
      }),
      post,
      { token: TOKEN, port: 7090, projects: f.projects, executor: fakeChatExecutor },
    );
    assert.match(post.body, /event: user/);
    assert.match(post.body, /event: delta/);
    assert.match(post.body, /event: done/);
  } finally {
    f.cleanup();
  }
});

test('unknown route is not claimed; formatChatSse is one event block', async () => {
  const res = mockRes();
  const handled = await handleChatApi(mockReq({ method: 'GET', url: '/api/status' }), res, { token: TOKEN });
  assert.equal(handled, false);
  assert.deepEqual(CHAT_API_PATHS, ['/api/chat', '/api/chat/events']);
  assert.equal(formatChatSse('done', { ok: true }), 'event: done\ndata: {"ok":true}\n\n');
});

test('monitor.mjs wires handleChatApi on /api/chat (source contract)', () => {
  const src = fs.readFileSync(new URL('../monitor.mjs', import.meta.url), 'utf8');
  assert.match(src, /handleChatApi/);
  assert.match(src, /from '\.\/lib\/monitor-chat-api\.mjs'/);
  assert.match(src, /\/api\/chat/);
});
