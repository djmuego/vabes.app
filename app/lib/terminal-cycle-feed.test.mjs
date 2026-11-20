import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCycleFeed } from './terminal-cycle-feed.mjs';

test('cycle feed skips previous runs and returns new, sanitized stdout while the run is live', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-cycle-feed-'));
  const folder = path.join(root, 'logs');
  const now = new Date('2026-11-09T12:00:00');
  const day = path.join(folder, now.toLocaleDateString('sv-SE'));
  fs.mkdirSync(day, { recursive: true });
  try {
    const loop = path.join(folder, 'loop.log');
    const before = path.join(day, 'iteration-000001.log');
    const transcript = path.join(day, 'iteration-000002.log');
    fs.writeFileSync(loop, 'old loop\n');
    fs.writeFileSync(before, 'old provider output\n');
    const feed = await createCycleFeed(root, { now: () => +now, mask: text => text.replaceAll('secret-fixture', '[SECRET]') });
    assert.equal(await feed.read(), '');
    fs.appendFileSync(loop, 'new iteration started\n');
    fs.writeFileSync(path.join(day, 'iteration-000002.last.md'), 'private draft\n');
    fs.writeFileSync(transcript, '\x1b[31mProvider output\x1b[0m secret-');
    assert.equal(await feed.read(), 'new iteration started\r\n');
    fs.appendFileSync(transcript, 'fixture\n');
    assert.equal(await feed.read(), 'Provider output [SECRET]\r\n');
    fs.appendFileSync(transcript, 'final partial');
    assert.equal(await feed.read({ flush: true }), 'final partial');
    assert.equal(await feed.read(), '');
  } finally {
    if (path.dirname(root) === os.tmpdir() && path.basename(root).startsWith('vabes-cycle-feed-')) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('cycle feed detects truncate and regrow without replaying an unchanged file on touch', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-cycle-feed-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const folder = path.join(root, 'logs');
  fs.mkdirSync(folder);
  const loop = path.join(folder, 'loop.log');
  const previous = 'old log header\n' + 'old unchanged tail\n'.repeat(16);
  fs.writeFileSync(loop, previous);
  const feed = await createCycleFeed(root);
  const initial = fs.statSync(loop);

  fs.utimesSync(loop, initial.atime, new Date(initial.mtimeMs + 2000));
  assert.equal(await feed.read(), '');

  // The append offset's preceding bytes match, but the original prefix has been replaced.
  const replacement = previous.replace('old log header', 'new log header') + 'newly appended after regrow\n';
  fs.writeFileSync(loop, replacement);
  assert.equal(fs.statSync(loop).ino, initial.ino);
  assert.equal(await feed.read(), replacement.replaceAll('\n', '\r\n'));
  assert.equal(await feed.read(), '');
  fs.appendFileSync(loop, 'another append\n');
  assert.equal(await feed.read(), 'another append\r\n');

  // A replacement at the same size must also reset the cursor.
  const sameSize = (replacement + 'another append\n').replace('another append', 'rewrote ending');
  fs.writeFileSync(loop, sameSize);
  assert.equal(await feed.read(), sameSize.replaceAll('\n', '\r\n'));
});

test('cycle feed omits oversize partial lines and starts a final tail at a complete line', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-cycle-feed-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const folder = path.join(root, 'logs');
  fs.mkdirSync(folder);
  const loop = path.join(folder, 'loop.log');
  const feed = await createCycleFeed(root, { mask: text => text.replaceAll('secret-fixture', '[SECRET]') });

  fs.writeFileSync(loop, 'x'.repeat(64 * 1024 - 4) + 'secret-fixture\nСледующая строка secret-fixture\n');
  assert.equal(await feed.read(), '[output line omitted]\r\n');
  assert.equal(await feed.read(), 'Следующая строка [SECRET]\r\n');

  fs.appendFileSync(loop, 'я'.repeat(64 * 1024) + 'secret-fixture\nПоследняя строка secret-fixture\n');
  assert.equal(await feed.read({ flush: true }), '[earlier output omitted]\r\nПоследняя строка [SECRET]\r\n');
  assert.equal(await feed.read(), '');
});
