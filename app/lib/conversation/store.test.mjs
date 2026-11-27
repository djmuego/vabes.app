import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { DISK_FULL_USER_MESSAGE } from '../fs-disk-full.mjs';
import { appendEvent, conversationV2Dir, readEvents } from './store.mjs';

const conversationId = 'a1111111-1111-4111-8111-111111111111';

test('append and replay: 1000 events in order after afterSeq', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-store-'));
  const dispatchDir = path.join(root, '.dispatch');
  for (let i = 0; i < 1000; i += 1) {
    await appendEvent({
      dispatchDir,
      conversationId,
      type: 'user.message',
      payload: { text: `m${i}` },
      now: () => 1_700_000_000_000 + i,
    });
  }
  const tail = await readEvents({ dispatchDir, conversationId, afterSeq: 990, limit: 20 });
  assert.equal(tail.length, 10);
  assert.equal(tail[0].seq, 991);
  assert.equal(tail[9].seq, 1000);
});

test('append rejects low free bytes before touching the store', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-low-'));
  const dispatchDir = path.join(root, '.dispatch');
  await assert.rejects(
    () =>
      appendEvent(
        { dispatchDir, conversationId, type: 'user.message', payload: { text: 'x' } },
        { freeBytes: 2_147_483_647 },
      ),
    (err) => err.message === DISK_FULL_USER_MESSAGE,
  );
});

test('append maps ENOSPC to a clear disk-full message', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-enospc-'));
  const dispatchDir = path.join(root, '.dispatch');
  const enospc = Object.assign(new Error('no space'), { code: 'ENOSPC' });
  await assert.rejects(
    () =>
      appendEvent(
        { dispatchDir, conversationId, type: 'user.message', payload: { text: 'x' } },
        { appendFile: async () => { throw enospc; }, writeFile: fs.writeFile },
      ),
    (err) => err.message === DISK_FULL_USER_MESSAGE,
  );
});

test('torn last line is ignored and next append keeps seq', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-torn-'));
  const dispatchDir = path.join(root, '.dispatch');
  await appendEvent({ dispatchDir, conversationId, type: 'user.message', payload: { text: 'one' } });
  const { eventsPath } = conversationV2Dir(dispatchDir, conversationId);
  await fs.appendFile(eventsPath, '{"seq":2,"broken"\n', 'utf8');
  const next = await appendEvent({ dispatchDir, conversationId, type: 'user.message', payload: { text: 'two' } });
  assert.equal(next.seq, 2);
  const all = await readEvents({ dispatchDir, conversationId });
  assert.equal(all.length, 2);
  assert.equal(all[1].payload?.text || all[1].text, 'two');
});