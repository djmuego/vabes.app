import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClaudeChatSessionBridge } from './claude-chat-session.mjs';

const CHAT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CHAT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SESSION_A = '11111111-1111-4111-8111-111111111111';
const SESSION_B = '22222222-2222-4222-8222-222222222222';

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-claude-chat-'));
  return { dir, close: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('Claude chat resumes its own durable session without replaying prior history', async () => {
  const f = fixture();
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT_A };
  try {
    const first = createClaudeChatSessionBridge(f.dir);
    const a = await first.run(identity, { history: [{ role: 'user', text: 'old' }] }, async input => {
      assert.equal(input.claudeBound, true);
      assert.equal(input.claudeSessionId, null);
      assert.equal(input.history.length, 1);
      return { ok: true, source: 'claude', reply: 'first', sessionId: SESSION_A };
    });
    assert.equal(a.ok, true);
    const restarted = createClaudeChatSessionBridge(f.dir);
    const b = await restarted.run(identity, { history: [{ role: 'user', text: 'old' }] }, async input => {
      assert.equal(input.claudeSessionId, SESSION_A);
      assert.deepEqual(input.history, []);
      return { ok: true, source: 'claude', reply: 'second', sessionId: SESSION_A };
    });
    assert.equal(b.ok, true);
    const c = await restarted.run({ ...identity, chatId: CHAT_B }, { history: [] }, async input => {
      assert.equal(input.claudeSessionId, null);
      return { ok: true, source: 'claude', reply: 'other', sessionId: SESSION_B };
    });
    assert.equal(c.ok, true);
  } finally { f.close(); }
});

test('Claude bridge lookup and external-open guard', async () => {
  const f = fixture();
  let externallyOpen = false;
  const bridge = createClaudeChatSessionBridge(f.dir, fs, {
    externalOpen: { isOpen: () => externallyOpen },
  });
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT_A };
  try {
    assert.equal((await bridge.lookup(identity)).status, 'none');
    await bridge.run(identity, {}, async () => ({ ok: true, sessionId: SESSION_A, reply: 'x' }));
    const bound = await bridge.lookup(identity);
    assert.equal(bound.status, 'ok');
    assert.equal(bound.sessionId, SESSION_A);
    externallyOpen = true;
    const blocked = await bridge.run(identity, {}, async () => { throw new Error('called'); });
    assert.match(blocked.message, /Claude Code — пишите там/);
    assert.equal(bridge.isBusy(identity), false);
  } finally { f.close(); }
});

test('Claude bridge lookup reads legacy file and conversation meta when serviceV2 is on', async () => {
  const f = fixture();
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT_A };
  const dispatchDir = path.join(f.dir, 'dispatch', 'vabes');
  fs.mkdirSync(dispatchDir, { recursive: true });
  try {
    const bridge = createClaudeChatSessionBridge(f.dir);
    const none = await bridge.lookup(identity, { serviceV2: true, dispatchDir, conversationId: CHAT_A });
    assert.equal(none.status, 'none');
    await bridge.run(identity, {}, async () => ({ ok: true, sessionId: SESSION_A, reply: 'x' }));
    const legacy = await bridge.lookup(identity, { serviceV2: false });
    assert.equal(legacy.status, 'ok');
    const corruptPath = path.join(f.dir, 'claude-chat-sessions');
    fs.mkdirSync(corruptPath, { recursive: true });
    const key = crypto.createHash('sha256').update(`vabes|architect|${CHAT_B}`).digest('hex');
    fs.writeFileSync(path.join(corruptPath, `${key}.json`), '{not json');
    const corrupt = await bridge.lookup(
      { project: 'vabes', thread: 'architect', chatId: CHAT_B },
      { serviceV2: false },
    );
    assert.equal(corrupt.status, 'corrupt');
  } finally { f.close(); }
});

test('Claude chat binding rejects malformed identities and does not replace a session on failure', async () => {
  const f = fixture();
  const bridge = createClaudeChatSessionBridge(f.dir);
  const identity = { project: 'vabes', thread: 'architect', chatId: CHAT_A };
  try {
    const bad = await bridge.run({ ...identity, chatId: '../bad' }, {}, async () => { throw new Error('called'); });
    assert.equal(bad.ok, false);
    await bridge.run(identity, {}, async () => ({ ok: true, sessionId: SESSION_A, reply: 'ready' }));
    const failed = await bridge.run(identity, {}, async input => {
      assert.equal(input.claudeSessionId, SESSION_A);
      return { ok: false, message: 'timeout' };
    });
    assert.equal(failed.ok, false);
    const resumed = await bridge.run(identity, {}, async input => {
      assert.equal(input.claudeSessionId, SESSION_A);
      return { ok: true, sessionId: SESSION_A, reply: 'recovered' };
    });
    assert.equal(resumed.ok, true);
  } finally { f.close(); }
});
