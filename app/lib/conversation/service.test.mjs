import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createConversationService } from './service.mjs';
import { readEvents } from './store.mjs';

const conversationId = 'b2222222-2222-4222-8222-222222222222';

/** @param {() => boolean | Promise<boolean>} check */
async function spinUntil(check, deadlineMs = 15_000) {
  const deadline = Date.now() + deadlineMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => { setTimeout(resolve, 10); });
  }
  throw new Error('spinUntil: condition not met');
}

function createTestWait() {
  const entries = [];
  let now = 0;
  return {
    now: () => now,
    wait: (ms) => new Promise((resolve) => {
      entries.push({ at: now + ms, resolve });
    }),
    async advance(ms) {
      now += ms;
      const ready = entries.filter((e) => e.at <= now);
      entries.splice(0, entries.length, ...entries.filter((e) => e.at > now));
      for (const row of ready) row.resolve();
      await Promise.resolve();
    },
  };
}

describe('conversation service', { concurrency: 1 }, () => {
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
  await spinUntil(async () => {
    const events = await readEvents({ dispatchDir, conversationId });
    return events.some((e) => e.type === 'job.finished');
  });
  unsub();
  const second = [];
  svc.subscribe(conversationId, 0, (evt) => second.push(evt));
  await spinUntil(() => second.some((e) => e.type === 'job.finished'));
  assert.ok(seen.some((e) => e.type === 'assistant.delta'));
  assert.ok(second.some((e) => e.type === 'job.finished'));
});

test('markInterruptedJobs emits job.interrupted for running jobs', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-restart-'));
  const dispatchDir = path.join(root, '.dispatch');
  const restartConvId = 'c3333333-3333-4333-8333-333333333333';
  let release;
  const svc = createConversationService({
    dispatchDir,
    execute: () => new Promise((resolve) => { release = resolve; }),
  });
  await svc.send({ project: 'demo', thread: 'architect', conversationId: restartConvId, text: 'block', clientId: 'rst-1' });
  await spinUntil(async () => {
    const events = await readEvents({ dispatchDir, conversationId: restartConvId });
    return events.some((e) => e.type === 'user.message') && events.some((e) => e.type === 'job.started');
  });
  const interrupted = await svc.markInterruptedJobs();
  assert.equal(interrupted.length, 1);
  const events = await readEvents({ dispatchDir, conversationId: restartConvId });
  assert.ok(events.some((e) => e.type === 'job.interrupted'));
  release?.();
});

test('two conversations run in parallel; same conversation serializes', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-par-'));
  const dispatchDir = path.join(root, '.dispatch');
  const sched = createTestWait();
  let concurrent = 0;
  let maxConcurrent = 0;
  /** @type {Map<string, Array<() => void>>} */
  const releaseByConversation = new Map();
  const svc = createConversationService({
    dispatchDir,
    now: sched.now,
    wait: sched.wait,
    execute: async (job) => {
      concurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await new Promise((resolve) => {
        const list = releaseByConversation.get(job.conversationId) || [];
        list.push(resolve);
        releaseByConversation.set(job.conversationId, list);
      });
      concurrent -= 1;
    },
  });
  const idA = 'e1111111-1111-4111-8111-111111111111';
  const idB = 'e2222222-2222-4222-8222-222222222222';
  await Promise.all([
    svc.send({ project: 'demo', thread: 'a', conversationId: idA, text: '1', clientId: 'p1' }),
    svc.send({ project: 'demo', thread: 'b', conversationId: idB, text: '2', clientId: 'p2' }),
  ]);
  await spinUntil(
    () => (releaseByConversation.get(idA)?.length || 0) > 0
      && (releaseByConversation.get(idB)?.length || 0) > 0,
  );
  assert.equal(maxConcurrent, 2, `maxConcurrent=${maxConcurrent}`);
  releaseByConversation.get(idA)?.shift()?.();
  releaseByConversation.get(idB)?.shift()?.();
  await spinUntil(async () => {
    const evA = await readEvents({ dispatchDir, conversationId: idA });
    const evB = await readEvents({ dispatchDir, conversationId: idB });
    return evA.some((e) => e.type === 'job.finished') && evB.some((e) => e.type === 'job.finished');
  });
  await svc.send({ project: 'demo', thread: 'a', conversationId: idA, text: '3', clientId: 'p3' });
  await spinUntil(() => (releaseByConversation.get(idA)?.length || 0) > 0);
  releaseByConversation.get(idA)?.shift()?.();
  await spinUntil(async () => {
    const events = await readEvents({ dispatchDir, conversationId: idA });
    return events.filter((e) => e.type === 'user.message').length === 2
      && events.filter((e) => e.type === 'job.finished').length >= 2;
  });
  const events = await readEvents({ dispatchDir, conversationId: idA });
  const users = events.filter((e) => e.type === 'user.message');
  assert.equal(users.length, 2);
  assert.ok(users[0].seq < users[1].seq);
  for (const list of releaseByConversation.values()) {
    while (list.length) list.shift()?.();
  }
});

test('executor limit class becomes job.failed with retry metadata', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-limit-'));
  const dispatchDir = path.join(root, '.dispatch');
  const fixedNow = () => 1_700_000_000_000;
  const svc = createConversationService({
    dispatchDir,
    now: fixedNow,
    execute: async () => {
      const err = new Error('provider limit');
      err.class = 'limit';
      err.retryAt = fixedNow() + 60_000;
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
  await spinUntil(async () => {
    const events = await readEvents({ dispatchDir, conversationId });
    return events.some((e) => e.type === 'job.failed');
  });
  const events = await readEvents({ dispatchDir, conversationId });
  const fail = events.find((e) => e.type === 'job.failed');
  assert.ok(fail);
  assert.equal(fail.class, 'limit');
  assert.equal(fail.attempts, 2);
});

});