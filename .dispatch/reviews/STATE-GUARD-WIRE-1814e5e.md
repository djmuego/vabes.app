# STATE-GUARD-WIRE review ? 1814e5e

- Reviewed: 2026-11-03T20:34:40+07:00 (13:34:40 UTC)
- Candidate: `cursor/STATE-GUARD-WIRE`, verified worktree `.worktrees/cursor-STATE-GUARD-WIRE`; HEAD `1814e5ee448c09def9b123b4bd7b2ea92fe705d7`; parent `f72ce055392aec47178ad6f02afbd568248e141a`; worktree clean.
- Scope inspected: new monitor tick helper and its adapter call in `guardTick`; no tests rerun and no runtime action.

## Verdict: NO-GO for monitor wiring

`runStateGuardMonitorTick` invokes `evaluateGitSentinel` with `input.expectedBranch || 'loops-main'`, but `stateGuardTick` never passes the configured runtime branch from `cfg`. The reviewed primary checkout is currently on `cursor/W89-LIVE-LIFECYCLE-r3` (observed via `git worktree list`), so once the sentinel has saved its first `headRef`, subsequent 60-second `guardTick` calls report a branch alert even when the branch is the intentionally configured runtime branch. This creates a recurring false security/rollback alert. The specification explicitly allows the configured runtime branch, so the adapter must honor that existing configuration (with a clear safe default) and a regression must verify the configured non-`loops-main` branch remains quiet while a true branch transition alerts.

The reviewed slice otherwise confines the snapshot data to `.tmp/state-guard`, reads `.git/HEAD` and stash mtime without running Git, and keeps runtime/restart behavior unverified. The missing config pass-through blocks acceptance of the wiring.

## Bounded next task for K

In `stateGuardTick`, pass the documented configured runtime branch into `runStateGuardMonitorTick`; add a focused adapter regression for configured-branch steady state and changed-branch alert. Keep the tick idempotent and do not restart, merge, alter protections, or write outside existing guard paths. Submit a newer READY SHA.
