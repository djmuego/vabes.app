# AUD-17D deep review

Reviewer: **Cursor-A** · Branch: `cursor/AUD-17D` · Head: `9212003adec2a5c7bc08f22b1159ece375b1d0c2` · Worktree: `_review-A`

**Verdict: NO-GO (deep)** — Must mutation gates missing for locked/keep/outside/untracked/dirty re-check/plan TTL/duplicate apply/junction; board-recent test does not exercise classify.

## Checks

| # | must | Evidence |
|---|------|----------|
| 1 | yes | `rg 'rmSync\|fs\.rm\|rmdir\|Remove-Item' app/lib/project-cleanup.mjs app/lib/monitor-project-cleanup-api.mjs app/project-cleanup-ui.js` — no hits. Only removal: `unlinkJunctions` at `project-cleanup.mjs:119-128` (`fs.unlink` on symlinks only, depth≤2); apply uses `git worktree remove` at `:281`. |
| 2 | yes | `rg 'worktree.*remove' project-cleanup.mjs` → sole call `['worktree','remove',item.path]` at `:281`; no `--force`/`-f` in argv anywhere in module. |
| 3 | yes | Mutation in review worktree (`git checkout --` after each): **FAIL_ON_MUTATION** `recentUse` → `fixture: clean old worktree is safe; recent is kept`; **FAIL_ON_MUTATION** `badIgnored` → `disallowed ignored sqlite keeps worktree`; **FAIL_ON_MUTATION** `ownerHeader` / `confirmCount` → `apply refuses without owner header and wrong confirm count`. **STILL_PASSES** (worthless/missing): `dirty` (test only asserts `porcelainFlags`, not `classifyCleanupItem`), `untracked`, `locked`, `keepList`, `outsideProject`, `boardRecent` (scan test checks `boardRecent` flag, not kept disposition). |
| 4 | yes | **NOT VERIFIED:** no test name matching junction/unlink in `project-cleanup.test.mjs` or API tests; `node --test app/lib/project-cleanup*.test.mjs` lists 8 tests, none junction. |
| 5 | yes | Re-check exists `project-cleanup.mjs:267-271`. Mutation disabling re-check **STILL_PASSES** `applyRecheck` — no test covers dirty-between-scan-and-apply. |
| 6 | yes | Logic `:256-258` (`already-applied`, `plan-expired`, `owner-action-required`, `confirm-mismatch`). Mutations **STILL_PASSES** `planExpired`, `alreadyApplied`; API test does not exercise expiry/duplicate. Header mutation **FAIL_ON_MUTATION** via `applyPlan` unit test only (not API-layer). |
| 7 | yes | `monitor-project-cleanup-api.mjs:25-26,42-45` — all paths through `authorized()` → `authorizeLocalRequest` `requireToken:true`. Apply only on `POST .../apply` `:69`; `GET .../job` read-only `:87`; test `GET job never applies` pass. |
| 8 | yes | `rg project-cleanup` repo (worktree head): only `project-cleanup.mjs`, `monitor-project-cleanup-api.mjs`, `project-cleanup-ui.js`, tests, `monitor.mjs` hook, `index.html` script route — no MCP/owl/architect tool references. |
| 9 | yes | Dynamic strings: `project-cleanup-ui.js:39,51-85,104-115` — all `textContent`; lone `innerHTML` `:38` static skeleton (no branch/name interpolation). |
| 10 | no | **NOT VERIFIED:** no test references `refs/rescue/`; rescue path `project-cleanup.mjs:277-279` code-only. |
| 11 | no | `rg spawnSync\|execSync\|execFileSync` on three modules — none; `runGit` uses `--no-optional-locks` at `:96`. |
| 12 | no | `git diff -U0 11065ac 9212003 -- app/index.html` — only script tag line + `#projectCleanupBtn` button in `.sh`. |
| 13 | no | **NOT VERIFIED:** no two-project fixture test; code `collectRepos` + per-project `scanProject` (`:152-167`, `:169+`) limits repos to project folder/cycles — logical isolation not test-proven. |

## Focused tests

`node --test app/lib/project-cleanup.test.mjs app/lib/monitor-project-cleanup-api.test.mjs` — **8/8 pass**.

## BLOCKER

1. **Missing must tests (check 4):** junction removal must leave marker behind target; no automated test on this machine.
2. **Worthless/missing mutation gates (checks 3, 5, 6):** locked, keep list, outside root, untracked classify, plan TTL, second apply, pre-apply re-check — breaking production logic leaves suite green.

## FIX

1. Add `project-cleanup.test.mjs` Windows junction fixture: marker file behind junction survives `applyPlan` (export/test `unlinkJunctions` path).
2. Add classify + apply tests for locked, onKeepList, outsideProject, untracked; API tests for `plan-expired` and `already-applied`; apply test where porcelain returns dirty on second `status` call.
3. Add detached-tip test asserting `git update-ref refs/rescue/<folder>` before `worktree remove`.
4. Add scan fixture: project A repo must not list worktrees under project B root.

## BOARD

`VERDICT Cursor-A AUD-17D cursor/AUD-17D 9212003adec2a5c7bc08f22b1159ece375b1d0c2 NO-GO (deep): Must safety rules lack failing tests (junction, re-check, plan TTL, duplicate apply, several classify gates).`