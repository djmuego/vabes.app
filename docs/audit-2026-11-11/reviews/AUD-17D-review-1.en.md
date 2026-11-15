# AUD-17D cross-review 1

Reviewer: **Cursor-A** · Branch: `cursor/AUD-17D` · Head: `9212003adec2a5c7bc08f22b1159ece375b1d0c2` · Base: `11065ac178de450ca51f930703f776f019dba076`

**Verdict: GO**

## Scope (diff `11065ac..9212003`)

| Item | Status | Notes |
|------|--------|-------|
| 1 `project-cleanup.mjs` scan | done | Rules 1–6, async exec, concurrency cap, fixture tests |
| 2 apply via git only | done | `worktree remove` / `prune`; rescue ref; no `fs.rm` tree delete |
| 3 monitor routes + auth | done | `authorizeLocalRequest`; owner header `project-cleanup`; confirm count + plan TTL |
| 4 journal | done | `.tmp/project-cleanup.jsonl` + server log hook |
| 5 UI + index surgical | done | `project-cleanup-ui.js`; index parse test passes |

Files match task "Files" section; no `BOARD.md` / lane runner in diff. Worktree under review was dirty only with local TAP artifacts (not in commit).

## Security / deletion

Apply path re-checks rules; removal is `git worktree remove` without `--force`. Junction/symlink unlink at depth ≤2 only. Routes require token and `x-vabes-owner-action: project-cleanup`.

## Tests (Node 24, reviewer)

- Focused: `project-cleanup.test.mjs` + `monitor-project-cleanup-api.test.mjs` + `index-main-script-parse.test.mjs` — **9/9 pass**
- Full suite: **1401 pass, 20 fail** — failure names match `probe-app-0004-fail.txt` (**0 net-new**)

## Deferred (not blocker)

Owner-present dry scan on a real project and button acceptance per task Acceptance.