import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { agentWorktreeDir, agentWorktreeNodeModules } from './agent-worktree-path.mjs';

test('worktree paths keep separators (O-08 regression)', () => {
  const root = 'D:\\project\\vabes.app';
  const wt = agentWorktreeDir(root, 'sonnet-review-B-1-r2');
  assert.equal(wt, path.join(root, '.worktrees', 'sonnet-review-B-1-r2'));
  const nm = agentWorktreeNodeModules(wt);
  assert.equal(nm, path.join(wt, 'node_modules'));
  assert.ok(!nm.includes('sonnet-review-B-1-r2node_modules'));
});