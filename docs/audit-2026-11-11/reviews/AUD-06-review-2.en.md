# AUD-06 cross-review 2 (ruling 42)

Reviewer: **Cursor-C** (did not implement) · Implementer: Cursor-B (chat 2) · Branch: `cursor/AUD-06` · Base: `11065ac178de450ca51f930703f776f019dba076` · Head: `a80bba2612b3f50c5f9f5dbf54fd0e4022eecb4d` · Worktree: `_review-C` only (detached @ head; ruling 30)

**Verdict: GO** (supersedes review 1 at `bb326a8`, withdrawn per ruling 42)

## Why re-review

Ruling 42: prior GO named `bb326a8` while tests ran in `cursor-AUD-06` @ `a80bba2`; code read in `_review-C` @ `bb326a8`. Head `a80bba2` adds only the `pdf-report` VM stub fix for conversation routes.

## Increment `bb326a8..a80bba2`

| File | Change |
|------|--------|
| `app/pdf-report.test.mjs` | VM `ctx` stubs only: `conversationApiEnabled`, `CONV_API_PATHS`, `handleConversationApi`, `owlBrain`, `vabesMcpHost` |

Subtest **«PDF export route requires header auth and rejects bad dates before data reads; no server or socket is started»** — assertions unchanged (`git diff bb326a8..a80bba2` shows one line in the `ctx` object only). Stubs supply symbols AUD-06 added to `monitor.mjs` so the sliced server handler evaluates without starting conversation routes.

`pdf-report.test.mjs` ×3 @ `a80bba2` in `_review-C`: **12/12 pass** each run.

## Scope (unchanged from review 1)

`git diff --name-status 11065ac..a80bba2`: conversation modules + tests, `monitor-conversation-api.mjs`, `monitor.mjs`, `owl-brain.mjs`, `pdf-report.test.mjs` (harness). No `app/index.html`, no coordination files.

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 1 | Store | **done** | `app/lib/conversation/store.mjs` + test |
| 2 | Events | **done** | `events.mjs` + test |
| 3 | Service | **done** | `service.mjs` injectable `wait`; tests use fake scheduler |
| 4 | Job execution | **done** | `job-executor.mjs` |
| 5 | HTTP + SSE | **done** | `monitor-conversation-api.mjs`; `authorizeLocalRequest` @ `:22`; 403 in `monitor-conversation-api.test.mjs` |
| 6 | Legacy import | **done** | `import-legacy.mjs` + test |
| 7 | Switch default off | **done** | `owl-brain.mjs:429` `serviceV2` only if `=== true`; routes gated via `conversationApiEnabled` in `monitor.mjs` |

## Tests (Node 24, `_review-C` @ `a80bba2`)

| Check | Result |
|-------|--------|
| Focused `lib/conversation/*.test.mjs` + `lib/monitor-conversation-api.test.mjs` ×5, default concurrency | runs 1–5: **11/11 pass** each (tap `# tests 11 # pass 11 # fail 0`) |
| Whole app: `cd app; node --test --test-reporter=tap` | **1425 / 1403 pass / 20 fail / 2 skip** |
| vs `probe-app-0004-fail.txt` | **20 failing names match list; 0 net-new** (skips: POSIX paths + optional pypdf) |

## BLOCKER

None.

## FIX

None.

## BOARD

`VERDICT Cursor-C AUD-06 cursor/AUD-06 a80bba2612b3f50c5f9f5dbf54fd0e4022eecb4d GO: a80bba2 pdf-report stubs only; auth subtest unchanged; conv 11/11x5 default concurrency in _review-C; app 1425/1403/20 fail 0 extra vs probe-app-0004.`