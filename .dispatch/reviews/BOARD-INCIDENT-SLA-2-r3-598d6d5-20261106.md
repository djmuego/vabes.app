# Review: BOARD-INCIDENT-SLA-2-r3

- Verdict: SCOPED GO for the R2 RESTART checkpoint correction at exact READY SHA `598d6d58c63129632a920949c6ed1688d49c7c21`. Full branch acceptance remains blocked while the test suite is red.
- Reviewed at: 2026-11-06T02:57:10+07:00 (2026-11-05T19:57:10Z).
- Candidate: `cursor/BOARD-INCIDENT-SLA-2-LOOPS-MAIN` in `D:\project\vabes.app\.worktrees\cursor-BOARD-INCIDENT-SLA-2-LOOPS-MAIN`. HEAD matched the review queue SHA and the worktree was clean after verification.
- Scope: `recordRestartCheckpoint()` persists a per-lane result checkpoint and clears the prior hold identity; `restartFlagsTick()` records it on the stopped-lane RESTART path; `resolveGuardBurstFromMonitor()` filters the history by that checkpoint before running the repeat detector.

## Evidence

- `node --test app/lib/guard-seen-persist.test.mjs app/lib/monitor-guard-seen.test.mjs`: 10/10 passed, including persisted checkpoint, stale-tail suppression, and new post-checkpoint repeat detection.
- `node --check app/monitor.mjs`: passed.
- `git diff --check 598d6d58c63129632a920949c6ed1688d49c7c21^ 598d6d58c63129632a920949c6ed1688d49c7c21`: passed.
- Full `npm test`: 142/144 passed. Two tests fail in `app/provider-limit-integration.test.mjs` (`confirmed quota replaces false launch/guard errors but preserves duplicate protection`; `real launch failures and expired quota remain real failures; daily cap remains separate`). Both fail before their assertions because the test VM context lacks the imported `resolveLoopParkedFromMonitor` binding used by `laneStatus()`. The failing test file is unchanged in this candidate. Keep integration gated until the full suite is green.
- Source-only review. No server/runtime restart, provider call, or deployment was performed.

## Decision boundary

The previously identified stale-tail defect is addressed for this slice: results at or before the persisted RESTART checkpoint are excluded, while a fresh matching tail still reaches AUTO-STOP. This verdict does not certify runtime activation or the full branch while the two suite failures remain.

## Next bounded task for K

After an exact file-claim check, provide the missing `resolveLoopParkedFromMonitor` dependency in the `app/provider-limit-integration.test.mjs` VM harness (or an equivalent explicit stub), then rerun `npm test` to a green result. Keep quota-classification behavior unchanged in this fix; no provider calls, runtime start, or restart.
