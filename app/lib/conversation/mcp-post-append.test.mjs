import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { appendMcpChatPost } from './mcp-post-append.mjs';
import { readEvents } from './store.mjs';

const conversationId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-post-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(dispatch, { recursive: true });
  return { dispatch, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('mcp-post append is idempotent and rate-limited', async () => {
  const f = fixture();
  try {
    let t = 1_700_000_000_000;
    const body = {
      dispatchDir: f.dispatch,
      conversationId,
      project: 'demo',
      text: 'hello from mcp',
      requestId: 'mcp-post-fixture-0001',
      clientName: 'claude-code',
      now: () => t,
    };
    const first = await appendMcpChatPost(body);
    assert.equal(first.ok, true);
    assert.equal(first.duplicate, false);
    const dup = await appendMcpChatPost(body);
    assert.equal(dup.duplicate, true);
    const events = await readEvents({ dispatchDir: f.dispatch, conversationId, limit: 20 });
    assert.equal(events.filter((e) => e.type === 'mcp.message').length, 1);
    for (let i = 0; i < 29; i++) {
      t += 1000;
      const res = await appendMcpChatPost({
        ...body,
        requestId: `mcp-post-rate-${String(i).padStart(4, '0')}`,
        text: `m${i}`,
      });
      assert.notEqual(res.error, 'rate-limit');
    }
    t += 1000;
    const blocked = await appendMcpChatPost({
      ...body,
      requestId: 'mcp-post-rate-9999',
      text: 'blocked',
    });
    assert.equal(blocked.error, 'rate-limit');
  } finally {
    f.cleanup();
  }
});