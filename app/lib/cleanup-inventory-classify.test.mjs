import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  boardMentionTokens,
  classifyInventoryBatch,
  classifyWorktree,
  hasRecentBoardMention,
  parseOpenClaims,
} from './cleanup-inventory-classify.mjs';

test('classifier: clean and tip preserved => removable', () => {
  assert.equal(classifyWorktree({ dirty: false, tipPreserved: true }), 'removable');
});

test('classifier: dirty => review', () => {
  assert.equal(classifyWorktree({ dirty: true, tipPreserved: true }), 'review');
});

test('classifier: recent BOARD mention => keep', () => {
  const since = Date.now() - 5 * 24 * 3600 * 1000;
  const board = `- ${new Date().toISOString()} CLAIM Cursor-B AUD-17A files: .worktrees/cursor-AUD-17A\n`;
  const tokens = boardMentionTokens(board, since);
  assert.equal(
    classifyWorktree({
      dirty: false,
      tipPreserved: true,
      recentBoardMention: hasRecentBoardMention(tokens, { branch: 'cursor/AUD-17A', folder: 'cursor-AUD-17A' }),
    }),
    'keep',
  );
});

test('open claim: closed CLAIM with worktree does not mark folder open', () => {
  const board = [
    '- 2020-01-01T00:00:00+00:00 CLAIM Cursor-A AUD-99 files .worktrees/cursor-AUD-99',
    '- 2020-01-02T00:00:00+00:00 DONE Cursor-A AUD-99',
  ].join('\n');
  const { worktreeFolders } = parseOpenClaims(board);
  assert.equal(worktreeFolders.has('cursor-aud-99'), false);
});

test('open claim: open CLAIM with worktree marks folder until DONE/READY', () => {
  const board = [
    `- ${new Date().toISOString()} CLAIM Cursor-B AUD-17A files .worktrees/cursor-AUD-17A`,
  ].join('\n');
  const { worktreeFolders } = parseOpenClaims(board);
  assert.equal(worktreeFolders.has('cursor-aud-17a'), true);
  const closed = `${board}\n- ${new Date().toISOString()} READY AUD-17A cursor/AUD-17A abc1234`;
  const afterReady = parseOpenClaims(closed);
  assert.equal(afterReady.worktreeFolders.has('cursor-aud-17a'), false);
});

test('classifyInventoryBatch: primary row is primary class', () => {
  const out = classifyInventoryBatch({
    boardText: '',
    sinceMs: Date.now() - 5 * 24 * 3600 * 1000,
    rows: [{ isPrimary: true, dirty: false, tipPreserved: true, folder: 'vabes.app' }],
  });
  assert.equal(out[0].class, 'primary');
});

test('fixture git repo: merged clean worktree classifies removable', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-fixture-'));
  const worktree = path.join(root, 'fixture-wt');
  fs.mkdirSync(worktree, { recursive: true });
  try {
    execFileSync('git', ['init'], { cwd: worktree, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 't@example.com'], { cwd: worktree, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 't'], { cwd: worktree, stdio: 'ignore' });
    fs.writeFileSync(path.join(worktree, 'README.md'), 'x\n', 'utf8');
    execFileSync('git', ['add', 'README.md'], { cwd: worktree, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: worktree, stdio: 'ignore' });
    const dirty = execFileSync('git', ['-C', worktree, 'status', '--porcelain'], { encoding: 'utf8' }).trim();
    assert.equal(dirty, '');
    assert.equal(classifyWorktree({ dirty: false, tipPreserved: true }), 'removable');
    fs.writeFileSync(path.join(worktree, 'local.txt'), 'dirty\n', 'utf8');
    const dirty2 = execFileSync('git', ['-C', worktree, 'status', '--porcelain'], { encoding: 'utf8' }).trim();
    assert.ok(dirty2.length > 0);
    assert.equal(classifyWorktree({ dirty: dirty2.length > 0, tipPreserved: true }), 'review');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});