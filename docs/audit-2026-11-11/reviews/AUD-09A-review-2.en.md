# AUD-09A review 2 — Lane-S (STRONG, short form)

Head `a2c0ac14dc4ac8966c830a329f833c304e18b690` (one commit on `5dc9ab5`; range-diff has no counterpart, it is a new commit), base `9656e3b0d1d6b4a1076dff0792d9c5568ed99b30`. Reviewed 2026-11-18 in `.worktrees\_review-B` (HEAD checked with `rev-parse`).

**VERDICT: NO-GO** — review-1 BLOCKER 1 is closed; BLOCKER 2 is closed only in part: the token and origin checks of the route are still not held by any test (same defect, same cause as named in review 1).

## Review-1 items

| Item | State | Where |
|---|---|---|
| BLOCKER 1 typographic quotes + newline | closed; mutation (ASCII-only class) fails a test, newline refusal off fails a test | `chat-external-session.mjs:9-17`, tests in `chat-external-session.test.mjs` |
| BLOCKER 2a terminal end releases | closed; `close` no longer calling `onSessionClose` fails 1 test, shell-exit release off fails 2 | `chats-terminal.mjs:154,201`, test in `chats-terminal.test.mjs` |
| BLOCKER 2b route release + lookup cases | closed (route release test, legacy/corrupt lookup test run green) | `monitor-chat-external-open-api.test.mjs`, `claude-chat-session.test.mjs` |
| **BLOCKER 2c token / Host / origin 403** | **NOT closed** (see below) | `monitor-chat-external-open-api.test.mjs:82-91` |
| FIX 1 folder = env value | closed; dropping `cwd: folder` fails a test | route `cwd: folder`, `chats-terminal.mjs createShellSession` |
| FIX 2 race after `await resolveCli` | code fixed (second `isBusy/isOpen` check, L125); **no test** — mutation survives | route L125 |
| FIX 3 journal after success / ok:false on failure | closed in code | route |
| FIX 4 `closeShellSession` caller | closed (the `close` action uses it) | `chats-terminal.mjs:406` |

## Tests run (own worktree, head verified)

- Whole app suite on Node 24 in the machine slot: 1598 tests, 1594 pass, 0 fail, 4 skip; failing names empty = 0 net-new vs control `5f97c9c` (empty). Output `.tmp\audit\suite-09a-r2.tap` in the review worktree.
- Focused four files: 26/26.

## Mutations (reverted with `git checkout -- app`; status clean afterwards)

| Mutation | Result |
|---|---|
| quote class back to ASCII `'` only | caught |
| newline refusal off | caught |
| `close()` no longer calls `onSessionClose` | caught |
| shell-exit `onSessionClose` off | caught |
| `cwd: folder` dropped | caught |
| **`chatRequestAuthorized` (token + Host) replaced by `false`** | **survives** |
| **origin check (`LOCAL_ORIGIN_RX`) off** | **survives** |
| second `isBusy/isOpen` check after the await off | survives (FIX level) |
| token check AND owner-header check both off | caught |

Cause: the three 403 requests at test lines 82–91 (empty token, foreign Host, foreign origin) are sent without the `x-vabes-owner-action` header, so the owner-header check answers 403 first and the checks under test are never reached. They only fail together with the owner-header check — the exact defect of review 1.

## Remaining defects (all of them)

1. **BLOCKER — token / Host / origin tests do not reach their checks.** In `monitor-chat-external-open-api.test.mjs` lines 82–90 add `'x-vabes-owner-action': 'external-open'` (the value of `OWNER_HEADER`) to the headers of the empty-token, foreign-Host and foreign-origin requests, and a valid body, so that the 403 can only come from the check under test. Acceptance: mutating `chatRequestAuthorized(...)` to `false` and the origin test to `false` each fails a test, with the owner-header check left on.
2. **FIX — race re-check untested.** Add a route test with a `resolveCli` that registers the identity (or makes the bridge busy) during the await, asserting 409 and no `createShellSession` call. Acceptance: the second check set to `false` fails the test.

No other defect: no real `claude` call, no forbidden flag in any output, the page sends no path and no command text, diff touches only the seven task files, no coordination file.

VERDICT: NO-GO
