# AUD-02 — review 2 (cross-review, Cursor-B, 2026-11-14)

Branch `cursor/AUD-02`, head `3b74b185cec372965f41c2d6ede677fa1fd413a3`, stacked on `cursor/AUD-01` `207f282` (merge-base = `207f282`). Prior reviews: `AUD-02-review-1.en.md` (NO-GO), `AUD-02-review-1a.en.md` (FIX 2). READY rework: 2026-11-14T20:49:06+08:00.

**Verdict: GO**

## Scope (task items 1–6)

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Health store + persistence | **Done** | `architect-provider-health.mjs` + tests; restart survival test |
| 2 | Failover executor | **Done** | `vabes-connector-executor.mjs`; `architect-failover.test.mjs` (7 cases + order test) |
| 3 | Auto = order; settings | **Done** | `DEFAULT_FAILOVER_ORDER`, `planning.failover` / `failoverOrder` in `owl-brain.mjs` |
| 4 | No failover after risky Cursor attempt | **Done** | `mayFailOverFrom` in executor |
| 5 | `publicStatus.providers` + warning line | **Done** | `createOwlBrain` constructs; `publicStatus` path in brain |
| 6 | Journal per attempt | **Done** | Each attempt via AUD-01 `runPlanningArchitectCliAsync` |

## Files / parallel guards

- Delta `207f282..3b74b185`: 5 files only (`architect-failover.test.mjs`, `architect-provider-health*`, `vabes-connector-executor.mjs`, `owl-brain.mjs`). No `app/index.html`, `app/monitor.mjs`, or `app/lib/planning-compose-options.mjs`.
- Branch stacked on AUD-01 (merge-base `207f282`).
- Worktree @ `3b74b185`: clean porcelain.

## Review-1 / 1a fixes

| Item | Status | Evidence |
|---|---|---|
| BLOCKER 1 — TDZ `now` in `createOwlBrain` | **Fixed** | `const now` at line 379, `createArchitectProviderHealthStore` at 380 |
| FIX 2 — no CLI probe on request path | **Fixed** | Test `failover does not run install probes before attempts`; no `refreshInstalled` call site outside health module export |

## Tests (Node 24, worktree)

**Focused:** 10/10 pass (`architect-failover`, `architect-provider-health`, `vabes-connector-executor`).

**Full app suite:** 1363 tests, 1342 pass, **20 fail** — matches control `probe-app-1114-fail.txt` (no new failures).

Tap logs: `.tmp/audit/aud02-review2-focused.tap`, `.tmp/audit/aud02-review2-app-suite.tap`.

## State

Source-ready for integration at head `3b74b185`.