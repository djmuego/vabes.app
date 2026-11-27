import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile as execFileCb } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import { boardMentionTokens, hasRecentBoardMention } from './cleanup-inventory-classify.mjs';
import { readDiskFree } from './disk-guard.mjs';

const execFile = promisify(execFileCb);

export const GLOBAL_KEEP_FOLDERS = new Set([
  'root-integ', 'loops-main', 'base', 'cursora-release', 'seo', 'stand-main', 'main-window-0411', 'galaxy-rf', '_aud-probe',
]);

const ALLOWED_IGNORED_PARTS = new Set([
  'node_modules', 'vendor', 'dist', 'build', '.next', 'coverage', '.tmp',
]);

const GIT_HEAD_FILES = ['index', 'HEAD', 'logs/HEAD', 'FETCH_HEAD', 'ORIG_HEAD'];

/** @param {string} rel */
export function hasDisallowedIgnored(rel) {
  const norm = rel.replace(/\\/g, '/');
  if (norm.endsWith('.log')) return false;
  const parts = norm.split('/').filter(Boolean);
  for (const part of parts) {
    if (ALLOWED_IGNORED_PARTS.has(part)) return false;
  }
  return parts.length > 0;
}

/** @param {string} porcelain */
export function porcelainFlags(porcelain) {
  const lines = String(porcelain || '').split(/\r?\n/).filter(Boolean);
  let dirty = false;
  let untracked = false;
  /** @type {string[]} */
  const badIgnored = [];
  for (const line of lines) {
    const status = line.slice(0, 2);
    const file = line.slice(3).trim();
    if (status === '??') untracked = true;
    if (status !== '??' && status !== '!!') dirty = true;
    if (status === '!!' && hasDisallowedIgnored(file)) badIgnored.push(file);
  }
  return { dirty, untracked, badIgnored };
}

/**
 * @param {{
 *   folder: string,
 *   branch: string,
 *   locked?: boolean,
 *   outsideProject?: boolean,
 *   dirty?: boolean,
 *   untracked?: boolean,
 *   badIgnored?: string[],
 *   recentUse?: boolean,
 *   boardRecent?: boolean,
 *   onKeepList?: boolean,
 *   cleanupOff?: boolean,
 * }} row
 */
export function classifyCleanupItem(row) {
  if (row.cleanupOff) return { disposition: 'kept', reason: 'cleanup disabled' };
  if (row.outsideProject) return { disposition: 'kept', reason: 'outside project folder' };
  if (row.onKeepList) return { disposition: 'kept', reason: 'keep list' };
  if (row.locked) return { disposition: 'kept', reason: 'locked' };
  if (row.dirty) return { disposition: 'kept', reason: 'changed files', detail: row.dirtyCount ?? 1 };
  if (row.untracked) return { disposition: 'kept', reason: 'untracked files' };
  if (row.badIgnored?.length) return { disposition: 'kept', reason: 'ignored data', detail: row.badIgnored.slice(0, 5).join(', ') };
  if (row.recentUse) return { disposition: 'kept', reason: 'used recently' };
  if (row.boardRecent) return { disposition: 'kept', reason: 'recent BOARD mention' };
  return { disposition: 'safe', reason: null };
}

