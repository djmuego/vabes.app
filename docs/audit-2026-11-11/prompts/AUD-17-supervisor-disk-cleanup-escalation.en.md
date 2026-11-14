# AUD-17 — Supervisor, disk guard, cleanup inventory, escalation dedupe

Priority: P0 for the disk part, P1 for the rest · Block 4 · Findings: O-01, O-04, O-08, M-08, S-07 · Depends on: owner GO for every removal and for installing autostart · Global rules: `00-README.en.md`

## Slices

This task is carried out in slices so that it never shares a file with a task running at the same time. Slice A — `AUD-17A-cleanup-inventory-and-unwired-modules.en.md`: items 4–6, plus items 1–2 and 9 as tested modules that are not wired. Slice B (after AUD-05): wiring into `app/monitor.mjs`, the page indicator, item 3. Slice C (after AUD-04): items 7–8, autostart and watchdog.

## Context

- Drive D: is 96.6 % full: 22.0 GB free of 651.3 GB (2026-11-11). Inside the project: `.worktrees` 19.9 GB in 203 889 files (211 worktrees; 169 older than five days hold 14.9 GB), `.tmp` 2.2 GB (23 898 files, at least eight site archives of 37–41 MB each). 212 local branches, 5 stashes that are incident evidence and must stay. An empty folder `.worktreessonnet-review-B-1-r2node_modules` in the project root shows a path-joining bug in some script. The dead folder `D:\project\vibes.app` still holds 0.72 GB and is listed as a trusted project in the Codex config.
- Owner tools already exist: `tools/disk-report.ps1` (read-only report) and `tools/disk-cleanup.ps1` (dry run by default, `-Apply` removes clean, unused agent worktrees with `git worktree remove`, never `--force`).
- The board is not started at logon and nothing restarts it after a crash: it is absent from the Startup folder, the `Run` key and Task Scheduler. `launch/recover-monitor.ps1` exists but nothing calls it on a schedule.
- One incident was escalated to the architect 85 times (609 escalations in the server log). The count is close to the number of board restarts on those days (52 and 38), which suggests the "already escalated" marker does not survive a restart. Code: `escalateStaleDecisions` and `escalatedDecision` in `app/monitor.mjs:389-409`.

## Goal

The board warns before the disk fills, the owner gets a reviewed inventory of what can be removed, the board comes back by itself after logon or a crash, and an incident is escalated once.

## Scope

**A. Disk guard (code)**
1. Status section `disk` for the drive that holds the project: free GB and used percent, refreshed asynchronously every 5 minutes.
2. Thresholds: below 10 % free — one alert in the event feed and the warning colour on the disk indicator; below 5 % — an alarm in the header and one notification through the existing attention channel. One alert per threshold crossing, no repeats.
3. Below 2 GB free the conversation service and state writers surface a clear «нет места на диске» error instead of failing silently (wrap the append and atomic-write helpers).

**B. Cleanup inventory (read-only tool; removal only by the owner)**
4. Extend `tools/disk-report.ps1` or add `tools/cleanup-inventory.ps1` (read-only): for every worktree of this repository list branch, last commit date, last write time, size, clean or dirty, whether the branch tip is contained in the baseline branch or pushed to `origin`, and whether BOARD mentions it in the last five days. Classify: `removable` (clean, tip preserved elsewhere, no recent mention), `review` (dirty or tip not preserved), `keep` (recent). Also list `.tmp` files over 20 MB with age, the stray folder from O-08, and — as a report line only, since it is outside this repository — the size of the dead folder `D:\project\vibes.app`. Write `.tmp/cleanup-inventory-<date>.md` and `.json`. It deletes nothing.
5. Find and fix the script that produced `.worktreessonnet-review-B-1-r2node_modules` (a missing path separator); add a test for the path helper.
6. Removal is not part of this task. The report tells the owner the exact commands (`tools/disk-cleanup.ps1` dry run, then `-Apply`) and the expected reclaimed size per class. Stashes, branches and anything classified `review` are never proposed for automatic removal.

**C. Autostart and watchdog (scripts; installed only by the owner)**
7. `launch/install-autostart.ps1` with `-WhatIf` and `-Remove`: registers, for the current user without elevation, a Task Scheduler task at logon that starts the board hidden without opening a window (add a `-NoWindow` switch to `start-monitor.ps1`), and a task every 5 minutes that runs `recover-monitor.ps1` only when the board does not answer `/api/status`. Both tasks are named with a `Vabes` prefix and removed by `-Remove`.
8. The watchdog never starts a second instance (relies on the single-instance rule of AUD-04) and writes one line per action to `.tmp/board-watchdog.log`. It backs off after three failed starts in 30 minutes and raises one alert file for the owner.

**D. Escalation dedupe (code)**
9. Persist the escalation marker per decision id in a durable file under the project's `.dispatch` runtime state (append-only ledger: id, first escalation time, count, last time). A restart must not re-escalate. Repeat an escalation of the same open decision at most once per 12 hours, and increment the counter instead of creating a new record. Log one line per real escalation.

## Out of scope

Deleting anything; changing lane runners; cleaning other projects' folders; moving the project to another drive; `git gc` or history rewriting.

## Mode

IMPLEMENT in a worktree for A, B (tool), C (scripts), D. Running the inventory on the live folder is read-only and may be done at once. Installing autostart and any cleanup are owner actions.

## Tests

- Threshold reducer: crossings produce one alert each; hysteresis of one percent prevents flapping.
- Inventory classifier with a fixture repository: clean-merged → `removable`; dirty → `review`; recent BOARD mention → `keep`; stashes untouched.
- Path helper test for item 5.
- Escalation ledger: restart simulation does not re-escalate; repeat after 12 h increments the counter.
- `install-autostart.ps1 -WhatIf` prints both task definitions and changes nothing.

## Acceptance (PASS)

Inventory files exist with class totals in GB; nothing was deleted (file counts before and after are equal). Owner-present: after `install-autostart.ps1` and a sign-out/sign-in the board is up without a click; killing the board process brings it back within 6 minutes; ten restarts in a row produce no new escalation lines for an already escalated decision.

## Stop conditions

Any step would remove or move files; a worktree classification cannot be decided safely (list it as `review`).
