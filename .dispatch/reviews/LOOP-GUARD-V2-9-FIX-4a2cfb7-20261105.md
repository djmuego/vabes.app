# LOOP-GUARD-V2-9-FIX exact-SHA review

Reviewed: 2026-11-05 08:43:00 Asia/Bangkok (2026-11-05 01:43:00 UTC).

## Candidate and verdict

**NO-GO at `4a2cfb72f22563054f408f1b73cbb8bc2911afb1`.** The READY line names `cursor/LOOP-GUARD-V2-7`; the worktree HEAD matches exactly, is clean, and the prior NO-GO SHA `69760fe8a1e5845870ea3ed37b758ae86e4827c8` is an ancestor. This is a new candidate, not a repeat review.

## Findings

The candidate fixes both findings from the previous review: monitor input now uses exact `statfs` free bytes, never RAM as a substitute, and disk thresholds compare byte counts before display rounding. `git diff --check` is clean.

One safety gap remains. When `statfs` fails, `resolveLoopGuardDiskFreeBytes` returns `undefined`. `evaluateDiskGate` divides this into `NaN`; its `<15 GB` warning, `<5 GB` stop, and `>=20 GB` recovery comparisons all evaluate false. `shouldSkipIterationForLowDisk(undefined)` therefore returns `skip: false`. An unavailable disk measurement silently disables both the no-new-work gate and disk warning/stop path. The new adapter test explicitly expects no disk event for unknown disk, but does not expose an unknown state or fail closed for new work.

## Checks and limits

- Exact READY SHA equals worktree HEAD; worktree clean; prior NO-GO SHA is an ancestor.
- `git diff --check 69760fe8a1e5845870ea3ed37b758ae86e4827c8 4a2cfb72f22563054f408f1b73cbb8bc2911afb1`: clean.
- READY reports 10/10 guard-tick, 46/46 focused loop-guard, and npm 167/167; not rerun.
- Source-only review. No runtime, config, provider, process, restart, or live guard checks.

## Next bounded task for K

In the existing disk-gate modules only, represent missing/invalid disk bytes as explicit `unknown`; make `shouldSkipIterationForLowDisk` fail closed for new paid iterations/releases/worktree creation with a distinct `disk-unknown` reason; expose one deduplicated unknown-disk warning. Do not synthesize a numeric `DISK <GB>` STOP or clear a guard STOP from unknown data. Preserve owner STOP/HOLD and the measured `<5`, `<15`, and `>=20 GB` rules. Add offline cases for `undefined`, `null`, `NaN`, warning dedupe, and exact boundary values. Submit a newer READY SHA; do not wire a live runner or restart the monitor in this slice.