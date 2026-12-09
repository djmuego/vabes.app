import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  appendChatMessage,
  chatStorePath,
  estimateChatContext,
  loadChatSession,
  maskChatSecrets,
  parseChatSession,
  sanitizeThreadId,
  saveChatSession,
  resolveChatDispatchDir,
} from './chat-sessions.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SECRET_FIXTURE = path.join(here, 'fixtures', 'chat', 'history-with-secret.json');
const CLEAN_FIXTURE = path.join(here, 'fixtures', 'chat', 'history-clean.json');

test('sanitizeThreadId allows architect / lane-N / task-id and rejects traversal', () => {
  assert.equal(sanitizeThreadId('architect'), 'architect');
  assert.equal(sanitizeThreadId('project-architect'), 'project-architect');
  assert.equal(sanitizeThreadId('Lane-12'), 'lane-12');
  assert.equal(sanitizeThreadId('task-plan.w155'), 'task-plan.w155');
  assert.equal(sanitizeThreadId('agent-m7k3ab12-x9yw1'), 'agent-m7k3ab12-x9yw1');
  assert.equal(sanitizeThreadId('../etc/passwd'), null);
  assert.equal(sanitizeThreadId('lane-1/../../x'), null);
  assert.equal(sanitizeThreadId('C:\\\\windows'), null);
});

test('chatStorePath stays under dispatch/chats', () => {
  const base = 'D:\\project\\demo\\.dispatch';
  const ok = chatStorePath(base, 'architect');
  assert.equal(ok.ok, true);
  assert.equal(path.basename(ok.file), 'architect.json');
  assert.ok(ok.file.replace(/\\/g, '/').endsWith('.dispatch/chats/architect.json'));
  assert.equal(chatStorePath(base, '..\\secret').ok, false);
});

test('fixture with secrets is masked on parse; raw file still contains the pattern', () => {
  const raw = fs.readFileSync(SECRET_FIXTURE, 'utf8');
  assert.match(raw, /sk-abcdefghijklmnopqrstuvwxyz0123456789/);
  assert.match(raw, /1234567890:AAH/);
  const session = parseChatSession(raw, { project: 'demo', thread: 'architect' });
  const blob = JSON.stringify(session.messages);
  assert.match(blob, /\[SECRET\]/);
  assert.doesNotMatch(blob, /sk-abcdefghijklmnopqrstuvwxyz0123456789/);
  assert.doesNotMatch(blob, /1234567890:AAH/);
  assert.doesNotMatch(blob, /ghp_abcdefghijklmnopqrstuvwxyz0123456789/);
});

test('clean fixture note round-trips', () => {
  const session = parseChatSession(fs.readFileSync(CLEAN_FIXTURE, 'utf8'), { thread: 'lane-1' });
  assert.equal(session.thread, 'lane-1');
  assert.equal(session.messages.length, 1);
  assert.equal(session.messages[0].intent, 'note');
  assert.match(session.messages[0].text, /plan module list/);
});

test('maskChatSecrets matches owl/monitor token patterns', () => {
  assert.equal(maskChatSecrets('no secrets here'), 'no secrets here');
  assert.match(maskChatSecrets('key sk-abcdefghijklmnopqrstuvwxyz0123456789'), /\[SECRET\]/);
});

test('load/save/append under a temp dispatch dir (no provider, no window)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-chat-'));
  const dispatch = path.join(dir, '.dispatch');
  fs.mkdirSync(dispatch);
  const empty = loadChatSession(dispatch, 'architect');
  assert.equal(empty.ok, true);
  assert.equal(empty.session.messages.length, 0);
  const added = appendChatMessage(
    dispatch,
    'architect',
    { role: 'user', text: 'hello sk-abcdefghijklmnopqrstuvwxyz0123456789', intent: 'question' },
    { project: 'demo' },
  );
  assert.equal(added.ok, true);
  assert.match(added.message.text, /\[SECRET\]/);
  const disk = fs.readFileSync(added.file, 'utf8');
  assert.doesNotMatch(disk, /sk-abcdefghijklmnopqrstuvwxyz0123456789/);
  const reloaded = loadChatSession(dispatch, 'architect');
  assert.equal(reloaded.session.messages.length, 1);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('project file retains messages beyond the visible context window', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-chat-long-'));
  try {
    const messages = Array.from({ length: 230 }, (_, i) => ({ id: `m-${i}`, role: 'user', text: `Message ${i}` }));
    assert.equal(saveChatSession(dir, { project: 'demo', thread: 'architect', messages }).ok, true);
    const loaded = loadChatSession(dir, 'architect');
    assert.equal(loaded.session.messages.length, 230);
    assert.equal(loaded.session.messages[0].text, 'Message 0');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('saveChatSession rejects a bad thread without writing outside chats/', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-chat-'));
  const r = saveChatSession(dir, { thread: '../x', messages: [{ role: 'user', text: 'nope' }] });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'bad-thread');
  assert.equal(fs.existsSync(path.join(dir, 'x.json')), false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('estimateChatContext reports fill percent', () => {
  const ctx = estimateChatContext([{ text: 'abcd' }, { text: 'efgh' }], 2);
  assert.equal(ctx.used, 2);
  assert.equal(ctx.limit, 2);
  assert.equal(ctx.pct, 100);
});

test('resolveChatDispatchDir uses statusFile directory', () => {
  const projects = { Demo: { name: 'Demo', statusFile: 'D:\\x\\.dispatch\\status.json' } };
  const r = resolveChatDispatchDir('demo', projects);
  assert.equal(r.ok, true);
  assert.equal(r.key, 'Demo');
  assert.equal(r.dispatchDir, 'D:\\x\\.dispatch');
  assert.equal(resolveChatDispatchDir('', projects).error, 'missing-project');
  assert.equal(resolveChatDispatchDir('nope', projects).error, 'unknown-project');
});
