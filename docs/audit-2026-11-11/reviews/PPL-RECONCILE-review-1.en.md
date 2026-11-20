# PPL-RECONCILE review 1

Reviewer: **Cursor-B** · Branch: `cursor/PPL-RECONCILE` · Head: `91cc145fdf2a290360845334e7167db7e8707281` · Base: `11065ac178de450ca51f930703f776f019dba076` · Worktree: `_review-B` (detached at head)

**Verdict: GO** — Slice 0 reconciles `VABES_PROJECT_PLAN_LAUNCH` sources to the live embed; parity test is real; `app/index.html` untouched.

## Scope (plan slice 0)

| Item | Status | Evidence |
| --- | --- | --- |
| Sources match embedded block byte-for-byte via generator on a temp copy | done | `app/lib/project-plan-launch-embed-parity.test.mjs:15-40` copies to `.tmp/ppl-reconcile`, swaps `app/index.html` only for `execFileSync` build, restores in `finally`; `assert.equal(rebuilt, embed)` |
| `app/index.html` not in branch diff | done | `git diff --name-status 11065ac..91cc145` → only `project-plan-launch.mjs` + new parity test |
| Parity test fails on source mutation | done | Mutated `ratable: role === 'assistant'` → `assistantX` at `project-plan-launch.mjs:2556`; parity test failed; `git checkout --` restore |
| Functions reconciled from embed-drift report | done | See list below |
| Focused + app suite (inside `app\`, ruling 29) | done | Parity + `project-plan-launch.test.mjs` 26/26; full suite 1415 tests, 1394 pass, 20 fail, 1 skip (= `probe-app-0004-fail.txt` names, +1 parity test, 0 extra failures) |

## Functions taken from embedded copy or aligned to live embed (`embed-drift-1114.en.md`)

1. `renderProjectAlertsPanel` — `project-plan-launch.mjs:866-895` (guard copy and box markup from embed)
2. `renderPlanningMessageBlockHTML` — `:2551-2568` (`ratable` on assistant rows matches embed)
3. `renderPlanningChatsComposeOverflowHTML` — `:2571-2585` (orchestrator menu item removed to match embed)
4. `renderPlanningComposeActionsHTML` — `:2588-2606` (mic/dictate attributes match embed)
5. `renderPlanningComposeBarHTML` — `:2625+` (compose tool order matches embed)
6. `renderPlanningPanel` — `:2725+` (thread id / rail / companion naming aligned to embed)

Imports added for panel alignment: `PROJECT_ARCHITECT_THREAD_ID`, `projectPlanningArchitectNickname` — `project-plan-launch.mjs:20-27`.

## Tests

- Focused: 26/26 pass (includes parity)
- App suite from `cd app`: 1415 / 20 fail / 1 skip; failure names match `probe-app-0004-fail.txt`

## BOARD

`VERDICT Cursor-B PPL-RECONCILE cursor/PPL-RECONCILE 91cc145fdf2a290360845334e7167db7e8707281 GO: slice 0 byte parity on temp index, index.html unchanged, drift functions reconciled, app 1415/20 fail = probe-0004.`