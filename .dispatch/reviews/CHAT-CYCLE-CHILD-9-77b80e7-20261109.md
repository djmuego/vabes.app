# CHAT-CYCLE-CHILD-9 source review ? NO-GO

Reviewed: 2026-11-09T08:41:16Z / 2026-11-09T15:41:16+07:00
Candidate: `cursor/CHAT-CYCLE-CHILD-1` at `77b80e7cde86fe57eb4e2508867637820bd01adf` (exact branch HEAD; clean worktree)
Scope: cycle child chat IDs in the planning chat rail and the root-sourced inline embed.

## Finding

`app/lib/cycle-chat-planning-rail-index-wire.mjs` builds the helper terminator by appending `_END` to `CYCLE_CHAT_PLANNING_RAIL_MARKER`, whose string already closes its block comment with `*/`. The resulting `app/index.html:7083` is `/* VABES_CYCLE_CHAT_PLANNING_RAIL_START */_END`. This is inside the classic inline script opened at line 5959. `_END` is a bare identifier read, with no declaration in `app/` or `tools/`; evaluating the page script throws `ReferenceError` and aborts that script before page setup completes.

The patch function treats the start marker as proof that the helper is already installed, so rerunning it does not repair this malformed terminator. The focused embed tests check marker presence, filter text and idempotence, but do not catch execution of the emitted sentinel.

## Verification

- Verified exact branch HEAD `77b80e7cde86fe57eb4e2508867637820bd01adf`, clean worktree, and `git show --check`.
- Independently ran `node --test app/lib/cycle-chat-planning-rail-embed.test.mjs`: 3/3 passed.
- The READY reports 68/68 focused cycle tests and 196/196 npm tests; those totals were not rerun here.
- Static source review only. No runtime, provider, restart, main or deploy actions; source/runtime behavior remains unverified.

## Bounded next step

K: first reconcile the current W89 branch to a clean newer READY per the manifest order. After W89 and G07 gates clear and the exact `app/index.html` writer claim is released, make the rail marker terminate inside a comment, make the patch tool repair the malformed emitted form, and add a regression that rejects any executable bare `_END` sentinel in the embedded script. Preserve the cycle UUID filter and patch idempotence; submit a clean newer READY. No runtime/restart/main/deploy/provider work.
