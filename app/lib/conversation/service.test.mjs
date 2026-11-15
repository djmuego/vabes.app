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

test('two conversations run in parallel; same conversation serializes', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-par-'));
  const dispatchDir = path.join(root, '.dispatch');
  let active = 0;
  let maxActive = 0;
  const svc = createConversationService({
    dispatchDir,
    execute: async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 80));
      active -= 1;
    },
  });
  const idA = 'e1111111-1111-4111-8111-111111111111';
  const idB = 'e2222222-2222-4222-8222-222222222222';
  await Promise.all([
    svc.send({ project: 'demo', thread: 'a', conversationId: idA, text: '1', clientId: 'p1' }),
    svc.send({ project: 'demo', thread: 'b', conversationId: idB, text: '2', clientId: 'p2' }),
  ]);
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(maxActive >= 2, `maxActive=${maxActive}`);
  await svc.send({ project: 'demo', thread: 'a', conversationId: idA, text: '3', clientId: 'p3' });
  await svc.send({ project: 'demo', thread: 'a', conversationId: idA, text: '4', clientId: 'p4' });
  await new Promise((r) => setTimeout(r, 120));
  const events = await readEvents({ dispatchDir, conversationId: idA });
  const users = events.filter((e) => e.type === 'user.message');
  assert.equal(users.length, 3);
  assert.ok(users[0].seq < users[1].seq && users[1].seq < users[2].seq);
});

test('executor limit class becomes job.failed with retry metadata', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-limit-'));
  const dispatchDir = path.join(root, '.dispatch');
  const svc = createConversationService({
    dispatchDir,
    execute: async () => {
      const err = new Error('provider limit');
      err.class = 'limit';
      err.retryAt = Date.now() + 60_000;
      err.attempts = 2;
      throw err;
    },
  });
  await svc.send({
    project: 'demo',
    thread: 'architect',
    conversationId,
    text: 'x',
    clientId: 'lim-1',
  });
  await new Promise((r) => setTimeout(r, 50));
  const events = await readEvents({ dispatchDir, conversationId });
  const fail = events.find((e) => e.type === 'job.failed');
  assert.ok(fail);
  assert.equal(fail.class, 'limit');
  assert.equal(fail.attempts, 2);
});

test('markInterruptedJobs emits job.interrupted for running jobs', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-restart-'));
  const dispatchDir = path.join(root, '.dispatch');
  let release;
  const svc = createConversationService({
    dispatchDir,
    execute: () => new Promise((r) => { release = r; }),
  });
  void svc.send({ project: 'demo', thread: 'architect', conversationId, text: 'block', clientId: 'rst-1' });
  for (let i = 0; i < 20; i += 1) {
    await new Promise((r) => setTimeout(r, 10));
    const interrupted = await svc.markInterruptedJobs();
    if (interrupted.length > 0) {
      release?.();
      break;
    }
  }
  const events = await readEvents({ dispatchDir, conversationId });
  assert.ok(events.some((e) => e.type === 'job.interrupted'));
  release?.();
});