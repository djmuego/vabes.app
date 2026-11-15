import assert from 'node:assert/strict';
import test from 'node:test';
import client from '../chats-conv-client.js';

const { createChatsConvClient, createConversationStore, parseSseMessages } = client;

test('parseSseMessages splits data frames and keeps carry', () => {
  const first = parseSseMessages('data: {"seq":1,"type":"user.message"}\n\n: heartbeat\n\n', '');
  assert.equal(first.events.length, 1);
  assert.equal(first.events[0].seq, 1);
  const second = parseSseMessages('data: {"seq":2', first.carry);
  assert.equal(second.events.length, 0);
  const third = parseSseMessages(',"type":"job.started"}\n\n', second.carry);
  assert.equal(third.events[0].type, 'job.started');
});

test('store ignores duplicate and out-of-order seq', () => {
  const store = createConversationStore();
  const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  assert.equal(store.applyEvent(id, { seq: 1, type: 'user.message' }), true);
  assert.equal(store.applyEvent(id, { seq: 1, type: 'user.message' }), false);
  assert.equal(store.applyEvent(id, { seq: 3, type: 'user.message' }), false);
  assert.equal(store.applyEvent(id, { seq: 2, type: 'job.started' }), true);
  assert.equal(store.snapshot(id).lastSeq, 2);
  assert.equal(store.snapshot(id).busy, true);
});

test('subscribe reconnects from lastSeq with backoff (fake fetch)', async () => {
  const calls = [];
  let stream = 0;
  const fakeFetch = async (url, init) => {
    calls.push(String(url));
    if (String(url).includes('/events')) {
      stream += 1;
      if (stream === 1) {
        const body = new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('data: {"seq":1,"type":"user.message","text":"hi"}\n\n'));
            controller.close();
          },
        });
        return { ok: true, body };
      }
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('data: {"seq":2,"type":"job.finished","jobId":"j1"}\n\n'));
          controller.close();
        },
      });
      return { ok: true, body };
    }
    return { ok: true, json: async () => ({ ok: true, events: [] }) };
  };

  const client = createChatsConvClient({ fetch: fakeFetch, getToken: () => 'tok', backoffMs: [1, 1] });
  const seen = [];
  const off = client.subscribe({
    project: 'vabes',
    conversationId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    after: 0,
    onEvent: (e) => seen.push(e),
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(calls.filter((u) => u.includes('after=1')).length >= 1);
  assert.equal(seen.some((e) => e.seq === 1), true);
  assert.equal(seen.some((e) => e.seq === 2), true);
  off();
});