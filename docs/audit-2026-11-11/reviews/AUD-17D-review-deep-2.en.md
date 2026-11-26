# AUD-17D deep re-review (rework)

Reviewer: **Cursor-A** · Branch: `cursor/AUD-17D` · Head: `7434bc007d63d96b02bfbe35ca63784605763fe2` · Worktree: `_review-A`

**Verdict: GO (deep)** — Previously failed must checks (3–6, 4 junction, 10 rescue, 13 isolation) now have tests; sample mutation on locked classify fails as required.

Re-checked only items that failed in `AUD-17D-review-deep.en.md` (ruling 27/40). Checks 1, 2, 7, 8, 9, 11, 12 unchanged from first deep review; not re-mutated.

## Checks (failed items only)

| # | must | Evidence |
|---|------|----------|
| 3 | yes | New `classify keeps locked, keep list, outside project, and untracked` (`project-cleanup.test.mjs:22-26`). Mutation: `row.locked` → disposition `safe` at `project-cleanup.mjs:68`; `node --test --test-name-pattern="classify keeps locked"` → **FAIL** (reverted with `git checkout --`). |
| 4 | yes | `junction removal drops link only; marker behind target survives` (`:29-41`): junction on Windows, `unlinkJunctions`, marker `keeper.txt` still `access`able; link gone. Suite output: test 7 **pass**. |
| 5 | yes | `applyPlan skips safe row that became dirty on re-check` (`:142-160`): injected porcelain ` M dirty.txt` → `skipped[0].reason === 'became dirty before apply'`. |
| 6 | yes | `applyPlan rejects expired plan and second apply` (`:112-139`) + API `apply returns plan-expired and already-applied through API` (`monitor-project-cleanup-api.test.mjs:63+`). |
| 10 | no | `applyPlan writes rescue ref before worktree remove on detached tip` (`:163-185`): `update-ref refs/rescue/detached-wt` call index before `worktree remove`. |
| 13 | no | `scanProject does not mix worktrees from another project repo` (`:187-224`): plan A lists `cursor-a-only`, not `cursor-b-only`; git `-C` never `repoB`. |

## Focused tests

`cd app; node --test --test-reporter=tap lib/project-cleanup.test.mjs lib/monitor-project-cleanup-api.test.mjs` — **15/15 pass**.

## BOARD

`VERDICT Cursor-A AUD-17D cursor/AUD-17D 7434bc007d63d96b02bfbe35ca63784605763fe2 GO (deep)`