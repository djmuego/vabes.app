import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { openArchitectAcpPilot } from './session.mjs';

const binding = { projectKey: 'fixture', chatId: 'architect-chat', cwd: resolve('fixture') };

async function fixture(t, onRequest) {
  const input = new PassThrough();
  const output = new PassThrough();
  const seen = [];
  const peer = createInterface({ input: output });
  const send = (msg) => input.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
  const reply = (id, result) => send({ id, result });
  const update = (update, sessionId = 'fixture-session') => send({ method: 'session/update', params: { sessionId, update } });
  peer.on('line', (line) => {
    const request = JSON.parse(line);
    seen.push(request);
    queueMicrotask(() => {
      if (request.method === 'initialize') reply(request.id, { protocolVersion: 1 });
      else if (request.method === 'session/new') reply(request.id, { sessionId: 'fixture-session' });
      else onRequest(request, { reply, send, update });
    });
  });
  const client = await openArchitectAcpPilot({
    input, output, binding, deadlines: { setupMs: 1_000, turnMs: 1_000, cancelMs: 50 },
  });
  t.after(() => { client.close(); peer.close(); input.destroy(); output.destroy(); });
  return { client, seen };
}

const text = (value) => ({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: value } });

test('streams text and tools, drops cancelled chunks, and continues in the bound session', async (t) => {
  let promptId;
  let prompts = 0;
  const { client, seen } = await fixture(t, (request, { reply, update }) => {
    if (request.method === 'session/prompt') {
      promptId = request.id;
      prompts++;
      if (prompts === 1) {
        update(text('wrong project'), 'other-session');
        update(text('first part'));
        update({ sessionUpdate: 'tool_call', toolCallId: 'read-fixture', status: 'pending' });
      } else {
        update(text('next answer'));
        reply(promptId, { stopReason: 'end_turn' });
      }
    }
    if (request.method === 'session/cancel') {
      update(text('cancelled tail'));
      reply(promptId, { stopReason: 'cancelled' });
      update(text('late cancelled tail'));
    }
  });
  assert.deepEqual(seen[1].params, { cwd: binding.cwd, mcpServers: [] });
  const updates = [];
  const ready = Promise.withResolvers();
  const prompt = client.prompt(binding, 'First turn', (update) => {
    updates.push(update);
    if (update.sessionUpdate === 'tool_call') ready.resolve();
  });
  await Promise.race([ready.promise, prompt]);
  const cancel = client.cancel(binding);
  await assert.rejects(client.prompt(binding, 'Too soon'), /current ACP turn/);
  assert.equal(await cancel, true);
  assert.deepEqual(await prompt, { stopReason: 'cancelled' });
  assert.deepEqual(updates.map((update) => update.content?.text ?? update.toolCallId), ['first part', 'read-fixture']);

  const next = [];
  assert.deepEqual(await client.prompt(binding, 'Continue', (update) => next.push(update.content.text)), { stopReason: 'end_turn' });
  assert.deepEqual(next, ['next answer']);
  assert.deepEqual(seen.filter((msg) => msg.method?.startsWith('session/') && msg.method !== 'session/new').map((msg) => msg.params.sessionId), Array(3).fill('fixture-session'));
});

test('refuses another project and exposes no client-side file or approval capabilities', async (t) => {
  let promptId;
  const { client, seen } = await fixture(t, (request, { reply, send }) => {
    if (request.method === 'session/prompt') {
      promptId = request.id;
      send({ id: 'permission', method: 'session/request_permission', params: {} });
      send({ id: 'file', method: 'fs/read_text_file', params: {} });
    }
    if (request.id === 'file') reply(promptId, { stopReason: 'end_turn' });
  });
  await assert.rejects(client.prompt({ ...binding, projectKey: 'other' }, 'Wrong project'), /another chat or project/);
  await assert.rejects(client.cancel({ ...binding, chatId: 'other' }), /another chat or project/);
  assert.equal(seen.length, 2);
  await client.prompt(binding, 'Allowed chat');
  assert.deepEqual(seen.find((msg) => msg.id === 'permission').result, { outcome: { outcome: 'cancelled' } });
  assert.equal(seen.find((msg) => msg.id === 'file').error.code, -32601);
});

test('invalidates the connection if the peer ignores cancellation', async (t) => {
  const started = Promise.withResolvers();
  const { client } = await fixture(t, (request) => {
    if (request.method === 'session/prompt') started.resolve();
  });
  const prompt = client.prompt(binding, 'Will not finish');
  await Promise.race([started.promise, prompt]);
  await Promise.all([
    assert.rejects(client.cancel(binding), /cancellation was not acknowledged/),
    assert.rejects(prompt, /cancellation was not acknowledged/),
  ]);
  await assert.rejects(client.prompt(binding, 'Unsafe reuse'), /cancellation was not acknowledged/);
});
