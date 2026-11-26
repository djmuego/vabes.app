# STATE-GUARD-PIN-COLLAPSE — one reviewed ceiling instead of a pin for every commit

Chief architect, 2026-11-15. Decision LANE-K-PIN-LOOP: evidence `D:\project\vabes.app\docs\audit-2026-11-11\evidence\LANE-K-PIN-LOOP.en.md`, hard rule 7 of `D:\project\vabes.app\.dispatch\START-HERE.en.md`. This task starts only on a BOARD line of the owner or the chief architect. One slice per branch, one READY per slice, no follow-up task.

## Goal

The two harness tests of `cursor/STATE-GUARD-LOOPS-MAIN` keep their real guards and stop naming every commit the lane has made. The same for the matching pair of files on `cursor/W89-LIVE-LIFECYCLE-r4`.

## Scope

1. In `app/lib/state-guard-json-board-auth-composite-review-gate.test.mjs` and `app/lib/state-guard-json-board-auth-clean-ready.test.mjs`: keep the constants of the reviewed stack commits (malformed wire, wire strengthen, malformed stack, wire mutation). Replace every `CLEAN_READY_*_SHA` constant by one `REVIEWED_STACK_CEILING_SHA`: the last commit of the branch that has a reviewer's verdict on BOARD or in `.dispatch\reviews\`. If no commit after `0cb04c16bcd04b2068acf1e9257c87985c7f9150` has a verdict, the ceiling is that commit, and the report says so.
2. Remove the tests whose only assertion is that a pin constant is present in the source text ("mutation guard: … must pin …").
3. Keep with unchanged meaning: the branch name, the clean worktree, the full 40-character HEAD, the ancestry of every reviewed constant, the bundle manifest, the focused bundle run.
4. Second slice, own CLAIM and READY: the same change for the W89 pair of files on its branch.

## Out of scope

Product code. History: no rebase, no squash, no force-push; the pin commits stay in the branch. New pins of any kind. BOARD lines other than CLAIM and READY.

## PASS

Both files pass on the branch head. One empty commit on top, made in a throw-away worktree, leaves them green without an edit. A reviewed stack commit removed from the ancestry list still makes a test fail. The READY line cites the verdict of the ceiling commit.

## Risk

A ceiling set above the last reviewed commit would make unreviewed commits look trusted. The citation in the READY line is the guard against that; the reviewer checks it first.

## Files and tests

The two test files per branch. Tests: the two files themselves and the throw-away check of PASS.
