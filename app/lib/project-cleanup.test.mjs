import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {
  classifyCleanupItem,
  createProjectCleanup,
  hasDisallowedIgnored,
  porcelainFlags,
} from './project-cleanup.mjs';

test('porcelain: changed and untracked are kept', () => {
  assert.equal(porcelainFlags(' M file.txt').dirty, true);
  assert.equal(porcelainFlags('?? new.txt').untracked, true);
});

test('disallowed ignored sqlite keeps worktree', () => {
  assert.equal(hasDisallowedIgnored('data.sqlite'), true);
  assert.equal(hasDisallowedIgnored('node_modules/pkg/index.js'), false);
  const flags = porcelainFlags('!! data.sqlite');
  assert.equal(flags.badIgnored.length, 1);
  const verdict = classifyCleanupItem({ badIgnored: flags.badIgnored });
  assert.equal(verdict.disposition, 'kept');
  assert.equal(verdict.reason, 'ignored data');
});

test('fixture: clean old worktree is safe; recent is kept', () => {
  const safe = classifyCleanupItem({ folder: 'cursor-old', dirty: false, untracked: false, badIgnored: [], recentUse: false });
  assert.equal(safe.disposition, 'safe');
  const recent = classifyCleanupItem({ recentUse: true });
  assert.equal(recent.reason, 'used recently');
});

test('apply refuses without owner header and wrong confirm count', async () => {
  const cleanup = createProjectCleanup({ now: () => 1_700_000_000_000 });
  const job = cleanup.createJob('vabes');
  await cleanup.finishScan(job, { safe: [{ folder: 'a', path: '/wt/a', repository: '/repo', branch: 'cursor/x' }], kept: [] });
  await assert.rejects(
    () => cleanup.applyPlan(job.id, 1, { ownerHeader: '' }),
    (e) => e.code === 'owner-action-required',
  );
  await assert.rejects(
    () => cleanup.applyPlan(job.id, 2, { ownerHeader: 'project-cleanup' }),
    (e) => e.code === 'confirm-mismatch',
  );
});

test('async scan uses injected exec and respects BOARD mention', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pclean-'));
  const repo = path.join(root, 'repo');
  const wt = path.join(repo, '.worktrees', 'cursor-fixture');
  await fs.mkdir(wt, { recursive: true });
  const board = '- 2026-11-14T12:00:00+08:00 CLAIM Cursor-Z AUD-99 .worktrees/cursor-fixture';
  const calls = [];
  const execFile = async (file, args) => {
    calls.push(args.join(' '));
    const cmd = args.join(' ');
    if (cmd.includes('worktree list')) {
      return { stdout: `worktree ${repo}\nbranch refs/heads/main\nworktree ${wt}\nbranch refs/heads/cursor/fixture\n` };
    }
    if (cmd.includes('status --porcelain')) return { stdout: '' };
    if (cmd.includes('rev-parse --absolute-git-dir')) return { stdout: path.join(repo, '.git') + '\n' };
    if (cmd.includes('rev-parse HEAD')) return { stdout: 'abc123\n' };
    return { stdout: '' };
  };
  const cleanup = createProjectCleanup({
    now: () => Date.parse('2026-11-15T02:00:00+08:00'),
    execFile,
    readBoard: async () => board,
  });
  const plan = await cleanup.scanProject('vabes', { folder: repo, cleanupKeep: [] }, [{ folder: repo, project: 'vabes' }]);
  const combined = [...(plan.safe || []), ...(plan.kept || [])];
  assert.ok(combined.some((k) => k.boardRecent === true));
});