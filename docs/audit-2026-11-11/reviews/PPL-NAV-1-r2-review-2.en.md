# PPL-NAV-1-r2 review 2 (rework, short form)

**Reviewer:** Lane-S
**Branch:** `cursor/PPL-NAV-1-r2`
**Base:** `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`
**Head:** `ffbc3e85d6b050b999e7491585de00624febcd49` (review worktree `.worktrees/_review-B`, detached, `rev-parse HEAD` checked)
**Against:** `PPL-NAV-1-r2-review-1.en.md` (Lane-C, NO-GO at `bebb092`)

## Blockers and fixes of review 1

| Item | Result | Evidence |
| --- | --- | --- |
| BLOCKER 1 — undefined `loadUiProjectNavV2` / `saveUiProjectNavV2` / `projectNavV2DefaultSub` | closed | `app/index.html:25930-25938` (`git diff bebb092 ffbc3e8`): `ls('ui.projectNavV2','0')==='1'`, so off by default; `projectNavV2DefaultSub` resolves via `resolveLegacyProjectSub` / `projectNavModel`. `app/lib/project-nav-page-call.test.mjs` extracts the real `renderProjectPage` and the three helpers from `index.html`, runs the embed bundle in a `vm`, and renders through `renderProjectPage()` with the flag off (legacy `ppl-side-nav`, `data-project-sub="chat"`, no `data-project-nav-v2`, nothing written to storage) and on (5 `data-project-nav-v2-section`, no «Заглушка»). |
| Root cause behind it | found and fixed | at `bebb092` the embedded block lacked the `PROJECT_NAV_*` consts and `wrapProjectWorkspacePanel` (the old strip regex swallowed them); at `ffbc3e8` they are present exactly once (`index.html:17543`, `:17733`), like at base. Fix: `tools/build-project-plan-launch.mjs:12` (regex split into import / re-export). |
| BLOCKER 2 — dirty task worktree | closed | `git status --porcelain` in `.worktrees/cursor-PPL-NAV-1` is empty, HEAD `ffbc3e8`. |
| FIX 1 — independent legacy id list | closed | `project-nav-model.test.mjs:11-38` holds 26 literal ids (equal to the 26 keys of `PROJECT_PANEL_STATUS` at base) and `deepEqual`s them with the map keys. |
| FIX 2 — real strip mutation test | closed | `build-project-plan-launch-strip.test.mjs`: strips real source, asserts `vm.Script` parses and no import tail; a mutated source (first import line removed) must throw. |

## Short-form checks

- `git range-diff` of `1e7ab83..ffbc3e8`: commits 1-4 identical (`=`), one new commit `ffbc3e8` (5 files: `index.html` +236 / 0 deleted, 3 tests, generator).
- Embed parity (`project-plan-launch-embed-parity.test.mjs`) passes at the head: generated block equals a fresh generator run on a temp index copy, and compiles.
- Mutations (applied in the review worktree, then restored; worktree clean after):
  1. `loadUiProjectNavV2` default `'0'` → `'1'`: page-call test fails.
  2. `loadUiProjectNavV2` → `return false`: page-call test fails (on-branch not rendered).
  3. legacy map entry `knowledge-stacks` deleted: model test fails; `terminal` re-pointed: model test fails.
  4. old strip regex restored: strip test 3 and the embed parity test fail.
  All caught.
- Whole app suite, `cd app; node --test --test-reporter=tap`, Node 24.20.0, slot `vabes-s` acquired and released: **1584 tests, 1580 pass, 0 fail, 4 skip**. Control (applied head `1e7ab83`): no failure → **0 net-new**. TAP: `.worktrees/_review-B/.tmp/audit/lane-s-pplnav-r2-suite.tap`.

## Non-blocking

- The model test compares each id's target with `LEGACY_SUB_TO_NAV_V2` itself, so a wrong `panelSub` for an existing id is only caught through the page-call/embed tests, not by an independent routing table. Not a blocker for this task.
- Head commit message starts with `WIP`; harmless for a merge, the integrator may keep it as is.

## Owner-present

None (flag `ui.projectNavV2` is off by default; the five-section view is for PPL-NAV-2 / owner look).

VERDICT: GO
