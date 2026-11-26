# LOOP-WAKE-1 — an idle loop wakes when work appears; a limit or a lost login no longer ends a loop

Priority: P0 (the owner, 2026-11-26: "надо, чтобы циклы перестали тупить") · Strong reviewer required (it decides when unattended processes run) · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What the owner sees

The cycles are started and nothing moves. A task is put into the queue and the implementer picks it up three hours later. A candidate is ready and its reviewer sleeps for two hours. A provider reaches its limit, the cycle ends, and it stays dead until he notices and starts it by hand.

## Cause (the three loop logs of 2026-11-18…26, 197 hours, and the loop scripts)

1. **The idle sleep is deaf.** After `RESULT: IDLE` a loop runs `Start-Sleep -Seconds ($cfg.idlePauseMinutes * 60)` (`tools\cursor-loop\cursor-loop.ps1:137`, `tools\claude-sonnet-loop\cursor-loop.ps1:145`, `tools\codex-loop\cursor-loop.ps1:164`), and the board raises that pause from 30 to 180 minutes after repeated idles (`idleBackoffTick`, `app/monitor.mjs`). During the sleep the loop sees nothing: not a new queue row, not a READY, not a ruling, not even its STOP file. Measured: Lane-K worked 7.2 hours and slept idle 116; Lane-S worked 5.0 and slept 79. On 26.11 a queue written at 16:20 was first read by Lane-K at 19:06, and its READY of 19:12 waited for a reviewer asleep until 20:47.
2. **A limit or a lost login ends the loop for good.** A run without a RESULT line counts as a failure unless its output matches the network pattern (`:128`, `:136`, `:155` of the three files); three in a row end the loop (`too many failures in a row`). Codex's `You've hit your usage limit … try again at Dec 21st, 2026 8:11 PM` and Claude Code's `Failed to authenticate: this login reached its time limit and cannot be renewed` are not in that pattern. Lane-S ended five times on three failed runs and Lane-C four times — the ones checked were a session limit (18–19.11), an expired login and a usage limit (25–26.11); each time the lane stayed dead until the owner started it.

## Goal

An idle loop costs no tokens while it waits and starts its next iteration within a minute after work for it appears. A loop whose provider is at its limit, or whose login has expired, stays alive, waits, and continues by itself when the provider answers again.

## Scope

1. **Waiting without tokens** — new `tools/lib/loop-wait.mjs`, pure logic plus a thin command line, Node 24, no dependency, no network, no child process:
   `node loop-wait.mjs --minutes <n> --stop <file> [--watch <file>]… [--board <file> --board-pattern <regex>] [--step <seconds, default 20>]`
   - At start it notes the size and time of every `--watch` file and the size of the board file. Every step: the stop file exists → exit code 12; a watch file differs in size or time, has appeared or has gone → exit code 10 and one line `woke: <file name>`; the board file has grown → read only the bytes added since the last look, split into whole lines (keep an unfinished last line for the next look), and when a new line matches the pattern → exit code 11 and one line `woke: board <first 120 characters of the line>`; the board file has shrunk → start again from its new end, no wake; the minutes have passed → exit code 0.
   - A file that cannot be read is skipped for that step, never an error. An invalid pattern or a missing `--minutes` → exit code 2 before any waiting.
2. **What a failed run was** — new `tools/lib/loop-classify.mjs`: `node loop-classify.mjs <iteration log>` prints one word and exits 0: `limit` (a usage or session limit: `usage limit`, `hit your … limit`, `limit reached`, `try again at`), `login` (`Failed to authenticate`, `login … expired`, `reached its time limit`, `Please run /login`, `not logged in`), `network` (the present pattern of the scripts), `none`. A Codex log repeats the whole prompt at its top: the prompt text must not decide. Look only at what follows the repeated prompt, or use patterns that no prompt file of `tools\*-loop\` can match; a test pins this with the real prompt files.
3. **The three loop scripts** (`tools\cursor-loop\cursor-loop.ps1`, `tools\claude-sonnet-loop\cursor-loop.ps1`, `tools\codex-loop\cursor-loop.ps1`), the same change in each:
   - A function `Wait-Loop([int]$minutes)`: when `wake.json` beside the script exists and its `node` file exists, it runs `loop-wait.mjs` with the values of `wake.json` and the loop's own STOP file, hidden, waits for it, logs `woke after <m> min: <its line>` for the codes 10 and 11, and returns; code 12 → the loop logs `STOP file found - exiting.` and ends as it does today at the top of an iteration. Without `wake.json`, without the node file, or when the helper fails to start: `Start-Sleep` exactly as today.
   - The idle sleep and the "daily cap reached" sleep call `Wait-Loop`. The pause between two working iterations stays `Start-Sleep`.
   - After a run with `RESULT: none`: ask `loop-classify.mjs` (when the node of `wake.json` exists; otherwise the present network pattern alone). `network` → as today. `limit` or `login` → no failure is counted; log `provider limit - waiting 30 min (<n>)` or `login expired - waiting 30 min (<n>)`; `Wait-Loop 30`; next iteration. After 96 such waits in a row (two days) the loop ends with `provider unavailable for 48 h - exiting.` A run that gives a RESULT resets the count.
   - Nothing else in the scripts changes: arguments, prompts, caps, timeouts, the single-instance check, the strong-model routing of the Codex script.
4. **`wake.json`** beside each script — a new file, so that `config.json`, which the board rewrites, stays untouched:
   `{ "node": "D:\\project\\tools\\node\\node-v24.20.0-win-x64\\node.exe", "watch": ["docs\\audit-2026-11-11\\lanes\\QUEUE.en.md", "docs\\audit-2026-11-11\\night-1115\\RULINGS.en.md"], "board": "BOARD.md", "boardPattern": "<per lane>" }` — paths relative to the `workdir` of `config.json`. Patterns: Lane-K ` (VERDICT|BASELINE) `; Lane-S and Lane-C ` (READY|BASELINE) `.

## Out of scope

The board's idle back-off and its guard (`app/monitor.mjs`). `config.json` of any loop. Daily caps and how idle runs count against them. The loops of other projects. Starting, stopping or restarting any loop — the new scripts take effect when the owner next starts a cycle. Any call to `/api/control`.

## Base, branch, mode

IMPLEMENT, Lane-K. Branch `cursor/LOOP-WAKE-1`; base — the BASELINE `baseline/primary-20261118-2200`, `5f97c9c01271607285f67fd26a45d0251ef41116` (the three scripts have not changed since 10.11, so the candidate applies to the live folder). It does not wait for row B2. Do not run a loop script in a test and do not start a CLI.

## Tests

- `tools/lib/loop-wait.test.mjs` (`node --test`; the clock, the sleep and the file reads are injected — no real waiting): time out; stop file; a watch file changed, appeared, gone; a board line that matches and one that does not; a line that arrives in two pieces across two steps (also a Cyrillic character cut in the middle); the board shrinks; an unreadable file; the invalid arguments.
- `tools/lib/loop-classify.test.mjs`: the two real messages above as fixtures (take them from `tools\codex-loop\logs\2026-11-26\iteration-153717-003.log` and `tools\claude-sonnet-loop\logs\2026-11-26\iteration-153608-002.log`), `You've hit your session limit · resets 7:10pm (Asia/Singapore)`, an `[unavailable]` log, an ordinary run without a RESULT line, and a Codex log whose repeated prompt contains the words "limit" and "login" while its end has none → `none`.
- `tools/lib/loop-scripts-parse.test.mjs`: each of the three scripts parses (`powershell -NoProfile -Command "[void][ScriptBlock]::Create((Get-Content -Raw -LiteralPath '<file>'))"`), contains exactly one `function Wait-Loop`, and no `Start-Sleep` is left on its idle line and its daily-cap line.
- Mutations that must fail a test: counting a `limit` run as a failure; waking on every board line regardless of the pattern; ignoring the stop file while waiting.
- The whole suite inside `app\`, 0 net-new against the control list of the base. The new tests live under `tools\lib\`: run them with `node --test tools/lib/loop-*.test.mjs` from the worktree root and give their counts in the READY line.

## Acceptance (PASS), owner-present after apply and a restart of the three cycles from the board

1. Cycle 16 is idle. A row is added to the queue: within a minute its log (`tools\cursor-loop\logs\loop.log`) says `woke after … QUEUE.en.md` and an iteration starts.
2. Cycle 16 writes a READY line: within a minute cycle 18 wakes (`woke after … board … READY …`).
3. Cycle 17 with Codex at its limit: the log says `provider limit - waiting 30 min (1)`, the cycle stays alive on the board, and no `too many failures` line appears.
4. The STOP button of the board stops an idle cycle within a minute.

## Stop conditions

`powershell` cannot be run inside your worktree: report it and deliver the Node part with its tests; the scripts wait for a ruling. A script of the base differs from the live script of the same name (compare by hash): report the difference and stop.
