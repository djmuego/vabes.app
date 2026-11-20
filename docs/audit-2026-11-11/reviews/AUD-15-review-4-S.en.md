# AUD-15 review 4 — Lane-S (short form)

Head `da0e5b1f51a9830255e95b9d47e5b7f6de3f8da6` (`cursor/AUD-15`), base `1e7ab83…`. Reviewed in `.worktrees/_review-B`, HEAD verified. Against review 3.

| Review-3 item | Where | Result |
|---|---|---|
| BLOCKER 1 lanes cache ignores time and liveness | `app/lib/monitor-lane-section-signature.mjs` (mtimes + `alive(pid)` + 15 s bucket); wired in `app/monitor.mjs` for `lanes`, `events`, `tokensSummary` | Product code closed |
| BLOCKER 1 required tests | `monitor-lane-section-signature.test.mjs`: now advances 76 min, liveness flip | Helper tested; **the wiring in monitor.mjs is not** (B1 below) |
| FIX 1 pin legacy key set with the real slice builders | `monitor-status-transport.test.mjs` | **Not met** (B2 below) |
| FIX 2 stream guard | `STATUS_STREAM_STALE_GUARD_MS = 5000-250` in `monitor.mjs` | Closed (minor, no test; acceptable) |

## BLOCKER B1 — the fix of review-3 B1 is not protected by any test

Mutation M1: in `app/monitor.mjs` restore the `lanes` slice to `signature: () => laneInputsSignature()` (exactly the reviewed defect). Result: `monitor-lane-section-signature.test.mjs` + `monitor-status-transport.test.mjs` 22/22 pass — the mutation survives. The new tests call the pure helper only; the third test ("dropping the time bucket…") compares strings it builds itself and cannot fail on product code. Nothing proves that the `lanes`, `events` and `tokensSummary` slices use the helper.

Fix: add a test that drives the real slice path of `statusSectioned`, or at least a source-wire test (like the one accepted for N15): read `app/monitor.mjs` and assert that the `lanes` and `events` slices call `laneSectionSignature(now)` and that no `lanes`/`events` signature uses bare `laneInputsSignature()`. Prove it: M1 must fail it. Delete or rewrite the third helper test (it asserts a tautology).

## BLOCKER B2 — the legacy key test still does not use the real builders

Review-3 FIX 1 asked for the full `/api/status` body "with the real slice builders". The new test builds `createIncrementalSectionedStatus` with hand-written `build()` stubs that return exactly the expected keys, then compares them with the hand-written list: it passes whatever `monitor.mjs` returns, so a missing legacy key in the real slices would still pass. The pinned list itself is plausible (`restartPending` comes from `monitor-restart-gate.mjs` on the base too).

Fix: pin the keys of the real thing — either export the slice map from monitor (or a factory taking the dependencies) and test it, or assert in a source-level test that each pinned key is produced by a `build()` in `monitor.mjs` (`lanes`, `power`, `caps`, `guard`, `feed`, `releasesToday`, …). Mutation to prove it: remove `power` from the `lanes` build return in `monitor.mjs`; the test must fail.

## Tests

Whole app suite in the machine slot, Node 24, at the head: 1595 tests, 1591 pass, 0 fail, 4 skip; control list empty, 0 net-new. TAP: `docs/audit-2026-11-11/evidence/AUD-15-review-4-app.tap`. Focused two files 22/22 (also under M1). Worktree restored after the mutation.

VERDICT: NO-GO — B1 (M1 survives: wiring untested) and B2 (legacy keys not pinned against real builders). Product code is otherwise correct; test-only rework.
