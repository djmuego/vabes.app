import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { createPlanningPassportRuntime } from './monitor-planning-passport-api.mjs';
import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const CHAT = '4a56f846-8435-4f3a-813a-6e46daecbe2a';
const OTHER = '91ff4abb-6790-4c68-adf3-26158282d20a';

function fixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-passport-api-'));
  t.after(() => {
    const relative = path.relative(os.tmpdir(), base);
    assert.ok(relative.startsWith('vabes-passport-api-') && !relative.includes(path.sep));
    fs.rmSync(base, { recursive: true, force: true });
  });
  const project = path.join(base, 'project');
  const chats = path.join(project, '.dispatch', 'chats');
  fs.mkdirSync(chats, { recursive: true });
  const mirror = path.join(chats, 'planning-architect.json');
  const message = { id: 'p-101-a', role: 'user', text: '/memory goal: Finish module A with a checked result', at: 101 };
  const save = (activeMeta = { chatId: CHAT }, messages = [message], history = []) =>
    fs.writeFileSync(mirror, JSON.stringify({ v: 1, project: 'vabes', thread: 'architect', activeMeta, messages, history }));
  save();
  const make = accountId => createPlanningPassportRuntime({ rootDir: path.join(base, 'private-passports'), accountId, projects: { vabes: { folder: project } }, token: 'test-token' });
  return { save, message, runtime: make('owner'), make };
}

async function call(runtime, method, url, body, headers = loopbackHeadersWithToken('test-token')) {
  const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
  Object.assign(req, { method, url, headers });
  const response = { status: 0, body: '' };
  const res = { writeHead(status) { response.status = status; }, end(value) { response.body = value; } };
  const handled = await runtime.handle(req, res);
  return { handled, ...response, json: response.body?.startsWith('{') ? JSON.parse(response.body) : null };
}

test('owner command becomes a scoped durable checkpoint and exact retry is idempotent', async t => {
  const f = fixture(t);
  const query = `/api/planning-passport?project=vabes&thread=architect&chatId=${CHAT}`;
  const initial = await call(f.runtime, 'GET', query);
  assert.equal(initial.json.revision, 0);
  const command = { project: 'vabes', thread: 'architect', chatId: CHAT, messageId: f.message.id, expectedRevision: 0 };
  const first = await call(f.runtime, 'POST', '/api/planning-passport', command);
  assert.equal(first.status, 200);
  assert.equal(first.json.revision, 1);
  assert.match(first.json.checkpoint.text, /Goal: Finish module A/);
  const replay = await call(f.runtime, 'POST', '/api/planning-passport', command);
  assert.equal(replay.json.duplicate, true);
  assert.equal(replay.json.eventRevision, 1);
  assert.match((await f.runtime.handoff({ projectKey: 'vabes', thread: 'architect', chatId: CHAT })).text, /Goal: Finish module A/);
  assert.equal((await f.make('neighbor').handoff({ projectKey: 'vabes', thread: 'architect', chatId: CHAT })), null);
});

test('unknown chat, missing token, and model-authored command cannot write an owner checkpoint', async t => {
  const f = fixture(t);
  const body = { project: 'vabes', thread: 'architect', chatId: CHAT, messageId: f.message.id, expectedRevision: 0 };
  assert.equal((await call(f.runtime, 'POST', '/api/planning-passport', body, {})).status, 403);
  assert.notEqual((await call(f.runtime, 'GET', `/api/planning-passport?project=vabes&thread=architect&chatId=${OTHER}`)).status, 200);
  f.save({ chatId: CHAT }, [{ ...f.message, role: 'assistant' }]);
  const forged = await call(f.runtime, 'POST', '/api/planning-passport', body);
  assert.equal(forged.status, 400);
  assert.equal(forged.json.error, 'explicit-owner-command-required');
});

test('restored archive retains the same named-chat checkpoint', async t => {
  const f = fixture(t);
  const body = { project: 'vabes', thread: 'architect', chatId: CHAT, messageId: f.message.id, expectedRevision: 0 };
  assert.equal((await call(f.runtime, 'POST', '/api/planning-passport', body)).status, 200);
  f.save({ chatId: OTHER }, [], [{ id: 'saved', chatId: CHAT, messages: [f.message] }]);
  const checkpoint = await f.runtime.handoff({ projectKey: 'vabes', thread: 'architect', chatId: CHAT });
  assert.match(checkpoint.text, /Finish module A/);
});
