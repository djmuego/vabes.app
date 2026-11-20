# AUD-17C — The board starts by itself and comes back after a crash (slice of AUD-17)

Priority: P1 · Block 4 · Parent: `AUD-17-supervisor-disk-cleanup-escalation.en.md`, items 7 and 8 · Finding: O-04 · Depends on: the newest BASELINE line on BOARD (it contains AUD-04A: one Node resolver, single instance, restart gate) · Runs in parallel with anything that does not touch `launch\*` · Global rules: `00-README.en.md`

## Goal

After the owner signs in to Windows the board is running without a click and without a window, and if the board process dies it is started again within six minutes. Nothing is installed by this task: it delivers the scripts; the owner installs them with one command.

## Scope

1. **Start without a window and without a browser.** Add a switch `-NoWindow` to `launch\start-monitor.ps1`: start the board hidden, do not open a browser, do not tidy the desktop folder. Without the switch the script behaves as today.
2. **Watchdog script.** New `launch\board-watchdog.ps1`: ask `http://127.0.0.1:7090/api/status` with a 5-second limit; when the board answers, exit silently; when it does not, call `launch\recover-monitor.ps1` (or `start-monitor.ps1 -NoWindow` if recover does more than a start — read it and decide, and say which in the report). It never starts a second instance: the single-instance rule of AUD-04A stays the last guard. One line per action in `.tmp\board-watchdog.log` (time, what was seen, what was done). After three failed starts within 30 minutes it stops trying for 30 minutes and writes one file `.tmp\board-watchdog-alert.txt` for the owner.
3. **Installer.** New `launch\install-autostart.ps1` for the current user, without elevation: registers two Task Scheduler tasks named `Vabes Board Start` (at logon: `start-monitor.ps1 -NoWindow`) and `Vabes Board Watchdog` (every 5 minutes: `board-watchdog.ps1`), both hidden. `-WhatIf` prints both task definitions and changes nothing; `-Remove` deletes both tasks and nothing else. Running it twice does not create duplicates.
4. **Paths.** No machine-specific path inside the scripts except through the resolver of AUD-04A and the script's own folder.

## Out of scope

Installing the tasks on the owner's computer; a Windows service; starting or supervising lanes; changes to `app\*`; the disk guard and the escalation ledger wiring (AUD-17B).

## Mode

IMPLEMENT in a worktree: `git worktree add .worktrees\cursor-AUD-17C -b cursor/AUD-17C <newest baseline branch from BOARD>`.

## Files

`launch\start-monitor.ps1` (the switch only), `launch\board-watchdog.ps1` (new), `launch\install-autostart.ps1` (new), tests beside the existing script tests under `app\lib\` (text and dry-run checks; no task is registered and no process is started in tests).

## Tests

- `install-autostart.ps1 -WhatIf` prints two definitions with the expected names, triggers and hidden setting; a marker file proves nothing was registered.
- The watchdog with an injected "board answers" result does nothing; with "no answer" it calls the start command once; the back-off after three failures holds for 30 minutes (injected clock).
- `start-monitor.ps1 -NoWindow` contains no call that opens a browser or a console window.
- No path of another project and no drive letter outside the resolver.

## Acceptance (PASS), owner-present after apply

The owner runs `launch\install-autostart.ps1`, signs out and in: the board is up, no window appeared. The owner ends the board process: it is back within six minutes and `.tmp\board-watchdog.log` has the line. `install-autostart.ps1 -Remove` leaves no task behind.

## Stop conditions

Registering the tasks would need administrator rights; `recover-monitor.ps1` would stop or restart lanes as a side effect (then use the plain start and report it).
