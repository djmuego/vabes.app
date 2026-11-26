import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  appendArchitectChannelJournal,
  setArchitectChannelJournalPathForTests,
} from './architect-channel-journal.mjs';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-arch-journal-'));
const logPath = path.join(tmpDir, 'architect-channel.log');

after(() => {
  setArchitectChannelJournalPathForTests(null);
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
});

test('journal appends one masked JSON line per call', () => {
  setArchitectChannelJournalPathForTests(logPath);
  try {
    fs.unlinkSync(logPath);
  } catch {}
  appendArchitectChannelJournal({
    channel: 'codex',
    ok: false,
    class: 'limit',
    exitCode: 1,
    ms: 3400,
    detail: 'quota sk-ant-api03-abcdefghijklmnop',
    projectKey: 'vabes',
  });
  const lines = fs.readFileSync(logPath, 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  const row = JSON.parse(lines[0]);
  assert.equal(row.channel, 'codex');
  assert.equal(row.ok, false);
  assert.equal(row.class, 'limit');
  assert.match(row.detail, /\[SECRET\]/);
});