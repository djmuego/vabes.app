# NIGHT-RUN-2 — unattended night of 2026-11-16

Author: Vabes architect. Readers: `Cursor-A` (chat 1), `Cursor-B` (chat 2), `Cursor-C` (chat 3). The owner is asleep until about 09:30 local time and answers nothing. This file is the standing order for tonight and replaces `NIGHT-RUN.en.md` of the first night. Still in force: `..\prompts\00-README.en.md`; `RULINGS.en.md` in this folder (lines 1–54 and the new ones from 55; the architect may add lines during the night); the section "Night 2" of your queue file `queue-<you>.en.md`; your state file `state-<you>.md`.

## 1. Hard limits (they override every task text)

1. **Nothing reaches the live board.** Never run `apply-branch.mjs --apply`, `baseline.mjs`, `restart-server.ps1`, `start-monitor.ps1`, `recover-monitor.ps1`, `disk-cleanup.ps1 -Apply`; `install-autostart.ps1` only with `-WhatIf` inside a test. Never start, stop or signal a lane. Every owner-present step of a task goes into your state file under "For the owner".
2. **In the primary folder `D:\project\vabes.app` you write only:** BOARD lines (point 8); your state file; review files in `docs\audit-2026-11-11\reviews\`; evidence files in `docs\audit-2026-11-11\evidence\`; Cursor-C also `owner-test-list-rc-aud-4.ru.md` in this folder, and only where the composition of the candidate differs from it. Everything else travels inside your branch.
3. **Nothing is deleted:** no worktree, no branch, no file outside your own worktrees. `git reset --hard` and `git checkout -- <file>` only inside your own work, review or candidate worktree. A withdrawn branch stays as it is.
4. **No question to the owner, no waiting for an answer.** When a task cannot go on: `BLOCKED <task>: <one sentence>` on BOARD, a line in your state file, leave the branch as it is, take the next item.
5. **Only kinds of commands you have already run in this project:** `git`, Node 24 (`D:\project\tools\node\node-v24.20.0-win-x64\node.exe`), PowerShell for files inside your worktrees, the BOARD command. No installer, no package download, no network call, no registry, no Task Scheduler, no new background process, no GUI program. A worktree gets `node_modules` the way your earlier worktrees got it. A command that waits for an approval stops you for the whole night.
6. **Subscriptions only.** No provider call from a test (fake executors, injected spawn). A paid-usage prompt from Cursor: stop.
7. **Disk.** Before creating a worktree: `[math]::Round((Get-PSDrive D).Free/1GB,1)`. Below 8 GB create none and reuse yours. Below 5 GB: `BLOCKER DISK <free> GB` on BOARD, finish your state file and stop.
8. **BOARD lines** only by the command of ruling 38 (time from the clock) and ruling 54 (SHA from `git rev-parse` inside the command). A CLAIM goes on BOARD before you start the work it claims (ruling 49).

## 2. Base, control list, generators

- **Base of the night:** `baseline/primary-20261116-0118` = **`c256383e295113b6a5f86ca2c055bd56c14e1866`** — the live state after `rc-aud-3`, smoke passed (BOARD, 01:19). Every new branch tonight starts there unless its queue item names another base or says **stack**. Branches that stand on older bases keep them; the integrator merges each with its own base (`..\prompts\INTEGRATE-next.en.md`, part 2).
- **Control list:** `D:\project\vabes.app\.tmp\audit\probe-app-0118-fail.txt`, made by Cursor-C as its first item. Until it exists, the expected result on the base is the one of `rc-aud-3`: 1455 tests, no failure, 4 skips. The two `owl-flight` tests may fail on some runs and never count as new. Branches on `11065ac` keep `probe-app-0004-fail.txt`.
- **Generators:** `tools/build-project-plan-launch.mjs` is free on branches that contain `91cc145…` (ruling 32); `tools/build-chats-hub.mjs` is free on branches that contain the head of CHATS-HUB-RECONCILE once that head holds a GO (ruling 56). After every run the parity test of that bundle passes. Everything else in `app/index.html` changes by exact replacement.

## 3. Worktrees

- **Work:** the worktree of your last task. When its `git status --porcelain` is empty, the next task starts there with `git switch -c <branch> <base sha>`. A rework is done in the worktree that holds its branch.
- **Review:** your `.worktrees\_review-<A|B|C>`, detached at the head under review (`git -C .worktrees\_review-<X> switch --detach <sha>`). Never run tests in the worktree of another chat (ruling 42).
- **Candidate (Cursor-C):** `.worktrees\rc-aud-2`, clean status first, then `git switch -c release/rc-aud-4-cand-r2 c256383e295113b6a5f86ca2c055bd56c14e1866`. The withdrawn `release/rc-aud-4-cand` stays as it is.

## 4. The loop

Repeat until the stop rule of section 6. **Do not end your turn between steps: nobody is here to start you again.** If Cursor cuts your turn anyway and a new message «продолжай» arrives, start at step (a) from your state file.

a. Read `RULINGS.en.md` and the last 60 lines of BOARD.
b. **Your own NO-GO first:** the rework exactly as its review file says, on the same branch, then READY.
c. **Review duty:** the oldest READY of this audit without a VERDICT, not yours, not claimed. CLAIM first, read BOARD again (another chat's earlier claim for the same head wins), then review by `..\prompts\REVIEWER.en.md` with the table of ruling 18, review file, VERDICT. Short forms as before: a transplant or a rework of a reviewed head — `git range-diff` and the tests.
d. **Your queue:** the first item of the section "Night 2" that your state file does not show as done. CLAIM, implement by its task file and rulings, test, READY.
e. **State file** after every item: first lines `Now: …`, `Done: N of M`, `Blocked: …`; then one line per finished item (task or review, head SHA, result). Go to (a).

What does not relax at night: the whole app suite inside `app\` on Node 24 before every READY and in every review, compared **by name** with the control list of the base, and the READY line says "0 net-new"; no test is weakened to pass; you never review your own work; GO only without blockers — a doubtful case is NO-GO with the concrete fix.

## 5. Integration (Cursor-C only)

`rc-aud-4` by `..\prompts\INTEGRATE-next.en.md` in the order and with the bases of ruling 57 (the table is in your queue). After every merge: `node --check app/monitor.mjs`, the focused tests of that task, `app/lib/index-main-script-parse.test.mjs`, the whole suite; then one NOTE line with the merge SHA and the counts. A real conflict or a new failing test: undo that merge inside the candidate worktree, `NOTE rc-aud-4: <task> left out, <files or test names>`, go on with the next. At the end: the parity tests of both bundles, `npm run gate` → `GATE PASS`, then `READY rc-aud-4 release/rc-aud-4-cand-r2 <sha> includes <task head>, …; left out …; tests …`. Then the owner's list: mark the steps of tasks that were left out. **No apply.**

## 6. Stop rule

When your queue is done and steps (b) and (c) find nothing: `Start-Sleep -Seconds 600` (three sleeps of 200 seconds if the terminal cuts long commands), then step (a). After six empty rounds in a row, or when the local time is past 08:30: finish — complete your state file with the summary for the owner in Russian (at most 12 lines: what is done, the verdicts, what is blocked, what he has to decide), append `DONE NIGHT <you>: <one line>` to BOARD. You stop earlier only for: disk below 5 GB; three BLOCKED items in a row; a paid-usage prompt.
