# KEEP-AWAKE-MODES (W146) — plan for Cursor K

Owner decision 2026-11-04 (registry row W146). Author: chief architect. Reviewer: C (Codex), fallback S (Sonnet).

## Goal
One small top-bar control in the board with three states:
- `off` — «Выкл»: Windows sleeps as usual.
- `system` — «Не засыпать, экран гаснет»: `SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED)` = `0x80000001`.
- `display` — «Не засыпать, экран не гаснет»: `ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED` = `0x80000003`.

## Rules
- Never run `powercfg` writes, never touch power plans, the registry or the lid action. Read-only `powercfg /requests` is the manual check only.
- The request is held by ONE hidden helper process. The helper sets the flags, re-asserts them every 60 s, watches the monitor PID and exits when the monitor is gone, so Windows drops the request by itself. Switching mode = stop the helper, start it with the new flags. `off` = no helper.
- No visible window ever: `spawn(..., { windowsHide: true, detached: false })` plus `powershell -NoLogo -NoProfile -NonInteractive -WindowStyle Hidden` (NO-POPUP-1 rules).
- State lives with the board's own settings (same store as the attention settings), NOT in `app/lanes.json` (ENGINE-INTEGRATION never copies it).
- `/api/status` gets `machine.awake = { mode: 'off'|'system'|'display', since, onlyWhileLoops }`. Note: `power` is already the project power-lamp array — do not reuse that key.
- Optional setting «только пока работают циклы» (default off): with it on, the helper runs only while at least one lane is running.

## Slices (one per claim, worktree only, pure module + node:test first)
- **KA-1** `app/lib/keep-awake.mjs` + test: mode parse/validate, flags for each mode, helper argv builder, `shouldHold({mode, onlyWhileLoops, runningLanes})`. ≥ 10 cases incl. unknown mode → `off`, display ⊇ system, argv has `-WindowStyle Hidden` and `-NonInteractive`. No spawn in this slice.
- **KA-2** `app/keep-awake-helper.ps1` (P/Invoke `kernel32!SetThreadExecutionState`, 60 s loop, exits when `-ParentPid` is gone) + monitor wiring: start/stop helper, `/api/control {action:'awake', mode}` behind the existing `x-loops-token`, `machine.awake` in status. Tests with an injected spawner: switch spawns once and kills the old helper by its own PID; monitor exit path kills it; spawn options asserted hidden. Live wiring is applied only in the ENGINE-INTEGRATION window.
- **KA-3** top-bar button + three-item menu + tooltip («Компьютер не уснёт · экран погаснет» / «… · экран не погаснет» / «Компьютер может уснуть») + settings checkbox; icon shows the state; RU/EN labels. GO + VISUAL at 1280 / 1440 / 1920.
- **KA-4** (owner 2026-11-08, W146 addendum): separate **«Display off now»** control — one shot, monitors off immediately, PC keeps running; icon = monitor + power symbol; duplicate in project settings and cycle card; `POST /api/control {action:'display-off'}` or equivalent; does not change `machine.awake` mode; Windows API TBD (e.g. `SendMessage` SC_MONITORPOWER); no powercfg writes.

## Acceptance (owner)
`powercfg /requests` shows the Vabes helper under SYSTEM in `system` mode and under DISPLAY + SYSTEM in `display` mode; closing the board clears both; no window ever flashes.
