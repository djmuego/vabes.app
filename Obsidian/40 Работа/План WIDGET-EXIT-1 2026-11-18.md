# Plan WIDGET-EXIT-1 — owner can fully quit / restart Vabes (2026-11-18, lane O)

Source: BOARD.md 2026-11-18T17:55 OWNER TASK WIDGET-EXIT-1, 18:05 AMENDMENT (P0-owner), 17:50 ASSIGN (Lane-K, reviewer Lane-S).
Reuse check: no library needed — reuse `launch/restart-server.ps1` for restart and the existing process-match logic in it for stop; no new dependency.

## Goal
The owner can, from the tray menu AND from the board page, (a) restart Vabes and (b) quit Vabes completely. "Completely" = no Vabes `node monitor.mjs` process remains and NOTHING brings the board back by itself until the owner starts it again (`Control\Board.cmd`). Running cycles (loop lanes) are never stopped.

## Architect warning (must be in the slice)
`launch/board-watchdog.ps1` polls `/api/status` and runs `recover-monitor.ps1` after 3 failed probes; autostart (`install-autostart.ps1`) may also relaunch. Without a quit marker the board is resurrected within minutes and the owner's "quit" silently fails. Therefore:
- Quit writes `.tmp\owner-quit.json` `{ "at": <ISO>, "by": "tray|board" }` BEFORE stopping the server.
- `board-watchdog.ps1` and `recover-monitor.ps1`: if the marker exists → log `owner-quit, skip` and exit 0 (no recover, no alert).
- `start-monitor.ps1` / `Control\Board.cmd` (explicit owner start) delete the marker first. Restart never writes the marker.

## Files / contracts
- `widget/VabesWidget.cs` (menu at ~line 409): after a separator add «Перезапустить Vabes» / "Restart Vabes" and «Выйти из Vabes полностью» / "Quit Vabes completely"; each with a one-click confirm. Quit confirm text (RU): «Табло и виджет закроются. Циклы продолжат работать. Запустить снова — Control\Board.cmd». Restart → runs `launch/restart-server.ps1` hidden. Quit → `POST /api/app/quit` (below); if the server does not answer in 3 s → run `launch/stop-board.ps1`; then the widget closes itself.
- New `launch/stop-board.ps1`: writes the marker, stops only the exact Vabes `monitor.mjs` processes (same match as restart-server.ps1, never `node.exe` broadly, never cycle processes), exit 0 when nothing is running.
- `app/monitor.mjs` (+ a small `app/lib/app-quit.mjs`): `POST /api/app/quit` and `POST /api/app/restart`, loopback + existing board auth only; quit writes the marker, replies 200, then exits the process after the reply flushes; restart spawns restart-server.ps1 detached. Neither route calls any cycle-stop function.
- Board page: one menu entry in the header power/settings menu with the same two actions and the same confirm text; page keeps the draft per AUD-04B on restart.
- Watchdog/recover/start scripts: marker handling as above.

Lane-D note: `widget/**`, `launch/**`, `app/index.html`, `app/monitor.mjs` are lane-D files. The owner's direct P0 order (18:05) plus the chief-architect ASSIGN (17:50) authorise Lane-K for exactly the files above in this item only; no other lane-D edits.

## Slices (Lane-K implements, Lane-S reviews; ≤ 400 lines each)
1. **WIDGET-EXIT-1a — server + scripts** (~250 lines): `app-quit.mjs`, two routes in `monitor.mjs`, `stop-board.ps1`, marker in watchdog/recover/start. Tests: route test (quit writes marker and never calls the cycle-stop API — guard via spy/grep test that `app-quit.mjs` imports no cycle-control module); watchdog fixture with marker present → no recover call (use existing `-TestStatus Down -TestSkipRecover` params); start clears marker.
2. **WIDGET-EXIT-1b — tray + board page** (~150 lines): menu items, confirms, RU/EN labels, fallback to stop-board.ps1. Tests: menu-model test (items present, order, separator, confirm required); guard test that neither handler references any cycle stop; board-page menu test.

## Acceptance (owner)
Quit from tray → within 10 s no Vabes `monitor.mjs` process; wait 35 min → still none (watchdog respected the marker); cycles kept running (lane logs advance). `Control\Board.cmd` → board back, marker gone. Same from the board page. Restart from either place → board back within 20 s, draft kept.

PLAN READY
