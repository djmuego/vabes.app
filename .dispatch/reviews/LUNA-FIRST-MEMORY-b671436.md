# LUNA-FIRST-MEMORY review ? 2026-11-03 04:12 +07

Candidate: `cursor/LUNA-FIRST-MEMORY` at `b67143682c6dc613665a5e77ee5c6bb1da647f1b`. Worktree was clean and HEAD matched READY. Read-only source review plus the existing focused tests (`memory-priority.test.mjs`, `monitor-memory-priority.test.mjs`): 30/30 passed. No runtime actions.

## Verdict: NO-GO

1. **Release never resumes paused lanes.** `resolveMemoryPriorityTick` returns `releaseStarts`, but `app/monitor.mjs::memoryPriorityTick` only calls `applyMemoryPriorityHoldFiles`; it ignores `releaseStarts` and never calls `startLane`. The helper removes MEMHOLD STOP files, but a runner that already exited after its iteration remains stopped. The 20-second schedule is currently data only.
2. **RESTART bypasses the protection.** `app/monitor.mjs::restartFlagsTick` unlinks STOP unconditionally (both for running and stopped lanes) and launches when stopped. The new `restartMayClearStop` helper is not called. Thus RESTART can lift MEMHOLD or owner HOLD, contrary to v2.

The focused suite passes but does not execute either production boundary. Source is not integrated into the primary/runtime; no runtime status is claimed.

## Next bounded K task

Submit a new READY SHA that wires release processing at the monitor boundary: consume `releaseStarts` in timestamp order via `startLane`, with the 20-second spacing; clear only a first-line MEMHOLD immediately before its scheduled start; preserve unrelated STOP/HOLD and record per-lane outcomes. Gate `restartFlagsTick` so RESTART never removes MEMHOLD, owner HOLD, or AUTO-STOP. Add injected-clock/fake `startLane` tests covering 2+ staggered lanes, surviving owner HOLD, and RESTART against MEMHOLD/HOLD/AUTO-STOP. No real lane starts, process actions, restart, or runtime apply during implementation checks.
