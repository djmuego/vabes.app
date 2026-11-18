# NIGHT-RUN — unattended night of 2026-11-15: close the open tails, review everything, keep working

Author: Vabes architect. Readers: three interactive Cursor chats — `Cursor-A` (chat 1), `Cursor-B` (chat 2), `Cursor-C` (chat 3). The owner is asleep until about 09:00 local time and answers nothing. For this night only, this file replaces the line "One task, then stop and report" of the other prompts. Everything else in `..\prompts\00-README.en.md` stays in force. Files of this folder: this file, `RULINGS.en.md` (the architect adds lines during the night), your queue `queue-<you>.en.md`, your state file `state-<you>.md` (you create and keep it).

## 1. Hard limits (they override every task text)

1. **Nothing reaches the live board tonight.** Never run `apply-branch.mjs --apply`, `baseline.mjs`, `restart-server.ps1`, `start-monitor.ps1`, `recover-monitor.ps1`, `disk-cleanup.ps1 -Apply`, and `install-autostart.ps1` only with `-WhatIf` inside a test. Never start, stop or signal a lane. Every "owner-present" step of a task is deferred: write it into your state file under "For the owner".
2. **In the primary folder `D:\project\vabes.app` you write only:** one-line atomic appends to `BOARD.md`; your state file; review files under `docs\audit-2026-11-11\reviews\`; for Cursor-C also `morning-checklist.ru.md` in this folder. Everything else you produce travels inside your branch.
3. **Nothing is deleted:** no worktree, no branch, no file outside your own worktrees. `git reset --hard` and `git checkout -- <file>` are allowed only inside your own work, review or candidate worktree.
4. **No question to the owner, no waiting for an answer.** When a task cannot go on: append `BLOCKED <task>: <one sentence>` to BOARD, note it in your state file, leave the branch as it is, take the next item.
5. **Only kinds of commands you have already run in this project:** `git`, Node 24 (`D:\project\tools\node\node-v24.20.0-win-x64\node.exe`), PowerShell for reading and writing files inside your worktrees, the atomic append to BOARD. No installer, no package download, no network call, no registry, no Task Scheduler, no new background process, no GUI program. A command that waits for the owner's approval stops you for the whole night.
6. **Subscriptions only.** No provider call from a test (fake executors, injected spawn). If Cursor says that paid usage is needed, stop.
7. **Disk.** Drive D: had 14.6 GB free at 01:50. Before creating a worktree read the free space: `[math]::Round((Get-PSDrive D).Free/1GB,1)`. Below 8 GB: create none, reuse yours. Below 5 GB: append `BLOCKER DISK <free> GB`, finish your state file and stop the run.
8. **Time on BOARD** comes from the clock (`Get-Date -Format "yyyy-MM-ddTHH:mm:sszzz"`), never from a guess.

## 2. Base of the night and worktrees

Every new branch of this night starts at the head of the reviewed candidate `release/rc-aud-2-cand`: **`11065ac178de450ca51f930703f776f019dba076`** (baseline `9c0c85b` plus AUD-05). For tonight this replaces "the newest BASELINE line": the candidate is not applied yet and no new baseline will appear before morning. In READY lines write `Base rc-aud-2 11065ac`. A queue item marked **stack** starts instead at the head of the branch its line names (always a branch of your own) and gives that head as its base.

Control list for this base: `D:\project\vabes.app\.tmp\audit\probe-app-0004-fail.txt` (1414 tests on the candidate, 20 failures, all in the list; the two `owl-flight` tests of the list fail only on some runs and never count as new). Do not move the shared control worktree `.worktrees\_aud-probe` tonight.

Worktrees cost 0.6 GB each, so:
- **Work:** reuse the worktree of your earlier task — A: `.worktrees\cursor-ANNOTATE-ELEMENT-1`, B: `.worktrees\cursor-AUD-18B`, C: `.worktrees\cursor-AUD-17C`. When its `git status --porcelain` is empty, the next task starts there with `git switch -c cursor/<ID> <base sha>`. A rework of an earlier task is done in the worktree that holds its branch.
- **Review:** one review worktree per chat, created once: `git worktree add --detach .worktrees\_review-<A|B|C> 11065ac178de450ca51f930703f776f019dba076`; move it to the head under review with `git -C .worktrees\_review-<A|B|C> checkout --detach <sha>`. Tonight never run a review inside the implementer's worktree: it moves on to other branches.
- **Candidate (C only):** `.worktrees\rc-aud-2`, see section 5.

## 3. The loop

Repeat until the stop rule of section 6. **Do not end your turn between steps: nobody is here to start you again.** No report to the owner between items; the report is written once, at the end, into your state file.

a. Read `RULINGS.en.md` and the last 60 lines of BOARD.
b. **Your own NO-GO first.** If the last VERDICT for one of your branches is NO-GO and you have not answered it: do the rework exactly as its review file says (`..\reviews\`), on the same branch, then READY.
c. **Review duty.** Only lines of this audit count: `READY <task> <branch> <sha> reviewer: cross-review`, dated 2026-11-14 or later, the newest READY of each task. Lines `READY FOR REVIEW … reviewer: Codex` belong to the lanes and are not yours (BOARD: ARCHITECT DECISION LANE-K-PIN-LOOP); `READY rc-aud-*` lines are candidates, not review items. Among them find the heads that have no VERDICT, whose implementer is not you, and for which BOARD has no line `CLAIM REVIEW <task> <head, 7 chars>`. Take the oldest: append `CLAIM REVIEW <task> <head, 7 chars> <you>`, read BOARD again, and if another chat's claim for the same head stands above yours, leave it to that chat. Review by `..\prompts\REVIEWER.en.md`: its queue section holds the focus points of this wave; for a task that is not listed there the task file is the checklist. Write the review file and the VERDICT line. Short forms: a transplanted branch — `git range-diff` and the tests; a branch that merged the candidate line — the merge commit and the tests; a stacked branch — only the commits after its base.
d. **Your queue.** Take the first item of your queue file that your state file does not show as done. CLAIM with the files, implement by its task file, test, READY. A READY line names: branch, full head SHA, base, test counts, and what is deferred to the owner.
e. Update `state-<you>.md`: first lines `Now: …`, `Done: N of M`, `Blocked: …`; then one line per finished item (task or review, head SHA, result). Go to (a).

What does not relax at night:
- The whole app suite on Node 24 before every READY and in every review; no failing test outside the control list; a test is never weakened to pass. A READY without the whole-suite counts is not a READY.
- `app/index.html`: exact replacements only; the bundle generators `tools/build-project-plan-launch.mjs` and `tools/build-chats-hub.mjs` are not run (README rules 6 and 15).
- You never review your own work. "Your own" is everything listed under "Yours" in your queue file, also when this chat is new and does not remember writing it.
- GO only without blockers. A doubtful case is NO-GO with the concrete fix; the implementer answers it in step (b).

## 4. When two branches need the same file

All night branches start from the same commit, so git joins them unless two of them change the same lines. Keep additions local: a route hook is one line beside the neighbouring hooks; a static file entry is one line in its list; a page change is one exact replacement. When the integrator reports a real conflict for your branch: in your worktree, on your branch, `git merge --no-ff <head of release/rc-aud-3-cand>` — allowed, because the candidate line descends from your base — resolve so that both changes keep their meaning, run the tests, write READY again. The reviewer checks the merge commit only.

## 5. Integration (Cursor-C only)

Candidate of the night: branch `release/rc-aud-3-cand`, created once in `.worktrees\rc-aud-2` with `git switch -c release/rc-aud-3-cand 11065ac178de450ca51f930703f776f019dba076`. Run an integration pass after each of your own tasks, in every waiting round of section 6, and once more at the very end:

1. From BOARD: every head that has a GO written by a chat that did not implement it and that is not in the candidate yet. Only the newest head of a task counts (`-r2` replaces the original; a later READY replaces an earlier one).
2. Oldest GO first; a stacked branch after the branch it stands on. Check `git merge-base --is-ancestor <its base> HEAD`: when the base is not in the candidate's history (a branch from the old baseline `461b97d`), do not merge it — it needs a transplant; note it. Otherwise `git merge --no-ff -m "Merge <branch> (<task>) into rc-aud-3" <full head sha>` — always the SHA, never the branch name.
3. A real conflict: `git merge --abort`, append `NOTE rc-aud-3: <task> left out, conflict in <files>`. Its author acts by section 4.
4. After each merge: `node --check app/monitor.mjs`; the focused tests of that task; `app/lib/index-main-script-parse.test.mjs`; the whole suite. A new failing test: `git reset --hard HEAD~1` inside the candidate worktree and `NOTE rc-aud-3: <task> left out, breaks <test names>`.
5. After the pass: `NOTE rc-aud-3 <head sha> includes <task> <head>, …; tests <counts>`.
6. In the last pass of the night: `READY rc-aud-3 release/rc-aud-3-cand <sha> includes …; tests …`, and the file `morning-checklist.ru.md` in this folder — the numbered smoke list for the owner in Russian, one line per step: the exact action or phrase, then the expected result; built from the owner-present Acceptance lines of every included task, AUD-05 first. No apply.

## 6. Stop rule

When your queue is done and steps (b) and (c) find nothing: wait and look again — `Start-Sleep -Seconds 600` (three sleeps of 200 seconds if the terminal cuts long commands), then step (a); Cursor-C runs an integration pass in each such round. After six empty rounds in a row, or when the local time is past 08:30, finish: complete your state file with the summary for the owner in Russian (at most 12 lines: what is done, the verdicts, what is blocked, what he has to decide) and append `DONE NIGHT <you>: <one line>` to BOARD. You stop earlier only for: disk below 5 GB; three BLOCKED items in a row; a paid-usage prompt.
