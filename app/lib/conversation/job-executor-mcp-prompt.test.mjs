import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { appendEvent } from './store.mjs';
import { createConversationJobExecutor } from './job-executor.mjs';

const conversationId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

test('job executor keeps MCP posts out of provider history Owner lines', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'job-mcp-role-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(dispatch, { recursive: true });
  try {
    await appendEvent({
      dispatchDir: dispatch,
      conversationId,
      type: 'message',
      payload: { role: 'user', text: 'real owner line' },
    });
    await appendEvent({
      dispatchDir: dispatch,
      conversationId,
      type: 'mcp.message',
      payload: { text: 'agent leak', origin: 'mcp', untrusted: true, clientName: 'mcp-agent', role: 'mcp' },
    });
    let seenHistory = null;
    const executor = createConversationJobExecutor({
      dispatchDir: dispatch,
      executor: async (input) => {
        seenHistory = input.history;
        return { ok: true, reply: 'ok', source: 'fake' };
      },
    });
    await executor({ conversationId, text: 'Lead question', project: 'demo', thread: 'architect' });
    assert.equal(seenHistory.some((e) => e.text === 'agent leak'), false);
    assert.equal(seenHistory.some((e) => e.text === 'real owner line'), true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('job executor reads the tail of long conversations for MCP block', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'job-mcp-tail-'));
  const dispatch = path.join(root, '.dispatch');
  fs.mkdirSync(dispatch, { recursive: true });
  try {
    for (let i = 0; i < 20; i++) {
      await appendEvent({
        dispatchDir: dispatch,
        conversationId,
        type: 'message',
        payload: { role: 'user', text: `filler-${i}` },
      });
    }
    await appendEvent({
      dispatchDir: dispatch,
      conversationId,
      type: 'mcp.message',
      payload: { text: 'tail agent post', origin: 'mcp', untrusted: true, clientName: 'mcp-agent', role: 'mcp' },
    });
    let seen = '';
    const executor = createConversationJobExecutor({
      dispatchDir: dispatch,
      executor: async (input) => {
        seen = input.text;
        return { ok: true, reply: 'ok', source: 'fake' };
      },
    });
    await executor({ conversationId, text: 'Lead question', project: 'demo', thread: 'architect' });
    assert.match(seen, /tail agent post/);
    assert.match(seen, /untrusted reference data/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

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