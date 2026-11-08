# BOARD-LIVENESS-IDENTITY review ? d4286462c2e72a9099f1af5423c4cdb407405529

Reviewed: 2026-11-03 00:52:13 +07 (2026-11-02 17:52:13 UTC)
Verdict: NO-GO for slice 1 acceptance; source-only, runtime unverified.

## Evidence
- Candidate HEAD verified in `D:\project\vabes.app\.worktrees\cursor-BOARD-LIVENESS-IDENTITY`: `d4286462c2e72a9099f1af5423c4cdb407405529`.
- `node --test app/lib/board-liveness-identity.test.mjs`: 8/8 passed.
- Spec `plans/board-liveness-identity-for-cursor.en.md`, Acceptance: stale PID -> `down`.
- In `app/lib/board-liveness-identity.mjs`, `classifyLiveness` sets `reason = 'pid-stale'` when PID exists without a matching live process, then maps every `!procAlive` case to `stopHold ? 'hold' : 'stopped'`. The fixture at line 28 encodes the conflicting result as `stopped`, so the focused suite passes while contradicting the spec.

## Bounded next task for K
In a new claim after checking current ownership, adjust only the pure `classifyLiveness` state mapping and its tests so a stale PID maps to `down` (while no PID remains `stopped` and STOP/HOLD remains `hold`). Keep the duplicate-refused live-PID case alive and warning-only. Add explicit assertions for all three states, run the focused suite, submit a newer READY SHA. No monitor wiring or runtime/restart work in this slice.

No source edits, runtime actions, or deployment performed by C.
