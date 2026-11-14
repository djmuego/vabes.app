# AUD-17A — Cleanup inventory and unwired disk/escalation modules (slice 1 of AUD-17)

Priority: P0 (disk) · Block 4 · Parent: `AUD-17-supervisor-disk-cleanup-escalation.en.md` · Findings: O-01, O-08, M-08 · Depends on: baseline only · Runs in parallel with AUD-01 · Global rules: `00-README.en.md`

## Why a slice

AUD-17 as written edits `app/monitor.mjs` and `launch/*.ps1`. Those files are claimed or needed by AUD-01, AUD-03, AUD-04 and AUD-05. This slice holds only the parts of AUD-17 that share no file with them, so a second interactive chat can run it at the same time as AUD-01. Wiring into the server and the page comes later (AUD-17B, after AUD-05); autostart comes after AUD-04 (AUD-17C).

State on 2026-11-14: drive D: has 20.5 GB free (96.9 % used); the project has 215 worktrees.

## Goal

The owner gets a reviewed, read-only inventory of what can be removed safely, and the disk guard and the escalation ledger exist as tested modules ready to be wired.

## Scope

1. **Cleanup inventory tool (read-only).** New `tools/cleanup-inventory.ps1`. It must run on Windows PowerShell 5.1 (no `??`, no ternary, no `-Parallel`). For every worktree of this repository list: folder, branch, tip SHA, last commit date, last write time, size (reuse the `robocopy /L` method of `tools/disk-report.ps1`, junctions skipped), clean or dirty (`git -C <worktree> --no-optional-locks status --porcelain`), whether the tip is preserved elsewhere (ancestor of the current baseline branch, or contained in any `origin/*` ref), and whether BOARD mentions the branch or folder name in a line dated within the last five days. Classify:
   - `removable` — clean, tip preserved elsewhere, no recent mention;
   - `review` — dirty, or tip not preserved, or the state cannot be decided;
   - `keep` — recent mention, or the worktree belongs to a running lane or to an open claim.
   Also list: `.tmp` files over 20 MB with age; the stray folder `.worktreessonnet-review-B-1-r2node_modules`; as a report line only (it is outside this repository), the size of `D:\project\vibes.app`.
   Output: `.tmp\cleanup-inventory-<yyyyMMdd-HHmm>.md` and `.json` under the primary root, with totals per class in GB and file counts, and the exact owner commands for the next step (`tools\disk-cleanup.ps1` dry run, then `-Apply`). The tool deletes, moves and changes nothing; every git call uses `--no-optional-locks`.
2. **Run it once** on the live folder (read-only) and put the class totals into the report.
3. **Path bug (O-08).** Find the script that produced `.worktreessonnet-review-B-1-r2node_modules` (a missing path separator). If it lives outside `tools/*-loop/`, fix it and add a test for the path helper. If it lives in a lane runner, do not edit it: report the file, the line and the proposed patch.
4. **Disk guard as a pure module, not wired.** New `app/lib/disk-guard.mjs`:
   - `readDiskFree(path)` — asynchronous, returns `{ freeBytes, totalBytes, usedPct }`; it must work on Node 22.14 (the runtime of the live board today) and on Node 24;
   - `reduceDiskAlerts(prev, sample, opts)` — pure reducer: thresholds 10 % and 5 % free with one percent of hysteresis; exactly one event per crossing (`warn`, `alarm`, `clear`), no repeats;
   - `diskStatusProjection(state)` — the future status section `{ drive, freeGb, usedPct, level, at }`.
5. **Escalation ledger as a pure module, not wired.** New `app/lib/escalation-ledger.mjs`: append-only JSONL ledger with injected file system and clock: `load()`, `shouldEscalate(id, now)`, `recordEscalation(id, now)`; one record per decision id (`id`, first escalation time, count, last time); a repeat for the same open decision at most once per 12 hours, incrementing the counter. Read `escalatedDecision` and `escalateStaleDecisions` in `app/monitor.mjs` (lines 389–409 of the baseline, call sites at 329 and 346) to match ids and data shapes. Put the exact wiring patch into the report as a diff; do not apply it.

## Out of scope

Any edit to `app/monitor.mjs`, `app/index.html`, `launch/*`, `tools/*-loop/*`, `package.json`; the page indicator; installing autostart; deleting, moving or renaming anything; `tools\disk-cleanup.ps1 -Apply`; `git gc`, `git worktree prune` or `remove`.

## Mode

IMPLEMENT in a worktree: `git worktree add .worktrees\cursor-AUD-17A -b cursor/AUD-17A baseline/primary-20261111-1532`. Sign BOARD lines as `Cursor-B` (not as a lane letter). The inventory run on the live folder is read-only.

## Files

`tools/cleanup-inventory.ps1` (new), `app/lib/disk-guard.mjs` (new), `app/lib/disk-guard.test.mjs` (new), `app/lib/escalation-ledger.mjs` (new), `app/lib/escalation-ledger.test.mjs` (new), the script and test of item 3 if it is outside the lane runners.

## Tests

- Threshold reducer: each crossing produces one event; values oscillating within the hysteresis band produce none; recovery produces one `clear`.
- `readDiskFree` returns positive numbers for the repository drive on Node 24 and on Node 22.14 (`D:\project\AI-Assistant-Luna\tools\node-v22.14.0-win-x64\node.exe`).
- Escalation ledger: a simulated restart (new instance over the same file) does not escalate again; a repeat after 12 hours increments the counter and keeps one record; a damaged last line is skipped, not fatal.
- Inventory classifier on a fixture repository created under `<worktree>\.tmp`: clean and merged → `removable`; dirty → `review`; recent BOARD mention → `keep`; stashes and branches untouched.

## Acceptance (PASS)

Tests pass on Node 24. The inventory files exist with class totals in GB. Nothing was deleted or changed: the count of folders in `.worktrees`, the output of `git --no-optional-locks worktree list` and `git --no-optional-locks stash list` are the same before and after the run. The primary `HEAD` and `git status --porcelain` hash are unchanged.

## Evidence

Test summaries; the inventory totals (three classes, GB and counts); before/after counts; the wiring diff for item 5; the finding for item 3.

## Stop conditions

Any step would remove, move or rewrite files outside the worktree and `.tmp`; a classification cannot be decided safely (list it as `review`); the inventory needs more than 15 minutes (report the slow step and stop).
