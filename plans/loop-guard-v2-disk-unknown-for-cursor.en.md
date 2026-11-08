# LOOP-GUARD-V2-DISK-UNKNOWN-FIX — Cursor handoff

Task ID: `LOOP-GUARD-V2-DISK-UNKNOWN-FIX`  
Priority: P0 safety follow-up  
Implementer: Cursor K  
Reviewer: Codex C  
Base branch/worktree: `cursor/LOOP-GUARD-V2-7` / `D:\project\vabes.app\.worktrees\cursor-LOOP-GUARD-V2-7`  
Verified base HEAD: `4a2cfb72f22563054f408f1b73cbb8bc2911afb1` (clean; 2026-11-05 08:43 review)  
Queue position: after the current K claim and the canonical work order `STATE-GUARD`, `OWNER-QUEUE-HYGIENE`, `BOARD-INCIDENT-SLA`, `W89`, then `G07`.

## Decision and source evidence

The 08:43 review of `4a2cfb72f22563054f408f1b73cbb8bc2911afb1` found that disk bytes are now read from exact `statfs` data, but a failed read becomes `undefined`. `evaluateDiskGate` converts that value to `NaN`; the `<15 GB`, `<5 GB`, and `>=20 GB` comparisons all return false. The existing runner helper consequently permits work when the measurement is unavailable. Its adapter test currently treats unknown disk as no disk event.

Evidence: `.dispatch/reviews/LOOP-GUARD-V2-9-FIX-4a2cfb7-20261105.md`. This handoff addresses only the new unknown-measurement finding. It does not reopen the prior reviewed decisions.

## Bounded result

Represent an unavailable or invalid disk measurement explicitly and fail closed for new work without inventing a numeric disk stop:

- `resolveLoopGuardDiskFreeBytes(disk)` returns a finite, non-negative byte count, or `null` for absent, null, non-number, non-finite, or negative input. Zero is a valid measured value. Never substitute RAM or a rounded GB value.
- Disk-gate functions treat `undefined`, `null`, `NaN`, infinities, negative values, and non-numeric values as `unknown`. An explicitly supplied `freeBytes` property with an invalid value is unknown; an omitted `freeBytes` property means the caller supplied no disk sample and must preserve disk-unrelated pure tests.
- Unknown makes `shouldSkipIterationForLowDisk` return `skip: true` with the distinct reason `disk-unknown`. Do not emit a fabricated `DISK <number> GB` stop.
- The guard tick emits one non-numeric unknown-disk warning for the whole monitor, not one warning per lane. Persist one global `diskUnknownReported` latch alongside the existing per-lane state, default it safely for old state files, retain it while measurements remain unknown, and reset it after a valid measurement. A later unknown episode may warn once again.
- While disk is unknown, write no STOP and clear no STOP. Preserve owner-authored STOP/HOLD and guard STOPs; return `globalDiskLift: false`.
- For valid byte counts, preserve the measured rules: `<5 GB` requests the existing guard disk STOP; `<15 GB` warns and skips new work; `>=20 GB` may lift only a guard-authored disk STOP. Compare bytes before formatting. Exactly 5 GB does not stop, exactly 15 GB does not warn or gate, and exactly 20 GB may lift an eligible guard STOP.

## Owned files

Modify only these existing pure modules and their focused tests:

- `app/lib/loop-guard-v2.mjs`
- `app/lib/loop-guard-v2.test.mjs`
- `app/lib/loop-guard-v2-tick.mjs`
- `app/lib/monitor-loop-guard-v2-tick.mjs`
- `app/lib/monitor-loop-guard-v2-tick.test.mjs`
- `app/lib/monitor-loop-guard-v2-guard-tick.mjs`
- `app/lib/monitor-loop-guard-v2-guard-tick.test.mjs`

Do not edit `app/monitor.mjs`, runner or release wiring, `tools/*`, `app/lanes.json`, `.dispatch/status.json`, or other coordination files from the worktree. No new module or dependency.

## Acceptance scenarios

1. Resolver fixtures for missing disk, `null`, absent `freeBytes`, string, `NaN`, positive/negative infinity, negative bytes, zero, and a finite positive byte count produce the contract above.
2. `evaluateDiskGate` exposes `unknown` without numeric `freeGb` or `stopText`; the runner helper returns `skip: true, reason: 'disk-unknown'` for invalid explicit inputs.
3. An omitted disk input produces no disk action. Explicit `undefined`, `null`, and `NaN` produce an unknown action, so a missing `statfs` result cannot silently become healthy.
4. Two or more lanes with repeated unknown samples emit exactly one warning/card for the unknown episode. Persisted state round-trips the latch; after one valid sample it resets, and a later unknown sample emits one new warning.
5. Unknown samples produce no STOP write, no clear-stop write, and no global lift, including when fixtures contain owner STOP/HOLD and guard-written STOP text.
6. Offline threshold regressions cover immediately below, exactly at, and immediately above 5 GB, 15 GB, and 20 GB. Existing known-value behavior remains unchanged.
7. `git diff --check` is clean; submit a newer full READY SHA with focused test commands/results and source-only status. Do not run a provider, launch a process, wire a live gate, or restart the monitor.

## Stop conditions and rollout

Keep this one source-only claim on the existing branch. Stop at a failing focused check or any need to edit live wiring; report the exact file and reason for a follow-up slice. This change is not runtime-applied. Any integration remains behind the existing `ENGINE-INTEGRATION` window and its backup, canary, and rollback preconditions. Rollback before integration is a revert of this isolated source commit in its worktree; no live rollback or restart is part of this task.
