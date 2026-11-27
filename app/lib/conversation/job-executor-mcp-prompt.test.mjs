import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { appendEvent } from './store.mjs';
import { createConversationJobExecutor } from './job-executor.mjs';

const conversationId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

test('job executor injects MCP untrusted block into provider prompt', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'job-mcp-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(dispatch, { recursive: true });
  try {
    await appendEvent({
      dispatchDir: dispatch,
      conversationId,
      type: 'mcp.message',
      payload: { text: 'outside summary', origin: 'mcp', untrusted: true, clientName: 'mcp-agent' },
    });
    let seen = '';
    const executor = createConversationJobExecutor({
      dispatchDir: dispatch,
      executor: async (input) => {
        seen = input.text;
        return { ok: true, reply: 'ok', source: 'fake' };
      },
    });
    await executor({
      conversationId,
      text: 'Lead question',
      project: 'demo',
      thread: 'architect',
    });
    assert.match(seen, /Lead question/);
    assert.match(seen, /outside summary/);
    assert.match(seen, /untrusted reference data/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});