# AUD-06 cross-review 1

Reviewer: **Cursor-C** (did not implement) · Implementer: Cursor-B (chat 2) · Branch: `cursor/AUD-06` · Base: `11065ac178de450ca51f930703f776f019dba076` · Head: `bb326a8478f3843916aed965e56de1fff99544e7` · Worktree: `_review-C` @ head, `cursor-AUD-06` for tests

**Verdict: GO**

## Diff scope

`git diff --name-status 11065ac..bb326a8`: new `app/lib/conversation/*`, `app/lib/monitor-conversation-api.mjs` (+ tests), `app/monitor.mjs` (gated hook), `app/owl-brain.mjs` (settings shape). No `app/index.html`, no coordination files.

## Scope table (ruling 18)

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 1 | Store | **done** | `store.mjs` + `store.test.mjs`; append-only `events.jsonl`, atomic `meta.json`; tests use `mkdtemp` under OS tmp |
| 2 | Events | **done** | `events.mjs` + `events.test.mjs` |
| 3 | Service | **done** | `service.mjs` with injectable `wait`; `service.test.mjs` uses scheduler `wait`, no real `setTimeout` in tests |
| 4 | Job execution | **done** | `job-executor.mjs`; wired from service with fake executor in tests |
| 5 | HTTP + SSE | **done** | `monitor-conversation-api.mjs`; `authorizeLocalRequest` via `authorized()` before any handler (`:103-105`); 403 in `monitor-conversation-api.test.mjs` (`:70`); SSE framing/heartbeat in same test |
| 6 | Legacy import | **done** | `import-legacy.mjs` + test; fixture hash unchanged on re-run |
| 7 | Switch default off | **done** | `owl-brain.mjs` `chat: { serviceV2: raw.chat?.serviceV2 === true }`; `monitor.mjs` mounts conv routes only inside `conversationApiEnabled(owlBrain?.settings?.())` — with default off, `git diff` adds no path reachable on existing traffic |

## Ruling 39 evidence (reviewer re-run)

| Check | Result |
|-------|--------|
| Focused conv 5× without `--test-concurrency=1` | runs 1–5: **11/11 pass** each (tap) |
| `pdf-report.test.mjs` ×3 @ head `bb326a8` | **3/3 pass** |
| `pdf-report.test.mjs` ×3 @ base `11065ac` | **3/3 pass** (failure not caused by AUD-06; intermittent full-suite name from READY is green in isolated file) |

## Tests (Node 24)

| Suite | Result |
|-------|--------|
| Focused `lib/conversation/*.test.mjs` + `lib/monitor-conversation-api.test.mjs` | **11/11** ×5 |
| Whole app `@ bb326a8` | **1425 / 1404 / 20 fail / 1 skip** — failing names match `probe-app-0004-fail.txt`; **0 net-new** |

## BLOCKER

None.

## FIX

None.

## BOARD

`VERDICT Cursor-C AUD-06 cursor/AUD-06 bb326a8478f3843916aed965e56de1fff99544e7 GO: gated conv routes; authorizeLocalRequest+403 test; switch default off; injected wait in tests; conv 11/11×5 default concurrency; app 1425/1404/20 fail 0 extra.`