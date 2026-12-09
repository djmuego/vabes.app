import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fssync from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

function fileSha(path) {
  return crypto.createHash('sha256').update(fssync.readFileSync(path)).digest('hex');
}
import { importLegacyPlanningChat } from './import-legacy.mjs';
import { readEvents } from './store.mjs';

const conversationId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

test('import fixture planning json once; second run imports zero; fixture unchanged', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'conv-import-'));
  const dispatchDir = path.join(root, '.dispatch');
  const chats = path.join(dispatchDir, 'chats');
  await fs.mkdir(chats, { recursive: true });
  const fixture = {
    v: 1,
    project: 'demo',
    thread: 'architect',
    activeMeta: { chatId: conversationId, name: 'Main', createdAt: 1 },
    messages: [
      { id: 'm1', role: 'user', text: 'hello', at: 100 },
      { id: 'm2', role: 'assistant', text: 'hi', at: 101 },
    ],
    history: [],
    threadsMeta: [],
    stamp: 1,
  };
  const file = path.join(chats, 'planning-architect.json');
  await fs.writeFile(file, JSON.stringify(fixture), 'utf8');
  const before = fileSha(file);
  const first = await importLegacyPlanningChat({ dispatchDir, conversationId, thread: 'architect', project: 'demo' });
  assert.equal(first.imported, 2);
  const second = await importLegacyPlanningChat({ dispatchDir, conversationId, thread: 'architect', project: 'demo' });
  assert.equal(second.imported, 0);
  assert.equal(second.duplicate, true);
  const after = fileSha(file);
  assert.equal(before, after);
  const events = await readEvents({ dispatchDir, conversationId });
  assert.equal(events.filter((e) => /message$/.test(e.type)).length, 2);
});