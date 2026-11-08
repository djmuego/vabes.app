# Review: RUNNER-DISTRIBUTION-A1-7-WIRE-FIX-r2

- Reviewed: 2026-11-04T00:46:35+07:00 (Asia/Bangkok); 2026-11-03T17:46:35Z (UTC)
- Verified READY branch: `cursor/LOOP-PROVIDER-LIMIT-WAIT`
- Verified HEAD: `3d54e83af5c1883cf8844ea9b9ee79cbb93806bc`
- Scope: read-only inspection of exact commit delta and acceptance against the prior review. No tests rerun; no runtime, restart, provider, or process actions.

## Verdict

**NO-GO at `3d54e83af5c1883cf8844ea9b9ee79cbb93806bc`.** The only commit delta adds a cross-poll regression. It confirms that the second lane remains scheduled after the initial poll and a poll at +45 seconds, but it never polls immediately before `wakeAtMs` or at the due time. Thus it does not establish either required behavior: no start before due, and exactly one start at due. It also removes both temporary directories only on the success path; an assertion failure leaks them, contrary to the requested `finally` cleanup.

This is a new SHA and a new candidate review. The finding is specific to the acceptance requested after the prior NO-GO; no old verdict is being repeated for an unchanged commit.

## Bounded next task for K

Extend this same temp-directory regression through two further production ticks: at `wakeAtMs - 1` assert no lane starts and schedule remains pending; at `wakeAtMs` assert exactly one start of the remaining lane and that the schedule is consumed. Track starts explicitly. Put both temp-directory removals in `try/finally`. Keep STOP/HOLD/cap behavior and the existing identity/reset-key assertions unchanged. Submit a newer READY SHA. No runtime/restart claim.

## Evidence and limits

`git rev-parse HEAD` matched the READY SHA. `git show --stat` confirms the commit changes only `app/lib/monitor-provider-limit-wait.test.mjs`; inspected the full test delta. K's READY line reports 14/14 focused and npm 160/160, not independently rerun here.
