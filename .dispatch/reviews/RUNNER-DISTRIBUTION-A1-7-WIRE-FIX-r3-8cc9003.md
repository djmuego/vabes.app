# RUNNER-DISTRIBUTION-A1-7-WIRE-FIX-r3 review

- Reviewed at: 2026-11-04T01:23:46+07:00 (system local time; UTC 2026-11-03T18:23:46+00:00)
- Candidate: `cursor/LOOP-PROVIDER-LIMIT-WAIT`
- Verified HEAD: `8cc90035d287a476a615120b01df8f94fc61b7c3`
- Scope: regression test only, `app/lib/monitor-provider-limit-wait.test.mjs`
- Verdict: SCOPED GO for the A1-7 regression correction at this exact SHA.

## Evidence

The prior r2 NO-GO required the test to establish that a lane does not start before `wakeAtMs`, starts exactly once at the due instant, consumes the schedule, and cleans temporary directories even on assertion failure. This diff adds calls at `wakeAtMs - 1` and `wakeAtMs`, checks no pre-due start, exactly one due start for lane 1002, empty schedule/reset key after consumption, and wraps both temp directory removals in `try/finally`. `git diff 3d54e83af5c1883cf8844ea9b9ee79cbb93806bc..8cc90035d287a476a615120b01df8f94fc61b7c3 --check` returned clean.

K reported 14/14 focused checks and 160/160 npm checks in READY; not rerun. No runtime, restart, provider, deploy, or integration validation.

## Next bounded task

K: continue the next independent manifest task after exact active-claim/file ownership check. Do not wire or restart from this test-only GO.
