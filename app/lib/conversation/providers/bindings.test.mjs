import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { describe, it } from 'node:test';
import { updateConversationBinding, readConversationBindings } from './bindings.mjs';
import { ensureConversationStore } from '../store.mjs';

describe('conversation bindings', () => {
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