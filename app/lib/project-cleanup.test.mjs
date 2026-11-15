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
  unlinkJunctions,
} from './project-cleanup.mjs';

test('porcelain: changed and untracked are kept', () => {
  assert.equal(porcelainFlags(' M file.txt').dirty, true);
  assert.equal(porcelainFlags('?? new.txt').untracked, true);
  const verdict = classifyCleanupItem({ dirty: true, untracked: true });
  assert.equal(verdict.disposition, 'kept');
  assert.equal(verdict.reason, 'changed files');
});

test('classify keeps locked, keep list, outside project, and untracked', () => {
  assert.deepEqual(classifyCleanupItem({ locked: true }), { disposition: 'kept', reason: 'locked' });
  assert.deepEqual(classifyCleanupItem({ onKeepList: true }), { disposition: 'kept', reason: 'keep list' });
  assert.deepEqual(classifyCleanupItem({ outsideProject: true }), { disposition: 'kept', reason: 'outside project folder' });
  assert.deepEqual(classifyCleanupItem({ untracked: true, dirty: false }), { disposition: 'kept', reason: 'untracked files' });
});

test('junction removal drops link only; marker behind target survives', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pclean-junc-'));
  const target = path.join(root, 'target');
  const marker = path.join(target, 'keeper.txt');
  await fs.mkdir(target, { recursive: true });
  await fs.writeFile(marker, 'stay', 'utf8');
  const wtRoot = path.join(root, 'wt');
  await fs.mkdir(wtRoot, { recursive: true });
  const link = path.join(wtRoot, 'linked');
  await fs.symlink(target, link, 'junction');
  await unlinkJunctions(wtRoot, 2);
  await fs.access(marker);
  await assert.rejects(() => fs.lstat(link));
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
  assert.equal(recent.disposition, 'kept');
  assert.equal(recent.reason, 'used recently');
  const board = classifyCleanupItem({ boardRecent: true });
  assert.equal(board.disposition, 'kept');
  assert.equal(board.reason, 'recent BOARD mention');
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
  const old = new Date('2020-01-01T00:00:00Z');
  await fs.utimes(wt, old, old);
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
  const recentItem = combined.find((k) => k.boardRecent);
  assert.equal(recentItem.disposition, 'kept');
  assert.equal(recentItem.reason, 'recent BOARD mention');
});

test('applyPlan rejects expired plan and second apply', async () => {
  const t0 = Date.parse('2026-11-15T12:00:00+08:00');
  let clock = t0;
  const cleanup = createProjectCleanup({ now: () => clock });
  const job = cleanup.createJob('vabes');
  await cleanup.finishScan(job, { safe: [{ folder: 'a', path: '/wt/a', repository: '/repo', branch: 'cursor/x' }], kept: [] });
  clock = t0 + 11 * 60 * 1000;
  await assert.rejects(
    () => cleanup.applyPlan(job.id, 1, { ownerHeader: 'project-cleanup' }),
    (e) => e.code === 'plan-expired',
  );
  clock = t0;
  const job2 = cleanup.createJob('vabes');
  await cleanup.finishScan(job2, { safe: [{ folder: 'b', path: '/wt/b', repository: '/repo', branch: 'cursor/y' }], kept: [] });
  const execFile = async (file, args) => {
    const cmd = args.join(' ');
    if (cmd.includes('status --porcelain')) return { stdout: '' };
    if (cmd.includes('rev-parse HEAD')) return { stdout: 'abc\n' };
    return { stdout: '' };
  };
  const cleanup2 = createProjectCleanup({ now: () => t0, execFile });
  const job3 = cleanup2.createJob('vabes');
  await cleanup2.finishScan(job3, { safe: [{ folder: 'c', path: 'D:\\\\wt\\\\c', repository: 'D:\\\\repo', branch: 'cursor/z' }], kept: [] });
  await cleanup2.applyPlan(job3.id, 1, { ownerHeader: 'project-cleanup' });
  await assert.rejects(
    () => cleanup2.applyPlan(job3.id, 1, { ownerHeader: 'project-cleanup' }),
    (e) => e.code === 'already-applied',
  );
});

