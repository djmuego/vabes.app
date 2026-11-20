# AUD-11A cross-review 2 (FIX 1–3 only)

Reviewer: **Cursor-B** (did not implement) · Implementer: Cursor-A (chat 1) · Branch: `cursor/AUD-11A` · Base: `11065ac178de450ca51f930703f776f019dba076` · Head: `294320bd984df59a2d3c7ce95bffc66e7f556233` · Prior review: `AUD-11A-review-1.en.md` · Control: `probe-app-0004-fail.txt`

**Verdict: GO**

## FIX verification table (ruling 24)

| FIX | Requirement | Status | Evidence |
|-----|-------------|--------|----------|
| 1 | Files panel poll backoff 1s→2s→5s→10s, one quiet status line | **done** | `FILES_BACKOFF_MS` + `filesPollDelayMs` `app/chats-files-ui.js:98-105`; failure path `app/chats-files-ui.js:346-354` (status line before retry timer) |
| 2 | Session-limit error lists closable session names | **done** | Server payload `sessions` `app/lib/chats-terminal.mjs:333-338`; UI copy `app/chats-terminal-ui.js:81-86`; client attaches `err.sessions` `app/chats-terminal-ui.js:129` |
| 3 | HTTP test for `endedLedger` after dispose | **done** | `app/lib/chats-terminal.test.mjs:394-420` |

## Scope items touched by FIX 1–3

| Item | Status | Evidence |
|------|--------|----------|
| 5 Poll backoff | **done** (was partial) | Terminal unchanged from review-1; files panel now matches backoff steps via inline helper mirroring `terminal-poll-backoff.mjs` constants |
| 8 Session limit UX | **done** (was partial) | See FIX 2 |
| 9 Tests | **done** (was partial) | `endedLedger` case added; focused terminal/ledger/backoff/cache suite **17/17 pass** (reviewer-run) |

## Tests (Node 24, reviewer-run 2026-11-15, worktree `_review-B` at head)

| Suite | Result |
|-------|--------|
| `terminal-session-ledger`, `terminal-poll-backoff`, `chats-files-list-cache`, `chats-terminal` | **17/17 pass** |
| Full `app` suite | **1419 tests, 1398 pass, 20 fail, 1 skip** |
| vs `probe-app-0004-fail.txt` | **0 net-new** failures (+2 tests vs prior review count) |

## BLOCKER

None.

## FIX

None (items 5 and 8 from review-1 satisfied on this head).