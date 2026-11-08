# Review: LOOP-STRONG-A1-2-FIX-r3

Checked: 2026-11-06 02:22:55 Asia/Bangkok (2026-11-05 19:22:55 UTC)

- READY branch: `cursor/LOOP-STRONG-A1-2-LOOPS-MAIN`
- Verified branch ref / commit: `ff6d4a5cf9c934a4770f03613c136c7ad3f10d5b`
- Parent: `3119ac0c63f393ec09d59c2ff6790098db1e2dd7` (the prior reviewed NO-GO)
- Verdict: **NO-GO** for this SHA.

## Defect

The new `discoverPlanFilesForParked` accepts any filename beginning with the parked ID (`app/lib/loop-outcome-cli.mjs:54-73`). The existing `isPlanReady` then treats any discovered path containing that ID as a match (`app/lib/loop-outcome.mjs:95-109`). A newer `plans/TASK-10-ready.md` therefore matches parked `TASK-1`: discovery passes the prefix check, then the matcher passes `.includes('TASK-1')`, so the unrelated parked ID is cleared. This breaks the exact-ID requirement for unpark and can route work before its own plan exists. The reported tests cover a single ID prefix and do not cover two parked IDs where one prefixes the other.

## Evidence

The READY SHA matches `refs/heads/cursor/LOOP-STRONG-A1-2-LOOPS-MAIN`; its parent is the exact prior NO-GO SHA. `git diff --check` for this commit is clean. READY reports 29/29 focused tests and npm 126/126; these were not rerun. The branch ref is not attached to a listed worktree, so this was a read-only committed-tree review. No runner, process, or runtime action was taken.

## Next bounded task for K

After an exact file-claim check, change plan-file matching so a file for `TASK-10` cannot unpark `TASK-1` (match the complete parked ID with an explicit suffix boundary or equivalent exact task metadata). Add a shared-prefix regression while preserving newer/older mtime and queue-unavailable tests. Submit a newer READY. No runner launch or restart.