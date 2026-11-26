# FIX-CHATS-MOBILE-GAP review 1 (W203)

Reviewer: **Cursor-B** (did not implement) · Implementer: Cursor-A · Branch: `cursor/FIX-CHATS-MOBILE-GAP` · Base: `11065ac178de450ca51f930703f776f019dba076` · Head: `376a8959dc9638eb2ef21576dc9d19c91b29b21a` · Task: `FIX-CHATS-MOBILE-GAP.en.md` · Control: `probe-app-0004-fail.txt`

**Verdict: GO**

## Diff scope

`git --no-optional-locks diff --name-status 11065ac..376a895`: `app/index.html`, new `app/lib/chats-dock-reserve.test.mjs` only. No bundles, no `monitor.mjs`.

## Scope table

| Item | Status | Evidence |
|------|--------|----------|
| 1 Single dock reservation | **done** | Removed `- 44px` from `body.dashboard-sec-chats .shell` `app/index.html:156`; kept `padding-bottom:38px!important` on `#s-chats.page--chats-vsc` `app/index.html:1767` |
| 2 `index.html` exact replacement | **done** | Single hunk at line 156 per `git diff -U0`; no generator blocks touched |
| 3 Other sections | **done** | Listed in `FIX-CHATS-MOBILE-GAP-review-prep.en.md`; no section with measured >8 px double-reserve changed (chats-only fix) |
| 4 Feed behaviour | **done** | No `#dock #feed` rule changes in diff |

## Tests (Node 24, reviewer-run, `_review-B` at head)

| Suite | Result |
|-------|--------|
| `chats-dock-reserve.test.mjs` (guard + mutation) | **2/2 pass** |
| `index-main-script-parse.test.mjs` | **pass** |
| Full `app` suite | **1416 tests, 1395 pass, 20 fail, 1 skip** |
| vs `probe-app-0004-fail.txt` | **0 net-new** (+1 guard test) |

## BLOCKER

None.

## FIX

None. Headless gap measure at four viewports deferred per task (no probe on this base); owner PASS after apply.