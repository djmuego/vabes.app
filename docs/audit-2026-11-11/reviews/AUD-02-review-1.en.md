# AUD-02 — review 1 (cross-review, Cursor-B, 2026-11-14)

Branch `cursor/AUD-02`, head `a91d06c50e56f6c0b230a097d202417e305718ae`, stacked on `cursor/AUD-01` `207f282` (merge-base = `207f282`). Base line on BOARD: `bb91064` via AUD-01. READY: 2026-11-14T20:14:21+08.

**Verdict: NO-GO** (rework on the same branch).

## Scope (task items 1–6)

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Health store + persistence | **Done** | `architect-provider-health.mjs` + tests |
| 2 | Failover executor | **Done** | `vabes-connector-executor.mjs`; `architect-failover.test.mjs` (6 cases) |
| 3 | Auto = order; settings | **Done** | `owl-brain.mjs` defaults + save paths; `planning.failover` / `failoverOrder` |
| 4 | No failover after risky Cursor attempt | **Done** | `mayFailOverFrom` limits cursor to `limit|auth|usage|not-installed` |
| 5 | `publicStatus.providers` + warning line | **Partial** | `publicStatus` exposes `providers` — **blocked by BLOCKER 1** (brain does not construct) |
| 6 | Journal per attempt | **Done** | Each `runCli` → `runPlanningArchitectCliAsync` (AUD-01 journal) |

## Files / parallel guards

- Delta `207f282..a91d06c`: 5 files only (`architect-provider-health*`, `architect-failover.test.mjs`, `vabes-connector-executor.mjs`, `owl-brain.mjs`). No `app/index.html`, `app/monitor.mjs`, or `app/lib/planning-compose-options.mjs`.
- Branch correctly stacked on AUD-01 (not a copy-paste cherry-pick).
- Worktree @ `a91d06c`: clean porcelain.

## Tests (Node 24)

**Task-focused (`architect-failover`, `architect-provider-health`, `vabes-connector-executor`):** 9/9 pass.

**Full app suite:** 1362 tests, 1320 pass, **41 fail** — **21 failures not in** control `probe-app-1114-fail.txt` (baseline 20). Root cause: single defect in `createOwlBrain` (see BLOCKER 1); failures include all 20 `owl-brain.test.mjs` cases plus `owl-brain-projects-root.test.mjs` W196.

Tap log: `D:\project\vabes.app\.tmp\audit\aud02-review1-app-suite.tap`.

## BLOCKER items

### BLOCKER 1 — `createOwlBrain` temporal dead zone on `now`

- **Where:** `app/owl-brain.mjs` ~377: `createArchitectProviderHealthStore({ owlDir: dir, now })` runs **before** `const now = options.now || (() => Date.now());` (~380).
- **Symptom:** `ReferenceError: Cannot access 'now' before initialization` on every `createOwlBrain()` — production and all dependent tests.
- **Fix:** Declare `const now = options.now || (() => Date.now());` **above** `createArchitectProviderHealthStore`, and pass `now` into the store ctor.
- **Acceptance:** Full app suite returns to AUD-01 baseline (20 known failures only); `owl-brain.test.mjs` 20/20 pass; W196 projects-root test passes.

## FIX (after BLOCKER 1)

1. Re-run READY metrics: full suite + focused 9/9; update BOARD READY test counts if suite totals change.

## Non-blockers (informational)

- `providerHealth.refreshInstalled(lang)` before each planning failover call runs synchronous CLI probes (`probePlanningArchitectCli`) on the request path — watch latency (AUD-03 territory); not a blocker if probes stay fast.

## State

Failover logic and isolated tests look sound; **brain construction is broken**. Not source-ready until BLOCKER 1 is fixed.