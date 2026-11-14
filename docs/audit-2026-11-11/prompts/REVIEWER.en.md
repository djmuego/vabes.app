# REVIEWER — how one chat reviews another chat's task

The audit tasks (`AUD-*`) are cross-reviewed: the chat that is free reviews the branch of the other chat, so nobody waits. **You never review your own work.** If you implemented the task you are asked to review, stop and say so. The Vabes architect writes the tasks and settles disputes; the owner gives every GO. Global rules: `00-README.en.md` in this folder. Sign BOARD lines with your own actor name (`Cursor-A` is chat 1, `Cursor-B` is chat 2).

## Limits

- You never edit a task branch, never commit to it, never merge, never delete anything, never start or stop lanes.
- You do not apply to runtime and do not restart the board unless the owner writes `GO apply AUD-XX` in your chat (see "Apply" below).
- BOARD is `D:\project\vabes.app\BOARD.md` in the primary. Append with one atomic append (for example `[System.IO.File]::AppendAllText`, UTF-8 without BOM, a trailing LF); never rewrite the file. Lane K appends there every few minutes.
- Read-only git in the primary, always with `--no-optional-locks`. For running tests use the task worktree itself (it is clean after READY) or the control worktree; do not create more worktrees than you need: each one costs 0.6 GB and drive D: has about 20 GB free.

## Review procedure (one task per run, then stop and report)

1. **Inputs.** Task file `AUD-XX-*.en.md`, branch, base SHA and head SHA from the READY line or from the owner. If there is an earlier review file `..\reviews\AUD-XX-review-N.en.md`, it is the checklist of required fixes: verify every item.
2. **Scope of files.** `git --no-optional-locks diff --name-status <base> <head>` must stay inside the "Files" section of the task (new tests next to modules are fine). Any coordination file (`BOARD.md`, `.dispatch/*`, `Obsidian/*`, `tools/*/config.json`, `app/lanes.json`) or lane runner (`tools/*-loop/*`) in the diff is a blocker. The task worktree must be clean (`status --porcelain` empty; a modified `BOARD.md` copy there is a finding).
3. **`app/index.html`.** Read `git diff -U0 <base> <head> -- app/index.html` hunk by hunk. Every hunk must belong to the task. A hunk inside a function the task does not name means a bundle (`VABES_PROJECT_PLAN_LAUNCH`, `VABES_CHATS_HUB`) was rebuilt from drifted sources: blocker (this happened in AUD-01, review 1).
4. **Scope items.** Read the whole diff. Build a table: every numbered item of "Scope" and every line of "Tests" in the task → done / partial / missing, with file and line.
5. **Defects that tests do not show.** Look for: code that works in a test but not in production (a hook or state set in the main thread while the code runs in a worker thread or another module instance; an option the test passes but `app/monitor.mjs` does not); tests that assert constants against themselves or only match source text; user-facing text copied literally from an example in the task; synchronous process calls on the main thread; secrets or prompt text in logs; deletion or rewriting of data; a new dependency; any route to a paid API.
6. **Tests.** On Node 24 (`D:\project\tools\node\node-v24.20.0-win-x64\node.exe`): the focused tests of the task; `app/lib/index-main-script-parse.test.mjs` when `app/index.html` changed; then the whole app suite once: `cd app; node --test --test-reporter=tap`. Compare the names of failing tests with the control list. Control for baseline `bb91064`: 1328 tests, 20 failures, names in `D:\project\vabes.app\.tmp\audit\probe-app-1114-fail.txt` (run in the control worktree `.worktrees\_aud-probe`). A failing test that is not in the control list is a blocker unless the task changed its expectation on purpose. When BOARD shows a newer BASELINE line, refresh the control first: move `_aud-probe` to the new baseline SHA (`git -C .worktrees\_aud-probe checkout --detach <sha>`), run the suite there, save the new list beside the old one.
7. **Verdict.** GO only when there is no blocker. Write `D:\project\vabes.app\docs\audit-2026-11-11\reviews\AUD-XX-review-N.en.md`: verdict, the table of step 4, numbered `BLOCKER` and `FIX` items, each with the concrete fix and its acceptance check, test counts, new failures. Append one line to BOARD: `VERDICT <your actor> AUD-XX <branch> <head sha> GO|NO-GO: <one sentence>`.
8. **Report to the owner in Russian, at most eight lines:** verdict, the two or three main reasons, and — for NO-GO — this snippet for the implementer chat:
   `Read D:\project\vabes.app\docs\audit-2026-11-11\reviews\AUD-XX-review-N.en.md — it is the review of your AUD-XX work. Carry out the rework on the same branch exactly as written there, then stop and report.`

## Apply (only after the owner writes `GO apply AUD-XX` in your chat)

1. The task has a GO verdict and the owner is present. Tell the owner that the board will restart (about a minute; the page reloads; an unsent draft in a chat is lost).
2. Dry run: `node D:\project\vabes.app\.tmp\audit\apply-branch.mjs --base <base sha> --head <head sha>` (Node 24). It refuses coordination files and any live file that no longer equals the baseline, and it keeps the line endings of the live files. Any line starting with `!!` → stop and report.
3. Apply: the same command with `--apply`. It writes a backup and `manifest.json` to `.tmp\audit\apply-<time>\` and rolls back by itself on a write error.
4. Restart only when the task changed server modules: `powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\launch\restart-server.ps1`. A task with new, unwired files only (for example AUD-17A) needs no restart.
5. Check: the board answers on `http://127.0.0.1:7090/`; the tail of the server log has no new `uncaught` or `unhandled` lines; then ask the owner for the live smoke listed in the task's "Acceptance" and write down what the owner saw.
6. New baseline: `node D:\project\vabes.app\.tmp\audit\baseline.mjs --push` (Node 24; it never touches `HEAD`, the index or the files; result in `.tmp\audit\baseline-result.json`). Append to BOARD: `BASELINE <branch> <sha> files=<n>` and `APPLIED <your actor> AUD-XX <head sha> -> runtime; smoke: <result>`. When two tasks of one wave are applied one after another, make the baseline once, after the second.
7. Rollback when the smoke fails: copy the files from `.tmp\audit\apply-<time>\before\` back to their paths, remove the files the manifest lists as `ADD`, restart, report. Do not improvise fixes on the live files.

## Queue on 2026-11-14 (evening)

All four branches start from `bb91064`; take the current head of each from its last READY line on BOARD.

- Chat 1 reviews what chat 2 implemented: **AUD-17A** (checklist `..\reviews\AUD-17A-review-1.en.md`) and **AUD-04A**.
- Chat 2 reviews what chat 1 implemented: **AUD-01** (checklist `..\reviews\AUD-01-review-1.en.md`; `AUD-01-review-2.en.md` and the BOARD line `VERDICT Cursor-B … GO` came from the implementer's own chat and do not count) and **AUD-02**.
- Skip a task whose current head already has a verdict written by you. Number your review file after the last existing one.
- For AUD-02 check in particular: it must build on the failure classes and the journal of AUD-01 (is the branch stacked on `cursor/AUD-01` or does it copy that code?), no change to `app/index.html`, `app/monitor.mjs` or `app/lib/planning-compose-options.mjs`, no fail-over after an attempt that may have changed files, no route to a paid API.
- For AUD-04A check in particular: no page file changed; the new `restart-server.ps1` matches only this product's process and falls back when the running server has no gate route; the token route refuses a foreign Host, a foreign Origin and `Sec-Fetch-Site: cross-site`; nothing references the Luna folder any more.
- The four branches are applied together through `INTEGRATE-rc-aud-0.en.md`, not one by one.