function parseWorktreeList(text) {
  /** @type {Array<{ path: string, branch: string, locked: boolean }>} */
  const rows = [];
  let cur = null;
  for (const line of String(text || '').split(/\r?\n/)) {
    if (line.startsWith('worktree ')) {
      if (cur) rows.push(cur);
      cur = { path: line.slice(9).trim(), branch: '', locked: false };
    } else if (cur && line.startsWith('branch ')) {
      cur.branch = line.slice(7).replace(/^refs\/heads\//, '');
    } else if (cur && line.startsWith('locked')) {
      cur.locked = true;
    }
  }
  if (cur) rows.push(cur);
  return rows;
}

async function runGit(gitDir, args, { exec = execFile, maxBuffer = 2 * 1024 * 1024 } = {}) {
  const { stdout } = await exec('git', ['-C', gitDir, '--no-optional-locks', ...args], { maxBuffer, windowsHide: true });
  return String(stdout || '');
}

async function latestUseMs(gitDir, wtPath, { exec = execFile, stat = fs.stat } = {}) {
  let latest = 0;
  try {
    const s = await stat(wtPath);
    latest = Math.max(latest, s.mtimeMs);
  } catch { /* ignore */ }
  try {
    const gd = (await runGit(gitDir, ['-C', wtPath, 'rev-parse', '--absolute-git-dir'], { exec })).trim();
    for (const name of GIT_HEAD_FILES) {
      const p = path.join(gd, ...name.split('/'));
      try {
        const s = await stat(p);
        latest = Math.max(latest, s.mtimeMs);
      } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
  return latest;
}

export async function unlinkJunctions(root, depth = 2, { lstat = fs.lstat, unlink = fs.unlink } = {}) {
  if (depth < 0) return;
  let entries;
  try { entries = await fs.readdir(root, { withFileTypes: true }); } catch { return; }
  for (const ent of entries) {
    const full = path.join(root, ent.name);
    try {
      const st = await lstat(full);
      if (st.isSymbolicLink()) await unlink(full);
      else if (ent.isDirectory() && depth > 0) await unlinkJunctions(full, depth - 1, { lstat, unlink });
    } catch { /* continue */ }
  }
}

/**
 * @param {{
 *   now?: () => number,
 *   execFile?: typeof execFile,
 *   readBoard?: () => Promise<string>,
 *   journalPath?: string,
 *   log?: (msg: string) => void,
 * }} [deps]
 */
export function createProjectCleanup(deps = {}) {
  const now = deps.now || (() => Date.now());
  const exec = deps.execFile || execFile;
  const readBoard = deps.readBoard || (async () => '');
  const log = deps.log || (() => {});
  const jobs = new Map();
  const staleMs = 24 * 60 * 60 * 1000;
  const boardSinceMs = () => now() - 5 * 24 * 60 * 60 * 1000;
  const planTtlMs = 10 * 60 * 1000;

  async function collectRepos(projectRecord, cycles) {
    const roots = new Set();
    if (projectRecord?.folder) roots.add(path.resolve(projectRecord.folder));
    for (const c of cycles || []) {
      if (c?.folder) {
        try {
          const common = (await runGit(c.folder, ['rev-parse', '--git-common-dir'], { exec })).trim();
          const gitRoot = path.resolve(c.folder, common.endsWith('.git') ? '..' : common);
          roots.add(gitRoot);
        } catch {
          roots.add(path.resolve(c.folder));
        }
      }
    }
    return [...roots];
  }

  async function scanProject(projectKey, projectRecord, cycles) {
    if (projectRecord?.cleanup === 'off') {
      return { disabled: true, safe: [], kept: [], totals: { safe: 0, bytes: 0 } };
    }
    const boardText = await readBoard();
    const tokens = boardMentionTokens(boardText, boardSinceMs());
    const keepExtra = new Set((projectRecord?.cleanupKeep || []).map((x) => String(x).toLowerCase()));
    const projectRoot = projectRecord?.folder ? path.resolve(projectRecord.folder) : '';
    const repos = await collectRepos(projectRecord, cycles);
    const cutoff = now() - staleMs;
    /** @type {Array<Record<string, unknown>>} */
    const safe = [];
    /** @type {Array<Record<string, unknown>>} */
    const kept = [];

    for (const repo of repos) {
      let listText;
      try { listText = await runGit(repo, ['worktree', 'list', '--porcelain'], { exec }); } catch { continue; }
      const entries = parseWorktreeList(listText);
      const primary = entries[0];
      for (const entry of entries.slice(1)) {
        const wtPath = path.resolve(entry.path);
        const folder = path.basename(wtPath).toLowerCase();
        const parentParts = wtPath.replace(/\\/g, '/').split('/');
        const inWorktrees = parentParts.some((p) => p === '.worktrees' || p === 'worktrees');
        const outsideProject = projectRoot && !wtPath.toLowerCase().startsWith(projectRoot.toLowerCase());
        const onKeepList = GLOBAL_KEEP_FOLDERS.has(folder) || keepExtra.has(folder);
        let porcelain = '';
        try { porcelain = await runGit(wtPath, ['status', '--porcelain'], { exec }); } catch { porcelain = ' M dirty'; }
        const flags = porcelainFlags(porcelain);
        const lastUse = await latestUseMs(repo, wtPath, { exec });
        const boardRecent = hasRecentBoardMention(tokens, { branch: entry.branch, folder, path: wtPath });
        const row = {
          folder,
          path: wtPath,
          branch: entry.branch || '(detached)',
          repository: repo,
          locked: entry.locked,
          outsideProject: !inWorktrees || outsideProject,
          onKeepList,
          dirty: flags.dirty,
          dirtyCount: flags.dirty ? 1 : 0,
          untracked: flags.untracked,
          badIgnored: flags.badIgnored,
          recentUse: lastUse > cutoff,
          boardRecent,
          lastUseAt: lastUse,
        };
        const verdict = classifyCleanupItem(row);
        const item = { ...row, disposition: verdict.disposition, reason: verdict.reason, detail: verdict.detail ?? null, sizeBytes: null };
        if (verdict.disposition === 'safe') safe.push(item);
        else kept.push(item);
      }
      if (primary) kept.push({ path: primary.path, branch: primary.branch, disposition: 'kept', reason: 'primary checkout' });
    }
    return { disabled: false, safe, kept, totals: { safe: safe.length, bytes: null }, scannedAt: now() };
  }

  function createJob(projectKey) {
    const id = crypto.randomBytes(8).toString('hex');
    const job = {
      id,
      projectKey,
      state: 'scanning',
      progress: { scanned: 0, total: 0 },
      plan: null,
      result: null,
      applied: false,
      diskBefore: null,
      diskAfter: null,
      createdAt: now(),
      readyAt: null,
    };
    jobs.set(id, job);
    return job;
  }

  async function finishScan(job, plan) {
    job.plan = plan;
    job.state = plan.disabled ? 'ready' : 'ready';
    job.readyAt = now();
    const volumeRoot = deps.defaultVolumeRoot || path.parse(process.cwd()).root;
    try { job.diskBefore = await readDiskFree(plan.safe?.[0]?.path || volumeRoot); } catch { job.diskBefore = null; }
  }

  async function applyPlan(jobId, confirmCount, { ownerHeader } = {}) {
    const job = jobs.get(jobId);
    if (!job || !job.plan || job.state === 'applying') throw Object.assign(new Error('job-not-ready'), { code: 'job-not-ready' });
    if (job.applied) throw Object.assign(new Error('already-applied'), { code: 'already-applied' });
    if (ownerHeader !== 'project-cleanup') throw Object.assign(new Error('owner-action-required'), { code: 'owner-action-required' });
    if (!job.readyAt || now() - job.readyAt > planTtlMs) throw Object.assign(new Error('plan-expired'), { code: 'plan-expired' });
    const safeCount = job.plan.safe?.length || 0;
    if (confirmCount !== safeCount) throw Object.assign(new Error('confirm-mismatch'), { code: 'confirm-mismatch' });
    job.state = 'applying';
    const removed = [];
    const skipped = [];
    const failed = [];
    for (const item of job.plan.safe || []) {
      let porcelain = '';
      try { porcelain = await runGit(item.path, ['status', '--porcelain'], { exec }); } catch { skipped.push({ ...item, reason: 're-check failed' }); continue; }
      const flags = porcelainFlags(porcelain);
      if (flags.dirty || flags.untracked || flags.badIgnored.length) {
        skipped.push({ folder: item.folder, reason: 'became dirty before apply' });
        continue;
      }
      try {
        await unlinkJunctions(item.path, 2);
        const head = (await runGit(item.path, ['rev-parse', 'HEAD'], { exec })).trim();
        const hasBranch = item.branch && item.branch !== '(detached)';
        if (!hasBranch) {
          const ref = `refs/rescue/${item.folder}`;
          await runGit(item.repository, ['update-ref', ref, head], { exec });
        }
        await runGit(item.repository, ['worktree', 'remove', item.path], { exec });
        removed.push({ folder: item.folder, branch: item.branch });
      } catch (error) {
        failed.push({ folder: item.folder, reason: String(error.message || error).slice(0, 200) });
      }
    }
    for (const repo of new Set((job.plan.safe || []).map((x) => x.repository))) {
      try { await runGit(repo, ['worktree', 'prune'], { exec }); } catch { /* ignore */ }
    }
    const volumeRoot = deps.defaultVolumeRoot || path.parse(process.cwd()).root;
    try { job.diskAfter = await readDiskFree(job.plan.safe?.[0]?.path || volumeRoot); } catch { job.diskAfter = null; }
    job.result = { removed, skipped, failed };
    job.state = 'done';
    job.applied = true;
    log(`project-cleanup ${job.projectKey} removed=${removed.length} skipped=${skipped.length} failed=${failed.length}`);
    if (deps.journalPath) {
      const line = JSON.stringify({
        at: new Date(now()).toISOString(),
        project: job.projectKey,
        removed,
        skipped,
        failed,
        diskBefore: job.diskBefore,
        diskAfter: job.diskAfter,
      });
      await fs.appendFile(deps.journalPath, line + '\n', 'utf8');
    }
    return job;
  }

  return {
    jobs,
    scanProject,
    createJob,
    finishScan,
    applyPlan,
    getJob: (id) => jobs.get(id) || null,
  };
}