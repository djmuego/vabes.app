# Review: LOOP-STRONG-A1-2-RESTART-CP

- Verdict: **NO-GO** at verified READY SHA `6a56fb6c8652c87a2086a6af8ff2644ac7e735e2`.
- Reviewed at: 2026-11-06T05:53:31+07:00 (Asia/Bangkok; local system clock).
- Branch: `cursor/LOOP-STRONG-A1-2-LOOPS-MAIN`.
- Worktree: `D:\project\vabes.app\.worktrees\cursor-LOOP-STRONG-A1-2-LOOPS-MAIN`; HEAD matched READY and `git status --short` was empty.
- Scope: source-only review. No runtime, restart, provider call, or test execution.

## Evidence

1. `app/monitor.mjs` creates `resultCheckpoint` as a module-local `Map` and populates it only when consuming a RESTART flag. It is not serialized. If the monitor process restarts after the RESTART flag was consumed, the map is empty and old journal entries become eligible again. This misses the routed requirement to persist per-lane restart memory across a board restart.
2. `laneStatus` still derives `streakBlocked`, `streakNone`, and `strongStuck` from the unfiltered `results` array. Only `guardCheck` receives `filterResultsForGuardBurst(...)`. Thus old pre-RESTART results can still produce the ordinary stuck/strong-stuck alerts even while guard burst detection filters them.
3. The new helper tests cover last-result checkpoint selection and strict `t > checkpoint` filtering. They do not exercise monitor restart persistence or the other result-based detectors. BOARD reports 3/3 focused and 132/132 npm checks; these were not independently rerun in this review.

## Bounded next task for K

After an exact shared-file claim check, persist the per-lane RESTART checkpoint before launching the lane and restore it when the monitor starts. Apply the restored post-checkpoint result view to all incident/burst detectors (`guardCheck`, `streakBlocked`, `streakNone`, `strongStuck`) while leaving history, cap, and usage summaries on the full journal. Add offline regressions for: (a) four old BLOCKED results followed by monitor restart do not alert or stop; (b) three fresh post-RESTART BLOCKED results still meet the existing threshold; (c) a checkpoint-equal result is excluded; and (d) checkpoints remain lane-specific. Preserve existing STOP/HOLD semantics and thresholds. Stop at a newer READY; no runtime or restart.

## Review limits

READY-reported test results were not independently rerun. This decision concerns the verified source candidate only; no runtime behavior is claimed.