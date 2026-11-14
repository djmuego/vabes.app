# CYCLE-TERMINALS-AUTO-1 — every running cycle has its own terminal tab inside Vabes (W198)

Vabes architect, 2026-11-14. Owner's wish of 2026-11-14: «Нужно, чтобы внутри терминалы открывались, когда циклы запускаются, — каждый цикл в своём терминале, относящемся к проекту». Related: W155 (terminal inside Vabes, no pile of windows), W157 (live agent activity), W195 (shared workspace for the Vabes chat, own workspace per project). Global rules for the executor: `docs/audit-2026-11-11/prompts/00-README.en.md`.

## What exists today (checked on the live code, 2026-11-14)

- `app/lib/chats-terminal.mjs` keeps terminal sessions in memory. A shell session is a PowerShell under node-pty. A cycle session is read-only and shows the output of a lane: `action: 'run-cycle'` with `mode: 'cycle' | 'once'`.
- `terminalCycles` in `app/monitor.mjs`: `list(project)` returns the lanes with `active`; `open(project, id, mode)` attaches when the lane is running and otherwise **starts** it. Output comes from `app/lib/terminal-cycle-feed.mjs` (loop log and iteration logs, secrets masked).
- `app/chats-terminal-ui.js`: tabs per session, a lane selector and the buttons «Одна итерация» and «Цикл». Opening the output of a running cycle is a manual action.
- Limit: 12 cycle sessions for all projects together (`SESSIONS_PER_KIND`). In the all-projects scope (the Vabes chat) lanes are not listed and `run-cycle` is refused.
- Lanes are separate processes and survive a board restart; terminal sessions do not.

## Goal

While a cycle runs, its live output is visible in its own terminal tab inside Vabes, in the workspace of its project, with no manual step. The feature only watches: it never starts or stops a cycle.

## Scope

1. **Attach-only mode on the server.** New mode `attach` for `run-cycle`. It returns the existing cycle session of that lane, or creates a read-only session attached to the running lane. A lane that is not running → `409 cycle-not-active`. This mode never starts a lane, never removes a STOP file and never touches the launch gates: in `terminalCycles.open` return before any launch code when `mode === 'attach'` and the lane is not active. `chats-terminal.mjs` accepts the new mode.
2. **Auto-open in the page.** In `chats-terminal-ui.js`, on mount and on every roster refresh: for each lane with `active: true` and no cycle tab, call `run-cycle` with `mode: 'attach'`. New tabs open in the background; the selected tab changes only when nothing is selected. A tab the owner closed is not reopened while that run of the cycle lasts (remember the lane and its start in memory); a later start of the same cycle opens a tab again.
3. **Tabs.** Label = the lane name. State mark: live output or finished. A finished cycle tab stays until it is closed and is the first to be replaced when the limit is reached (the existing `finishedTab` rule).
4. **Vabes chat (all-projects scope).** `GET` in that scope returns the lanes of all registered projects, each with its project key and name. The page groups the cycle tabs by project. Attach uses the lane's own project. The start buttons stay unavailable in this scope.
5. **Limits and cost.** Cycle sessions: 12 per project and 40 in total instead of 12 in total. A cycle tab that is not selected must not read logs: confirm that `updateCycle` runs only on a request for that session, and add a test.
6. **After a board restart** the tabs come back through step 2. Nothing is persisted.
7. **Start from the board.** Starting a cycle with the existing buttons (project page, batch start) needs no extra step: the tab appears at the next roster refresh, within 5 seconds, in the terminal of that project. Add one hint line near the lane selector: «Вывод запущенных циклов открывается сам» / "Output of running cycles opens by itself".

## Out of scope

Typing into a cycle; running cycles inside node-pty (they would die with the board); stopping a cycle from its tab (W158); the lane runners under `tools/*-loop/`; the cycle child chat (`CHAT-CYCLE-CHILD-1`); a redesign of the terminal panel; `app/index.html` unless the hint line lives there (then exact replacement only).

## Files

`app/lib/chats-terminal.mjs` and its test; `app/monitor.mjs` — only inside `terminalCycles` (attach guard, lanes for the all-projects scope); `app/chats-terminal-ui.js`; a UI test with a fake `fetch`.

`app/monitor.mjs` is also edited by AUD-03 (status cache, lag monitor). The regions do not overlap. Run this task after AUD-03 is applied, or in parallel with the integrator merging both.

## Tests

- `attach` on a lane that is not running → `cycle-not-active`; the injected `startLane` is never called and the STOP file is untouched.
- `attach` on a running lane twice → the same session.
- Roster with two active lanes → two `attach` calls, no focus change when a tab is selected; a closed tab is not reopened while the lane stays active; it is reopened after the lane stopped and started again.
- All-projects scope lists lanes of two fixture projects with their project keys; `run-cycle` with `mode: 'cycle'` or `'once'` is still refused there.
- Limits: the 13th cycle session of one project replaces a finished one or is refused; another project is not affected.
- An unselected cycle tab causes no log read.

## Acceptance (PASS), owner-present

Start two cycles of one project and one cycle of another with the usual buttons. Within 5 seconds each has its own tab in the terminal of its project; the Vabes chat shows all three, grouped by project. Closing a tab does not stop the cycle and the tab does not come back by itself. Restart the board: the tabs return. Stop a cycle: its tab is marked finished. With no cycle running no tab appears and nothing starts.

## Safety

This feature must not be able to start a cycle. The test of the first bullet is the gate: a reviewer who sees any path from `attach` to `startLane` gives NO-GO.

## Stop conditions

`app/monitor.mjs` is under an active claim for the same region; attach cannot be told apart from start without changing the runners; the all-projects scope would expose lanes of a folder that is not a registered project.
