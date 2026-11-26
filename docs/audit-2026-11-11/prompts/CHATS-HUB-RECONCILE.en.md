# CHATS-HUB-RECONCILE — the sources of the chats hub equal to the live page (slice 0, no visible change)

Priority: P1 (it unblocks AUD-08, the chat page on the conversation service) · Pattern: PPL-RECONCILE (slice 0 of `D:\project\vabes.app\plans\project-page-simple-sections-for-cursor.en.md`, GO 2026-11-15) · Global rules: `00-README.en.md`

## Context

- `app/index.html` carries the chats hub as one generated block, `<!-- VABES_CHATS_HUB_START -->` … `<!-- VABES_CHATS_HUB_END -->` (live lines 20442–23405), produced by `tools/build-chats-hub.mjs` from its sources (`app/lib/chats-hub.mjs` and whatever else the generator reads).
- The embedded copy has drifted from its sources: report `docs/audit-2026-11-11/evidence/embed-drift-1114.en.md`. Since then the generator has been banned (README rule 6), and every change to the chats hub has been made by exact replacement in both copies. AUD-08 rebuilds the chat page and cannot be done that way.
- PPL-RECONCILE did the same for `VABES_PROJECT_PLAN_LAUNCH`. Its parity test is the model: `git show 91cc145fdf2a290360845334e7167db7e8707281:app/lib/project-plan-launch-embed-parity.test.mjs`. Lesson from `..\reviews\PPL-NAV-1-review-1.en.md`: a byte comparison alone let a broken block through; the test here also parses what it builds.

## Goal

`tools/build-chats-hub.mjs`, run against a temporary copy of `app/index.html`, produces a block that equals the embedded one byte for byte, and that block parses. `app/index.html` does not change. After the GO of this task the architect lifts the ban on this generator.

## Base and branch

Branch `cursor/CHATS-HUB-RECONCILE` from `2f84826312c2d91c3297b0af3cb978151236e51d` — the head of `rc-aud-3`, which is what runs live (ruling 48 of `..\night-1115\RULINGS.en.md`). The integrator merges it with that base.

## Scope

1. Run the generator against a temporary copy (under `.tmp\chats-hub-reconcile\`, never the worktree's `app/index.html` in place, or swap and restore in `finally` as the model test does) and diff the generated block with the embedded one.
2. For every region that differs, name the function or the part of the block. When the embedded version is the one the owner has been using, move it into the source, unchanged. Repeat until the block is byte-equal.
3. New test `app/lib/chats-hub-embed-parity.test.mjs`: builds into a temporary copy, compares the generated block with the embedded block byte for byte, and compiles every classic script of the generated block with `new vm.Script(…)`. Break one character of a source on purpose: the test must fail; then restore.
4. Report: the list of regions moved from the embed into the source, each with `file:line`, and the items of `embed-drift-1114.en.md` they close.

## Out of scope

Any visible change; any edit of the embedded block or of anything else in `app/index.html`; changes of behaviour; AUD-08; the entry `VABES_CHATS_HUB` in `embed-known-drift-allowlist.json` of AUD-18C (that file is not on this base — once both are in one candidate the entry goes, as a one-line follow-up of the integrator); `tools/build-project-plan-launch.mjs`.

## Tests

- The parity test of scope item 3, with its mutation result in the report.
- `app/lib/index-main-script-parse.test.mjs` and the existing tests of the chats hub.
- The whole app suite inside `app\` (ruling 29). On this base the suite has no failure at all (`rc-aud-3`: 1455 tests, 0 failures, 4 skips); the READY line says that it still has none.

## Acceptance (PASS)

The generator against a temporary copy gives a block equal to the embedded one; the block parses; `git diff --name-only 2f84826 <head>` contains no `app/index.html`; the suite has no failure.

## Stop conditions

A difference that is not drift: behaviour in the embedded copy that cannot be moved into the source without rewriting it — report the region and stop. The generator cannot be run against a temporary copy without changing it — say what it needs; a small option for a target path is allowed and must keep its default behaviour.
