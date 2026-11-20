# AUD-09A review 3 — Lane-S (STRONG, short form)

Head `1edbbd3c58e3c13dd2262ca319577e9cd488f671` (one commit on `a2c0ac1`; the diff touches only `app/lib/monitor-chat-external-open-api.test.mjs`), base `9656e3b0d1d6b4a1076dff0792d9c5568ed99b30`. Reviewed 2026-11-18 in `.worktrees\_review-B` (HEAD checked with `rev-parse`; worktree clean apart from an untracked `.tmp-annotate-suite.tap` that predates this review).

**VERDICT: GO** — both defects of review 2 are closed; the product code is unchanged since review 2 (only the test file differs), so the quote, terminal-release and builder results of reviews 1–2 stand.

## Review-2 items

| Item | State | Where |
|---|---|---|
| Defect 1 BLOCKER: token / Host / origin tests did not reach their checks | closed. All three 403 requests now carry `x-vabes-owner-action: external-open` and a valid body, so the 403 can only come from the check under test | test `external-open route auth, binding and copy target`, lines 82–107; checks at `monitor-chat-external-open-api.mjs:54,58,63` |
| Defect 2 FIX: race re-check after `resolveCli` untested | closed. New test `external-open rejects open race after resolveCli await`: `resolveCli` registers the identity during the await; asserts 409 `already-open-outside` and zero `createShellSession` calls | test lines 202–262; re-check at `monitor-chat-external-open-api.mjs:124` |

## Mutations (focused file `monitor-chat-external-open-api.test.mjs`, own worktree, each reverted; `git status` clean after)

| Mutation | Result |
|---|---|
| base | 3 pass / 0 fail |
| `chatRequestAuthorized(...)` check forced off (owner header left on) | caught — test 1 fails |
| owner-header check forced off | caught — test 1 fails |
| second `isBusy/isOpen` check after the await forced off | caught — the new race test fails |
| route-level `LOCAL_ORIGIN_RX` check forced off | survives — see note |

Note (non-blocking): the route-level origin check is a second layer. `authorizeLocalRequest` (`local-request-auth.mjs:36`) already refuses a foreign origin, so the foreign-origin test still gets its 403 with the route check off; the origin 403 is held (forcing `chatRequestAuthorized` off fails test 1), but the redundant route regex cannot be pinned separately, because the authorizer's allowed set is a subset of what the regex accepts. This is an equivalent-in-effect mutant, not an untested path.

## Suite

`cd app; node --test --test-reporter=tap` at `1edbbd3` in the machine slot (`vabes-s`, released): 1599 tests, 1595 pass, 0 fail, 4 skip. Failing names: none. Control list `probe-app-2200-fail.txt` is empty, so 0 net-new. Output: `.worktrees\_review-B\.tmp\audit\s-09A-r3.tap`.

## Other checks

No real `claude` call in any test (injected `resolveCli`, fake terminal); no forbidden flag in any builder output (unchanged since review 2); the page still sends no path and no command text; no coordination file in the diff.

Owner-present after apply (deferred, not a blocker): the live Claude terminal smoke (open a bound architect chat in Claude Code; a second open is refused; closing the terminal frees the chat).

VERDICT: GO
