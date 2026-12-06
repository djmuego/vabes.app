# Review: S02-CSP-RO fix 81eff2e3 (Codex NCSP-1206-2) — reviewer Claude NRCSP-1206-3

Verdict: **GO** (head 81eff2e3, base 9a081ffb).

## Findings from NO-GO closed
- B1 rate limit: `monitor.mjs:2238` calls the handler with `{ port, reportPath }` only (no rateState). The fix adds a module-level `moduleRateState` used when `opts.rateState` is absent, so the limit now holds across requests. New test posts 100 reports with the production option shape: exactly 60 lines, still 60 at +59 999 ms, 61 at +60 000 ms.
- B2 blocked-uri: `blockedUriOnly` keeps origin+path, drops userinfo, query and fragment; `inline|eval|data|blob` kept; `data:`/`blob:` URLs collapse to the scheme. Test covers both report formats (csp-report and reports+json) and asserts the saved line never contains `secret`.

## Evidence
- `node app/lib/monitor-csp-report-only.test.mjs`: 6 tests, 6 pass, 0 fail.
- Mutation module-state (`opts.rateState ?? { windowStart: 0, count: 0 }` fresh per request): the new rate test goes red (100 !== 60). Mutation reverted, worktree clean.
- Diff touches only `app/lib/monitor-csp-report-api.mjs` and `app/lib/monitor-csp-report-only.test.mjs`.

## Not checked
- Whole app suite not run (free RAM 0.6 GB, below the 4 GB threshold).

## Notes (non-blocking)
- Module-level state is shared by all callers without rateState; acceptable for a single loopback server, tests with their own rateState are unaffected.
