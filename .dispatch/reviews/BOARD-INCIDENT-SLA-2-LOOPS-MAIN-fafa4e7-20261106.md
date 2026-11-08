# Review: BOARD-INCIDENT-SLA-2-LOOPS-MAIN

- Verdict: NO-GO at exact READY SHA `fafa4e7a3ea3da55a3643d8384ca256480a09a31`.
- Reviewed at: 2026-11-06T02:33:30+07:00 (2026-11-05 19:33:30 UTC).
- Candidate: `cursor/BOARD-INCIDENT-SLA-2-LOOPS-MAIN` in `D:\project\vabes.app\.worktrees\cursor-BOARD-INCIDENT-SLA-2-LOOPS-MAIN`. The worktree HEAD matched the corrected BOARD SHA and was clean. `git diff --check HEAD^ HEAD` passed.
- Scope reported by K: SLA-2 R2 guardSeen persistence and repeat-block suppression, source only. READY reports 15/15 focused tests; not rerun. No runtime or restart verification.

## Reproducible defect

The RESTART path in `app/monitor.mjs` calls `guardSeenStore.clearLane(l.n)` before launching the lane. `afterMs()` then returns `0`, while `resolveGuardBurstFromMonitor()` calls `detectGuardRepeatBurst(results, ...)` on the full historical results array rather than the post-checkpoint `filtered` array. On the next guard tick, an old matching tail is detected again; with the store entry removed, `shouldApplyGuardStop()` returns `apply: true` and the monitor writes AUTO-STOP.

This regresses the prior behavior, which advanced the in-memory `guardSeen` timestamp to `Date.now()` on RESTART so pre-restart results were excluded. The current tests cover persisted state across a board reload and suppression while the entry remains present, but not the explicit RESTART path or the detector's use of pre-checkpoint results.

## Bounded next task for K

After the active `LOOP-STRONG-A1-2-FIX-r4` claim is released and exact file ownership is checked: preserve a per-lane persisted result checkpoint when RESTART is handled, and make every burst detector, including `detectGuardRepeatBurst`, evaluate only results newer than that checkpoint. Add focused regressions proving that an old matching tail does not re-stop after RESTART and that a genuinely new repeat tail still triggers the existing guard. Keep the existing board-reload persistence and two-hour hold behavior. Submit a newer READY; no runtime/restart.
