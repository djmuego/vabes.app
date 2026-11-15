import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { describe, it } from 'node:test';
import {
  legacyClaudeSessionId,
  mergeLegacyClaudeBinding,
  readConversationBindings,
  updateConversationBinding,
} from './bindings.mjs';
import { ensureConversationStore } from '../store.mjs';

const CHAT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SESSION_ID = '11111111-1111-4111-8111-111111111111';

describe('conversation bindings', () => {
  it('reads legacy claude session file into binding', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-legacy-claude-'));
    const identity = { project: 'vabes', thread: 'architect', chatId: CHAT_ID };
    const legacy = legacyClaudeSessionId(root, identity);
    assert.equal(legacy, null);
    const sessions = path.join(root, 'claude-chat-sessions');
    await fs.mkdir(sessions, { recursive: true });
    const key = `${identity.project}|${identity.thread}|${identity.chatId}`.toLowerCase();
    const hash = (await import('node:crypto')).createHash('sha256').update(key).digest('hex');
    await fs.writeFile(path.join(sessions, `${hash}.json`), JSON.stringify({
      v: 1,
      project: identity.project,
      thread: identity.thread,
      chatId: identity.chatId,
      sessionId: SESSION_ID,
    }), 'utf8');
    const found = legacyClaudeSessionId(root, identity);
    assert.deepEqual(found, { sessionId: SESSION_ID });
    const merged = mergeLegacyClaudeBinding({
      legacyRoot: root,
      provider: 'claude',
      binding: {},
      identity,
    });
    assert.equal(merged.sessionId, SESSION_ID);
  });
  it('stores binding in meta without overwriting failover lead', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-bind-'));
    const id = '11111111-1111-4111-8111-111111111111';
    const dispatch = path.join(root, '.dispatch');
    await ensureConversationStore({ dispatchDir: dispatch, conversationId: id, metaSeed: { leadProvider: 'claude' } });
    await updateConversationBinding({
      dispatchDir: dispatch,
      conversationId: id,
      provider: 'codex',
      leadProvider: 'claude',
      failover: true,
      binding: { threadId: 't1' },
    });
    const bindings = await readConversationBindings(dispatch, id);
    assert.equal(bindings.codex, undefined);
    await updateConversationBinding({
      dispatchDir: dispatch,
      conversationId: id,
      provider: 'claude',
      leadProvider: 'claude',
      binding: { sessionId: '00000000-0000-4000-8000-000000000001' },
    });
    const after = await readConversationBindings(dispatch, id);
    assert.equal(after.claude.sessionId, '00000000-0000-4000-8000-000000000001');
  });
});