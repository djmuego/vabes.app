import path from 'node:path';

/**
 * Canonical paths for agent worktrees and junction targets (O-08 guard).
 * @param {string} repoRoot
 * @param {string} worktreeName — leaf folder under `.worktrees`
 */
export function agentWorktreeDir(repoRoot, worktreeName) {
  return path.join(repoRoot, '.worktrees', worktreeName);
}

/** @param {string} worktreeDir — absolute worktree folder */
export function agentWorktreeNodeModules(worktreeDir) {
  return path.join(worktreeDir, 'node_modules');
}