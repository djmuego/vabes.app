# PPL-NAV-1-r2 review 1

**Reviewer:** Lane-C  
**Branch:** `cursor/PPL-NAV-1-r2`  
**Base:** `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`  
**Head:** `bebb0925a3105a4deb3e1414e14693d02fc76043`  
**Review worktree:** `.worktrees/_review-C` (detached at head)

## Scope and acceptance checks

| Queue check | Result | Evidence |
| --- | --- | --- |
| Rework range against PPL-NAV-1 | done | `git range-diff 91cc145..ffd5280 1e7ab83..bebb092`: the original model, UI and embed commits map to the three corresponding commits; the new rework commit contains the temp-index parity change. |
| Five sections and no "Заглушка" in v2 | done at renderer level | `app/lib/project-plan-launch.mjs:277-3158`; `app/lib/project-plan-launch.test.mjs:488-506` (focused tests pass). |
| Every old subsection ID resolves | partial; FIX 1 | `app/lib/project-nav-model.mjs:72-99,120-124` contains the current legacy map, but `project-nav-model.test.mjs:21-29` derives expected IDs from that same map. |
| `ui.projectNavV2` off: page and IDs remain usable; on: five tabs and old IDs resolve | BLOCKER 1 | `app/index.html:25744` calls missing `loadUiProjectNavV2()` whenever `renderProjectPage()` runs; the change handler and section handler also call missing helpers at lines 25783 and 27003. No definitions or setting key exist in `app/`. |
| Generated embed equals a fresh generator run and parses | done | `project-plan-launch-embed-parity.test.mjs:29-38`; it rebuilds into a temporary index copy, compares bytes and compiles the script with `vm.Script`. |
| Task worktree is clean | BLOCKER 2 | `git status --porcelain` in `.worktrees/cursor-PPL-NAV-1` reports `?? .tmp-ppl-suite.tap` (656,698 bytes; timestamp 2026-11-17 12:52:51). |

## Blockers

1. **The main page cannot render.** The inline page calls `loadUiProjectNavV2()` unconditionally before rendering the project workspace (`app/index.html:25744`), but repository search finds only its three call sites and no definition. Therefore the flag cannot default off: page rendering throws `ReferenceError`. The toggle handler calls undefined `saveUiProjectNavV2()`, and section navigation calls undefined `projectNavV2DefaultSub()` as well. The current tests pass `navV2` directly into `renderProjectWorkspace`, so they do not exercise the page call path. **Fix:** implement the default-off `ui.projectNavV2` setting and both routing helpers; test project-page rendering with the flag off and on. **Acceptance:** off renders the existing page and preserves every old ID; on renders five tabs, no "Заглушка", and every old ID routes to its mapped panel.

2. **The task worktree is dirty.** The untracked `.tmp-ppl-suite.tap` violates the required clean-worktree check. **Fix:** remove the generated report from the task worktree and confirm `git status --porcelain` is empty before READY/re-review.

## Fixes

1. `app/lib/project-nav-model.test.mjs:21-29` uses `Object.keys(LEGACY_SUB_TO_NAV_V2)` as the expected ID list, so deleting an old mapping also deletes that ID from the test's expectations. Assert against an independent list of the legacy IDs (or the old navigation model) and verify each one maps.
2. `app/lib/build-project-plan-launch-strip.test.mjs:25-32` calls its last case a mutation guard, but only regex-matches a hard-coded malformed string; it never mutates or tests `stripModuleSyntax`. Replace it with an assertion that would fail if multiline import stripping regresses, or remove the misleading case. **Acceptance:** a mutation that leaves the multiline import tail in the output makes the test fail.

## Tests

Node 24.20.0, head checked out in `.worktrees/_review-C`; machine slot acquired and released.

- Focused (`project-nav-model`, `project-plan-launch`, strip helper, embed parity, index parse): 37/37 pass.
- Full app suite: 1,582 tests; 1,578 pass, 0 fail, 4 skipped.
- Base control list `probe-app-0118-fail.txt` is empty; 0 net-new failing names.
- TAP evidence: `.worktrees/_review-C/.tmp/audit/lane-c-pplnav-focused.tap` and `.worktrees/_review-C/.tmp/audit/lane-c-pplnav-suite.tap`.

VERDICT: NO-GO
