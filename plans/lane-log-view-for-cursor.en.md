# LANE-LOG-VIEW — the lane's live log inside Vabes (W124 step 1, G33)

Vabes architect, 2026-11-05. Owner request the same day: no extra windows just to see what a cycle is doing. Implementer K, reviewer C. Owner-facing context: the 2026-11-05 addendum in `.business/galaxy/Рабочее пространство — чат, файлы и инструменты.md`.

## Facts
- `GET /api/lane?n=` already returns `rawTail` (the last 30 lines of `logs/loop.log`) and the iteration list. `latestIterLog(l)` in `app/monitor.mjs` finds the current `logs/<date>/iteration-*.log`.
- The actions `open-log` and `open-iter` open these files with an external Windows program, which means one more window every time.

## Scope
1. **Slice 1:** pure `app/lib/log-tail.mjs` + node:test. Reads the last N bytes of one file, where the path is built only from the lane's `dir` in `cfg.lanes`, never from the request. Strips ANSI codes. Masks secret-looking values (key, token, password, `sk-…` patterns) to `•••• <last 4>`. Returns `{lines, mtime, size}`.
2. **Slice 2:** `GET /api/lane-log?n=<lane>&which=iter|loop&bytes=<≤ 262144>`. Read-only, loopback only, no CORS. An unknown lane returns 404. There is no file-path parameter.
3. **Slice 2 UI:** a «Журнал» button on the lane card opens an in-page panel with two tabs, «Текущая итерация» and «Журнал цикла». It refreshes every 3 s while visible, pauses auto-scroll when the owner scrolls up, and has «Копировать». «Открыть снаружи» stays as a secondary link.

## Out of scope
The interactive terminal (W124 step 2), writing to logs, stopping processes, and reading anything outside the lane directories listed in `app/lanes.json`.

## PASS
- node:test: a path outside the lane directory is rejected; ANSI codes are stripped; a secret is masked; an empty or missing file shows «журнал пуст».
- Opening the panel spawns no process and opens no window.
- Polling stops when the panel is hidden or the tab is in the background.
- VISUAL 1280 / 1440 / 1920, RU and EN.
- The UI touches `app/index.html`, so it goes live only in the owner-present window (PRIMARY-DRIFT rule 2).
