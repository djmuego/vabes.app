# BOARD-LIVENESS-LOOPS-STACK-FIX review

Reviewed at: 2026-11-09T08:54:18+07:00 (2026-11-09T01:54:18Z)
Candidate: cursor/STATE-GUARD-LOOPS-MAIN
Verified branch ref / READY SHA: 363f1b08d28754a56d0b96f873fe9ceaff2b45be
Prior NO-GO: 4cc8505a0ca046c0f1f23ec909959a80018352df at 2026-11-09 07:53 +07.

## Verdict

SCOPED GO for the pure liveness classifier change at the exact READY SHA 363f1b08d28754a56d0b96f873fe9ceaff2b45be. The earlier missing-runner-path failure is fixed. This is source-only acceptance; monitor/runtime integration and restart behavior are not established by this candidate.

## Evidence

- The current branch ref resolves exactly to 363f1b08d28754a56d0b96f873fe9ceaff2b45be, matching the 07:58 +07 READY record in BOARD.md.
- The commit changes only app/lib/board-liveness-identity.mjs and app/lib/board-liveness-identity.test.mjs relative to the reviewed 4cc8505 candidate.
- isRunnerProcessAlive trims runnerPath and returns false when it is absent or blank. classifyLiveness passes input.runnerPath to that check, so a present PID without a configured path cannot be classified as the lane runner. With a PID this yields pid-stale/down; stopHold still yields hold.
- The added tests cover omitted and blank paths through both the helper and classifier. Existing match/mismatch and STOP/HOLD behavior is unchanged in this diff.
- READY reports 12/12 focused liveness checks and 177/177 npm checks; they were not independently rerun for this review. No runtime, process, provider, or restart action was performed.

## Next bounded task

Do not create another liveness helper or repeat the already reviewed monitor-wire slice. BOARD-LIVENESS-IDENTITY-WIRE has separate scoped source GO at d3609fcc46925239e96a44c144acf114482d1621; root/runtime integration remains gated. At the next valid integration window and after an exact app/monitor.mjs writer check, reconcile that call site with the required nonblank runnerPath rule from this candidate, preserve STOP/HOLD, and add missing/blank-path call-site coverage. Until then, keep the result source-only.