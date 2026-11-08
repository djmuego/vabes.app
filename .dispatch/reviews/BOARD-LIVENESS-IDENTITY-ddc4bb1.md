# BOARD-LIVENESS-IDENTITY review ddc4bb1

Reviewed commit: `ddc4bb18c3a04fb9152591d3565d830cc7a321a4` (verified worktree HEAD).

Verdict: scoped GO for the pure liveness classifier slice. The prior defect is corrected: a nonzero stale PID with no matching live runner returns `down` / `pid-stale`; no PID remains `stopped` / `no-pid`; explicit STOP/HOLD remains `hold`. The duplicate-refused incident path retains a live runner as non-stopped and exposes a warning/reason. Scope remains unwired; no monitor integration, runtime, restart, or deployment acceptance.

Evidence: static inspection of `app/lib/board-liveness-identity.mjs` and the changed fixtures in `app/lib/board-liveness-identity.test.mjs`. READY reports 10/10 focused and 156/156 suite checks; not independently rerun in this review.

Next bounded task for K: wire `classifyLiveness` into `laneStatus` in a separately claimed slice, preserving STOP/HOLD and existing guard semantics; add adapter-level tests for live matching runner + duplicate-refused tail, stale PID, no PID, and runner-path mismatch. Do not restart without the existing gate.
