import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { handlePlanningChatState } from './planning-chat-state.mjs';
import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const token = 'fixture-token';
const AUTH = loopbackHeadersWithToken(token);

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-planning-state-'));
  return { root, projects: { demo: { statusFile: path.join(root, '.dispatch', 'status.json') } },
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

async function request(projects, method, url, payload, headers = {}) {
  const req = new EventEmitter();
  req.method = method; req.url = url;
  req.headers = { ...AUTH, ...headers };
  req.destroy = () => {};
  const res = { code: 0, raw: '', headersSent: false,
    writeHead(code) { this.code = code; this.headersSent = true; },
    end(value = '') { this.raw += value; } };
  const result = handlePlanningChatState(req, res, { token, port: 7090, projects });
  if (payload !== undefined) queueMicrotask(() => { req.emit('data', Buffer.from(JSON.stringify(payload))); req.emit('end'); });
  await result;
  let body;
  try { body = JSON.parse(res.raw); } catch { body = res.raw; }
  return { code: res.code, body };
}

test('project chat backup survives reload and archives the old active session', async () => {
  const f = fixture();
  try {
    const firstChatId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const secondChatId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const first = { project: 'demo', thread: 'agent-abc123', stamp: 100,
      activeMeta: { name: 'First', createdAt: 100, chatId: firstChatId },
      messages: [{ id: 'm1', role: 'user', text: 'one', at: 100 }], history: [], threadsMeta: [] };
    assert.equal((await request(f.projects, 'POST', '/api/planning-chat-state', first)).code, 200);
    const file = path.join(f.root, '.dispatch', 'chats', 'planning-agent-abc123.json');
    assert.equal(fs.existsSync(file), true);
    const restored = await request(f.projects, 'GET', '/api/planning-chat-state?project=demo&thread=agent-abc123');
    assert.deepEqual(restored.body.state.messages.map(m => m.text), ['one']);
    assert.equal(restored.body.state.activeMeta.chatId, firstChatId);
    const partial = { ...first, stamp: 150, messages: [{ id: 'm3', role: 'assistant', text: 'three', at: 150 }] };
    assert.equal((await request(f.projects, 'POST', '/api/planning-chat-state', partial)).code, 200);
    const merged = await request(f.projects, 'GET', '/api/planning-chat-state?project=demo&thread=agent-abc123');
    assert.deepEqual(merged.body.state.messages.map(m => m.text), ['one', 'three']);

    const second = { ...first, stamp: 200, activeMeta: { name: 'Second', createdAt: 200, chatId: secondChatId },
      messages: [{ id: 'm2', role: 'assistant', text: 'two', at: 200 }] };
    assert.equal((await request(f.projects, 'POST', '/api/planning-chat-state', second)).code, 200);
    const next = await request(f.projects, 'GET', '/api/planning-chat-state?project=demo&thread=agent-abc123');
    assert.deepEqual(next.body.state.messages.map(m => m.text), ['two']);
    assert.deepEqual(next.body.state.history[0].messages.map(m => m.text), ['one', 'three']);
    assert.equal(next.body.state.history[0].chatId, firstChatId);
    assert.equal(next.body.state.activeMeta.chatId, secondChatId);
    assert.equal((await request(f.projects, 'POST', '/api/planning-chat-state', first)).code, 409);
  } finally { f.cleanup(); }
});

test('backup rejects unknown project, unsafe thread, and absent token', async () => {
  const f = fixture();
  try {
    assert.equal((await request(f.projects, 'GET', '/api/planning-chat-state?project=missing&thread=architect')).code, 404);
    assert.equal((await request(f.projects, 'GET', '/api/planning-chat-state?project=demo&thread=..%2F..')).code, 400);
    assert.equal((await request(f.projects, 'GET', '/api/planning-chat-state?project=demo&thread=architect', undefined, { 'x-loops-token': 'bad' })).code, 403);
  } finally { f.cleanup(); }
});



test('compaction archives the full agent transcript before persisting a bounded context', async () => {
  const f = fixture();
  try {
    const messages = Array.from({ length: 9 }, (_, i) => ({
      id: 'm' + i, role: i % 2 ? 'assistant' : 'user',
      text: ('Message ' + i + ' ').repeat(80), at: 100 + i,
    }));
    const first = { project: 'demo', thread: 'agent-abc123', stamp: 120,
      activeMeta: { name: 'Agent', createdAt: 100 }, messages };
    const compact = await request(f.projects, 'POST', '/api/planning-chat-state', { ...first, action: 'compact' });
    assert.equal(compact.code, 200);
    const archive = path.join(f.root, '.dispatch', 'chats', 'archive', first.thread);
    const names = fs.readdirSync(archive);
    assert.equal(names.length, 1);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(archive, names[0]), 'utf8')).messages, messages);
    assert.equal(compact.body.activeMeta.compaction.through, 'm2');

    const unchanged = await request(f.projects, 'POST', '/api/planning-chat-state', { ...first, stamp: 121, action: 'compact' });
    assert.equal(unchanged.body.error, 'nothing-to-compact');
    assert.deepEqual(fs.readdirSync(archive), names);

    const save = await request(f.projects, 'POST', '/api/planning-chat-state', { ...first, stamp: 122 });
    assert.equal(save.code, 200);
    const restored = await request(f.projects, 'GET', '/api/planning-chat-state?project=demo&thread=agent-abc123');
    assert.deepEqual(restored.body.state.activeMeta.compaction, compact.body.activeMeta.compaction);
    assert.deepEqual(restored.body.state.messages, messages);
  } finally { f.cleanup(); }
});
