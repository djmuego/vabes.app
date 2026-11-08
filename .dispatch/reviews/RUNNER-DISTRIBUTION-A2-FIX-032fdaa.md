# RUNNER-DISTRIBUTION-A2-FIX review

- Reviewed at: 2026-11-03T04:14:33+07:00
- Candidate: `cursor/RUNNER-DISTRIBUTION` HEAD `032fdaacc28843a8b12b27df0a8dbd1fab620528`
- Scope: read-only review of the exact latest READY commit; no tests rerun, no lane write, no restart.
- Verdict: **NO-GO** for safe apply acceptance.

## Finding

`applyRunnerDistribution()` creates the destination when `plan.targetExists` is false, then appends the project `BOARD.md` line. If that append throws, the catch block restores only when `backupPath` exists. With a previously absent target, `backupPath` is null and the newly created runner remains installed although apply reports failure. This leaves an unrecorded partial apply. The CLI explicitly warns that apply would create a missing target, so this is an exercised supported path, not an unreachable state.

Relevant code: `app/lib/runner-distribute.mjs`, `applyRunnerDistribution()` around the write/append/catch block. Existing failure test covers only an existing target with a backup.

## Bounded next task for K

For a missing target, remove the newly created target if the BOARD append fails (only if the destination was created by this invocation); preserve the current backup-restore behavior for existing targets. Add injected-I/O tests for append failure with both pre-existing and missing destinations; assert the original file is restored in the first case and the newly created file is absent in the second. Keep GO RUNNER preflight before any write. Submit a clean newer READY SHA; no live lane apply or restart.

## Evidence limits

I inspected the exact worktree HEAD and diff and confirmed the worktree is clean. The READY line reports 15/15 focused and 112/112 full tests; these were not independently rerun. Runtime remains unverified.
