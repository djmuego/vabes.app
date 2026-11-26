# AUD-04B cross-review 1

Reviewer: **Cursor-B** (did not implement) · Implementer: Cursor-A (chat 1) · Branch: `cursor/AUD-04B` · Base: `11065ac178de450ca51f930703f776f019dba076` · Head: `297a65025486b69553347c11eeda8bfe8b393b22` · Task: `AUD-04B-runtime-page-side.en.md` · Control: `probe-app-0004-fail.txt`

**Verdict: GO**

## Diff scope

`git --no-optional-locks diff --name-status 11065ac..297a650`: `app/index.html`, `app/lib/page-session-token.mjs` (+test), `app/lib/page-reload-policy.mjs` (+test), `app/lib/page-runtime-browser.mjs`, `tools/build-page-runtime-helpers.mjs`, `app/lib/index-main-script-parse.test.mjs`. No coordination files or lane runners.

`app/index.html` (`git diff -U0`): 5 hunks — runtime bar CSS (~331), `#runtimeBar` markup (~3007), `VABES_PAGE_RUNTIME` embed (~23401–23587), recovery branch (~27213), `tick()` (~27223). No bundle-generator churn.

## Scope table

| Item | Status | Evidence |
|------|--------|----------|
| 1 Renewable `let TOKEN` | **done** | `app/index.html:23401` `let TOKEN='__TOKEN__'`; page reads `TOKEN` at request time (e.g. `app/index.html:23685`, `:23771`) |
| 1 Token channel inventory | **partial (FIX)** | No report of query/EventSource/WebSocket token paths in READY or evidence (search: no live EventSource token wiring in diff) |
| 2 403 renewal wrapper | **done** | `app/lib/page-session-token.mjs:35-88`; embed `app/index.html:23438-23491`; install `app/index.html:23568-23584` before main `fetch` traffic |
| 3 `decideReload` + tick/recovery | **done** | `app/lib/page-reload-policy.mjs:18-35`; `app/index.html:23510-23528`, `:27213-27214`, `:27223` (no unconditional `location.reload` on `started` alone) |
| 4 Slim runtime bar (3 kinds) | **done** | Markup `app/index.html:3007`; text/handlers `app/index.html:23533-23548`, `:23575-23576` |
| 5 Embed via dedicated generator | **done** | `tools/build-page-runtime-helpers.mjs`; markers `app/index.html:23402`, `:23587` |

## Tests (Node 24, reviewer-run 2026-11-15)

| Suite | Result |
|-------|--------|
| `page-session-token.test.mjs` + `page-reload-policy.test.mjs` + `index-main-script-parse.test.mjs` | **12/12 pass** |
| Full `app` suite | **1425 tests, 1404 pass, 20 fail, 1 skip** |
| vs `probe-app-0004-fail.txt` | **0 net-new** failures (+11 tests from task files) |

## BLOCKER

None.

## FIX

1. **FIX — Token transport inventory (scope item 1).** Append a short list to the next READY (or `docs/audit-2026-11-11/evidence/`) of any non-header token channels still uncovered by the fetch wrapper. **Acceptance:** reviewer can grep the list and confirm each is covered or explicitly out of scope.

2. **FIX — `resync` side effects.** `VabesPageRuntime.afterStatus` returns `{ resync: true }` (`app/index.html:23579`) but consumers only call `render()` (`app/index.html:27218`, `:27223`); document owner-present check that terminals re-attach after silent re-sync (depends AUD-11A + AUD-04 acceptance).

## Verification story

Focused helpers match task; index hunks stay inside AUD-04B surface; full suite matches night control set on rc-aud-2 base.