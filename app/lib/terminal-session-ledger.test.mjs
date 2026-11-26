import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appendTerminalLedger, readRecentTerminalLedger, ledgerEndedAfterRestart } from './terminal-session-ledger.mjs';

test('ledger append and read', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-ledger-'));
  appendTerminalLedger(root, { type: 'open', id: 'a', project: 'demo', folder: 'D:\\proj' });
  appendTerminalLedger(root, { type: 'close', id: 'a', reason: 'board-restart' });
  const rows = readRecentTerminalLedger(root);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].reason, 'board-restart');
  const ended = ledgerEndedAfterRestart(rows, 0);
  assert.equal(ended.length, 1);
});