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
2. A dirty primary is normal for the live folder and is not a reason to skip the apply: only the dry run decides. Dry run: `node D:\project\vabes.app\.tmp\audit\apply-branch.mjs --base <base sha> --head <head sha>` (Node 24). It refuses coordination files and any live file that no longer equals the baseline, and it keeps the line endings of the live files. Any line starting with `!!` → stop and report.
3. Apply: the same command with `--apply`. It writes a backup and `manifest.json` to `.tmp\audit\apply-<time>\` and rolls back by itself on a write error.
4. Restart only when the task changed server modules: `powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\launch\restart-server.ps1`. A task with new, unwired files only (for example AUD-17A) needs no restart.
5. Check: the board answers on `http://127.0.0.1:7090/`; the tail of the server log has no new `uncaught` or `unhandled` lines; then ask the owner for the live smoke listed in the task's "Acceptance" and write down what the owner saw.
6. New baseline after every apply, also after a single branch applied on its own: `node D:\project\vabes.app\.tmp\audit\baseline.mjs --push` (Node 24; it never touches `HEAD`, the index or the files; result in `.tmp\audit\baseline-result.json`). Append to BOARD: `BASELINE <branch> <sha> files=<n>` and `APPLIED <your actor> AUD-XX <head sha> -> runtime; smoke: <result>`. When two tasks of one wave are applied one after another, make the baseline once, after the second.
7. Rollback when the smoke fails: copy the files from `.tmp\audit\apply-<time>\before\` back to their paths, remove the files the manifest lists as `ADD`, restart, report. Do not improvise fixes on the live files.

## Queue on 2026-11-14 (night)

Base: `baseline/primary-20261114-2153` (`461b97d`). Control list: `D:\project\vabes.app\.tmp\audit\probe-app-2153-fail.txt` (1395 tests, 20 failures). Take each head from its last READY line on BOARD.

- **AUD-05** (implemented by chat 2, `Cursor-B`) — reviewed by chat 1 (`Cursor-A`). The READY came four minutes after the CLAIM for a task with four sections, so check completeness before quality. A module with tests and no call site counts as missing. Section by section:
  - A: is `authorizeLocalRequest` called at the top of the server handler in `app/monitor.mjs`? Are `/` and `/api/status` refused for a foreign Host (start nothing live: use the tests, or a throwaway server on another port if the code allows it)? Were the copy-pasted checks in the listed modules replaced? How was it verified that the widget, the companion, the launch scripts, the Vabes MCP board-status tool and the three read-only Luna origins still work?
  - B: `safeChildEnv` is used by the architect CLI spawn and by `chats-terminal.mjs`; no spawn combines `shell: true` with prompt text and the test fails when that is broken; prompts on stdin for Claude and Codex; the paid-mode stop.
  - C: `architectMode` is validated on the server; every flag of the table was verified on the installed CLI version (evidence in the report: the `--help` lines or a dry run). A flag copied from the task text without that evidence is a blocker — the task itself demands the check. Page chip: if `app/index.html` changed, exact replacement only and no bundle rebuild. The advice-mode prompt does not promise write access.
  - D: the registry rule and the warning flag for existing records.
  - Anything left out must be named as deferred in the READY line. A silent omission is a blocker.
- **FIX-rc0** (implemented by chat 1) — reviewed by chat 2 (`Cursor-B`): no word of the prompt in `detail` (fixture with an echoed prompt); the public projection has no `detail` key; `version` in status equals `package.json` (7.3.2); a changelog entry; nothing else changed.
- **CYCLE-TERMINALS-AUTO-1** (chat 3; `D:\project\vabes.app\plans\cycle-terminals-auto-open-for-cursor.en.md`) — reviewed by chat 1 or chat 2, whoever is free. Gate: no path from mode `attach` to `startLane`, STOP files untouched, the all-projects scope lists registered projects only.
- Chat 3 may take a review of AUD-05 or FIX-rc0 when it is free first: it implemented neither.
- The branches of this wave are applied together through `INTEGRATE-next.en.md`.