test('applyPlan skips safe row that became dirty on re-check', async () => {
  const t0 = Date.parse('2026-11-15T12:00:00+08:00');
  const execFile = async (file, args) => {
    const cmd = args.join(' ');
    if (cmd.includes('status --porcelain')) {
      return { stdout: ' M dirty.txt\n' };
    }
    if (cmd.includes('rev-parse HEAD')) return { stdout: 'abc\n' };
    return { stdout: '' };
  };
  const cleanup = createProjectCleanup({ now: () => t0, execFile });
  const job = cleanup.createJob('vabes');
  await cleanup.finishScan(job, {
    safe: [{ folder: 'dirty-later', path: 'D:\\\\wt\\\\dirty-later', repository: 'D:\\\\repo', branch: 'cursor/d' }],
    kept: [],
  });
  const resultJob = await cleanup.applyPlan(job.id, 1, { ownerHeader: 'project-cleanup' });
  assert.equal(resultJob.result.removed.length, 0);
  assert.equal(resultJob.result.skipped[0].reason, 'became dirty before apply');
});

test('applyPlan writes rescue ref before worktree remove on detached tip', async () => {
  const t0 = Date.parse('2026-11-15T12:00:00+08:00');
  /** @type {string[]} */
  const calls = [];
  const execFile = async (file, args) => {
    calls.push(args.join(' '));
    const cmd = args.join(' ');
    if (cmd.includes('status --porcelain')) return { stdout: '' };
    if (cmd.includes('rev-parse HEAD')) return { stdout: 'deadbeef\n' };
    return { stdout: '' };
  };
  const cleanup = createProjectCleanup({ now: () => t0, execFile });
  const job = cleanup.createJob('vabes');
  await cleanup.finishScan(job, {
    safe: [{ folder: 'detached-wt', path: 'D:\\\\wt\\\\detached-wt', repository: 'D:\\\\repo', branch: '(detached)' }],
    kept: [],
  });
  await cleanup.applyPlan(job.id, 1, { ownerHeader: 'project-cleanup' });
  const rescueIdx = calls.findIndex((c) => c.includes('update-ref') && c.includes('refs/rescue/detached-wt'));
  const removeIdx = calls.findIndex((c) => c.includes('worktree remove'));
  assert.ok(rescueIdx >= 0);
  assert.ok(removeIdx > rescueIdx);
});

test('scanProject does not mix worktrees from another project repo', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pclean-iso-'));
  const repoA = path.join(root, 'project-a');
  const repoB = path.join(root, 'project-b');
  const wtA = path.join(repoA, '.worktrees', 'cursor-a-only');
  const wtB = path.join(repoB, '.worktrees', 'cursor-b-only');
  await fs.mkdir(wtA, { recursive: true });
  await fs.mkdir(wtB, { recursive: true });
  /** @type {string[]} */
  const gitRoots = [];
  const execFile = async (file, args) => {
    const cmd = args.join(' ');
    const cIdx = args.indexOf('-C');
    const cwd = cIdx >= 0 ? args[cIdx + 1] : '';
    if (cwd) gitRoots.push(path.resolve(cwd));
    if (cmd.includes('worktree list --porcelain')) {
      if (path.resolve(cwd) === path.resolve(repoA)) {
        return { stdout: `worktree ${repoA}\nbranch refs/heads/main\nworktree ${wtA}\nbranch refs/heads/cursor/a\n` };
      }
      if (path.resolve(cwd) === path.resolve(repoB)) {
        return { stdout: `worktree ${repoB}\nbranch refs/heads/main\nworktree ${wtB}\nbranch refs/heads/cursor/b\n` };
      }
    }
    if (cmd.includes('status --porcelain')) return { stdout: '' };
    if (cmd.includes('rev-parse --absolute-git-dir')) return { stdout: path.join(cwd, '.git') + '\n' };
    if (cmd.includes('rev-parse HEAD')) return { stdout: 'abc\n' };
    return { stdout: '' };
  };
  const cleanup = createProjectCleanup({
    now: () => Date.parse('2026-11-15T02:00:00+08:00'),
    execFile,
    readBoard: async () => '',
  });
  const plan = await cleanup.scanProject('vabes', { folder: repoA, cleanupKeep: [] }, [{ folder: repoA, project: 'vabes' }]);
  const folders = [...(plan.safe || []), ...(plan.kept || [])].map((k) => k.folder);
  assert.ok(folders.includes('cursor-a-only'));
  assert.ok(!folders.includes('cursor-b-only'));
  assert.ok(gitRoots.every((r) => path.resolve(r) !== path.resolve(repoB)));
});