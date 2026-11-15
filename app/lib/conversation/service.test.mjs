import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createConversationService } from './service.mjs';
import { readEvents } from './store.mjs';

const conversationId = 'b2222222-2222-4222-8222-222222222222';

test('idempotent clientId creates one message and one job', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-svc-'));
  const dispatchDir = path.join(root, '.dispatch');
  const svc = createConversationService({
    dispatchDir,
    execute: async () => {},
  });
  const body = {
    project: 'demo',
    thread: 'main',
    conversationId,
    text: 'hello',
    clientId: 'client-1',
  };
  const first = await svc.send(body);
  const second = await svc.send(body);
  assert.equal(second.duplicate, true);
  assert.equal(second.jobId, first.jobId);
  const events = await readEvents({ dispatchDir, conversationId });
  assert.equal(events.filter((e) => e.type === 'user.message').length, 1);
});

test('subscriber receives final message after disconnect', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-sub-'));
  const dispatchDir = path.join(root, '.dispatch');
  const seen = [];
  const svc = createConversationService({
    dispatchDir,
    execute: async (job, onLive) => {
      onLive({ type: 'assistant.delta', text: 'partial' });
      await new Promise((r) => setTimeout(r, 5));
    },
  });
  const unsub = svc.subscribe(conversationId, 0, (evt) => seen.push(evt));
  await svc.send({
    project: 'demo',
    thread: 'main',
    conversationId,
    text: 'q',
    clientId: 'c2',
  });
  await new Promise((r) => setTimeout(r, 80));
  unsub();
  const second = [];
  svc.subscribe(conversationId, 0, (evt) => second.push(evt));
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(seen.some((e) => e.type === 'assistant.delta'));
  assert.ok(second.some((e) => e.type === 'job.finished'));
});