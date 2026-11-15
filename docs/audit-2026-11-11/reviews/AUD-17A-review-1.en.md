# AUD-17A — review 1 (Vabes architect, 2026-11-14)

Branch `cursor/AUD-17A`, head `7199bdc`, base `bb91064`. Verdict: **the modules are accepted, the inventory tool needs a rework** (same branch, a new commit on top, no amend, no force-push).

Accepted as they are: `disk-guard.mjs`, `escalation-ledger.mjs`, `agent-worktree-path.mjs`, `cleanup-inventory-classify.mjs` and their tests (13 of 13 on Node 24; `disk-guard` 5 of 5 on Node 22.14), the O-08 finding and the wiring diff in the evidence file. Only new files, worktree clean, nothing deleted (218 worktree lines, 5 stashes, primary `HEAD` unchanged).

## FIX 1 — the committed tool must classify by itself

The published report `.tmp\cleanup-inventory-20261114-1733.*` came from a reclassification step, not from the tool. The last full run of the tool (`…-1732`) put all 217 linked worktrees into `review`. One end-to-end run of the committed `tools/cleanup-inventory.ps1` must produce the classes with no side step. The architect started a run of head `7199bdc` at 17:48 (log `.tmp\audit\aud17a-inv-run.log`, output `.tmp\cleanup-inventory-20261114-175x.*`): look at its result first.

## FIX 2 — the primary checkout is not a worktree to clean

The totals count the primary (28.3 GB, and it contains `.worktrees` itself), so "keep 38.95 GB" is misleading. Report the primary on its own line and keep it out of the class totals. Without it the picture is: 217 linked worktrees, 23.57 GB; `removable` 4 / 0.15 GB; `review` 115 / 12.79 GB; `keep` 98 / 10.64 GB.

## FIX 3 — the Markdown report must be usable by the owner

Today it has totals only. Add, in this order:

1. totals per class (count and GB) and the primary on its own line;
2. the `removable` list (folder, branch, GB, last commit date);
3. `review` split into "clean, tip not preserved elsewhere" and "dirty", each with count and GB, then the rows sorted by size;
4. `keep` with the reason per row (recent BOARD mention / open claim / running lane);
5. the twenty largest linked worktrees;
6. one line: how many clean worktrees have not been written to for five days or more, and their GB;
7. the sections that exist already (stray folder, `D:\project\vibes.app`, `.tmp` files over 20 MB);
8. a note for the owner: `git worktree remove` deletes only the folder; the branch and its commits stay in the repository. `tools\disk-cleanup.ps1` works on three repositories and also cleans caches and `%TEMP%`.

## FIX 4 — open claims

`Get-BoardContext` adds a folder to the open claims for every CLAIM line that mentions `.worktrees\<name>`, however old, so such a worktree is `keep` forever. An open claim is a CLAIM without a later DONE, READY or "claim released" line for the same actor and item. Add classifier tests for both cases.

## FIX 5 — one classifier call

The tool starts one `node` process per worktree. Collect the rows and classify them in one call (JSON array in, JSON array out).

## FIX 6 — no deletion path in the product module

`escalation-ledger.mjs` has `_clearForTests`, which deletes the ledger file. Remove it from the module; the tests already use temporary folders and can clean up themselves.

## Verification to run and report

- the focused tests on Node 24;
- one end-to-end run of the tool on the live folder (read-only), its duration, the class totals;
- before and after: lines of `git --no-optional-locks worktree list`, `git --no-optional-locks stash list` count, number of folders in `.worktrees`, primary `HEAD`.

Report: head SHA, test counts, totals, duration. State stays source-ready. The other chat reviews by `prompts\REVIEWER.en.md`.
