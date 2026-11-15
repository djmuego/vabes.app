# DEEP-CHECK — second review with evidence, for the fast work of the night

Author: Vabes architect, 2026-11-15. Reason: during the first hour of the night whole tasks went from CLAIM to READY in three to twelve minutes and their reviews took two to three minutes each. That is enough to run the suite, not to read the code. The four branches below delete folders, authorise requests, start processes or show data from other programs; they go to the live board only after this check.

Who: any chat that did not implement the branch. A chat that wrote the first, short review of it may do the deep check: the list below is new work, not a repeat.

## Procedure (per branch)

1. Move your review worktree to the head: `git -C .worktrees\_review-<you> checkout --detach <sha>`.
2. Do every numbered check of the branch's list. For each one write an evidence line: the exact command or `file:line`, and what you saw. "Looks fine" is not evidence. A check you could not do is written as `NOT VERIFIED: <why>`.
3. A **mutation check** means: break the named rule in the product file inside the review worktree, run the named test, see it fail, then `git checkout -- <file>`. If the test still passes with the rule broken, the test is worthless: that is a finding.
4. Result file `..\reviews\<TASK>-review-deep.en.md`: the table of checks with evidence, then numbered BLOCKER and FIX items with the concrete fix. BOARD line: `VERDICT <you> <task> <branch> <full sha> GO (deep)` or `NO-GO (deep): <one sentence>`. One `NOT VERIFIED` on a check marked **must** makes the verdict NO-GO.
5. `git status --porcelain` of the review worktree is empty when you finish.

## AUD-17D — `cursor/AUD-17D`, head `9212003adec2a5c7bc08f22b1159ece375b1d0c2` (deletes folders)

1. **must** No removal of a directory tree by our own code. Search the new files (`app/lib/project-cleanup.mjs`, `app/lib/monitor-project-cleanup-api.mjs`, `app/project-cleanup-ui.js`) for `rmSync`, `fs.rm`, `rm(`, `rmdir`, `unlink`, `Remove-Item`, `rd /s`, `del /`, `recursive`. List every hit with its line and say what it removes. Allowed: unlinking a junction or symbolic link, without recursion.
2. **must** `git worktree remove` is never called with `--force` or `-f`; list every place where the argument array is built.
3. **must** Mutation checks, one by one, for the rules of "What counts as rubbish": changed or untracked files; ignored data outside the reproducible list; locked; keep list; used within 24 hours; named on BOARD within five days; folder outside the project root. For each rule name the test that failed when the rule was broken.
4. **must** The junction case: the test exists, is not skipped on this computer, and after the removal the marker file behind the junction is still there. Give the test name and its output line.
5. **must** Apply checks each item again right before removing it: the test where an item becomes dirty between scan and apply; mutation: remove the second check, the test must fail.
6. **must** The apply route refuses: a plan older than ten minutes; a wrong `confirmCount`; a second apply of the same job; a missing `x-vabes-owner-action` header. Mutation for the header check and for the expiry check.
7. **must** All three routes go through `authorizeLocalRequest` with the token required; a GET can never start a removal. Show the lines.
8. **must** No other caller: search the repository for `project-cleanup` outside the three new files, their tests, the hook in `app/monitor.mjs` and the page. A hit in an MCP tool list, an owl action or an architect tool is a blocker.
9. **must** Names from the disk reach the page as text. Branch and folder names may contain `<` and `>`. In `app/project-cleanup-ui.js` every place where a name, a branch, a reason or a git message is put into the page uses `textContent` (or an escaping helper that the project already has); list the lines. One `innerHTML` with such a value is a blocker: it would run inside the board, next to the token.
10. The rescue ref for a detached tip that no ref reaches: test name and result.
11. No synchronous process call (`spawnSync`, `execSync`, `execFileSync`) in the new modules; read-only git calls carry `--no-optional-locks`.
12. `git diff -U0 11065ac 9212003 -- app/index.html`: only the header button and the line that loads the script.
13. Two projects in one fixture: a scan of project A never lists a worktree of project B.

## AUD-03 — `cursor/AUD-03`, head `dd779a694fcd12d24998ecd2f4c795de5c08df00` (server core)

1. **must** The status cache and callers that change the object. List every call site of the cached status function. Does any caller add or change a field of the returned object (per request, per token, per client)? With a shared cached object that leaks between requests. Show the lines or state "none" with the search you ran.
2. **must** Does `/api/status` answer differently with and without a token? If yes, show that the cache and the ETag cannot hand an authorised body to a request without the token.
3. **must** The guard test for synchronous process calls: open its allowlist. An entry that covers a whole folder, or an entry without a reason, makes the guard empty: finding. Give the number of entries.
4. **must** The executable chosen for each channel is the same as before: compare the candidate order of the old `resolveExecutable` with the new asynchronous resolver, line by line; any difference is a blocker (the task's stop condition).
5. Cache of the CLI lookup: a failure of class `not-installed` or a spawn error empties it (test name); the worker uses `resolvedExecutable` and runs no `--version` (test name).
6. Timers of the lag monitor and of the caches are `unref()`-ed or stopped on shutdown, so tests and the restart gate do not hang. Show the lines.
7. The `mcp-host` handshake test runs and passes on this head (not skipped): test output line.
8. Log dedupe: three passes with a missing binary write one line (test name).

## AUD-12 — `cursor/AUD-12`, head `c721cb52445ca19400038ec245c8dd3e16649c2c` (stands on AUD-03)

1. **must** No user file is rewritten silently: search for writes to `mcp.local.json` and to client configuration files; each write must sit behind an explicit owner action. List them.
2. **must** `MCP/install-vabes-mcp.ps1 -WhatIf` changes nothing (fixture hash before and after, test name); `-Remove` deletes only the entry the helper created; no server code calls the helper (search).
3. **must** Names, states and error texts in the two new Settings tables are put into the page as text, not through `innerHTML`: list the lines. Error text comes from other programs.
4. An old `mcp.local.json` with `cursor` and `codex` rows still loads (test name). Both ids `vibes-app` and `vabes` resolve to the built-in server (test name).
5. The built-in server exits after its parent is killed: the test runs on this computer and passes (not skipped).
6. `git diff -U0 dd779a6 c721cb5 -- app/index.html`: only the connections panel of Settings.

## AUD-16 — `cursor/AUD-16`, head `63091340370fc6ff81563fa51f409ef6e00a4251` (stands on AUD-12)

1. **must** `GET /api/diagnostics` goes through `authorizeLocalRequest` with the token required: lines and the test without a token (403).
2. **must** Masking: a fake token put into a journal detail appears neither in the route output nor in the copied report (test name; mutation: switch the mask off, the test must fail).
3. **must** The copied report holds no user name and no absolute path outside the project folders (test name).
4. Ledgers and journals are read from the end with a bound (last N lines), not whole, on every request: show the reading code.
5. Missing data is shown as «нет данных», never as a made-up value: list the places.
6. Table cells with text from logs use `textContent`: list the lines.
7. `git diff -U0 c721cb5 6309134 -- app/index.html`: only the new Settings tab and its script.
