# NO-POPUP-1 — no visible console windows (plan for Cursor K)

Owner request 2026-11-03/04: console windows keep popping up on Windows. Author: chief architect. Reviewer: C, fallback S.

## Known facts
- The board itself launches lanes hidden (`app/monitor.mjs` `launch()`: `windowsHide: true` and `-WindowStyle Hidden`). Popups therefore come from CHILD processes.
- Candidates: `Start-Process` without `-WindowStyle Hidden` / `-NoNewWindow`; `cmd /c start`; `.cmd` launchers; agent CLIs (cursor-agent, codex, claude) spawning shells; release kits and stand scripts.

## Slices
- **NP-1 (read-only audit, no code changes).** Scan every spawn path:
  - Vabes: `app/**` and `tools/**`.
  - Each lane's loop script listed in `app/lanes.json`, for example `tools/*/cursor-loop.ps1` in Luna, WebMoon and Red Hub.
  - Luna release kit and stand: `D:\project\AI-Assistant-Luna\tools\**`, `D:\project\AI-Assistant-Luna\stand\**`.

  Output: one report `Obsidian/40 Работа/Отчёты циклов/NO-POPUP-1 audit 04.11.md` with a table: file:line · what is spawned · can it show a window (yes / no / unknown) · exact fix. Read only — never edit another project's files.
- **NP-2 (fixes in Vabes-owned files only).** Apply the fixes the audit found inside `D:\project\vabes.app` (hidden window flags, `-NonInteractive`, output to the lane log). For other projects, append ready patches to their architect inboxes: `D:\project\shared\architects\inbox\<architect>.md`. Their own loops apply them.
- **NP-3 (counter).** Board field `machine.popups24h`: a cheap probe that counts NEW visible top-level windows of powershell / cmd / conhost / WindowsTerminal. Shown on the board as «видимых окон за сутки» with target 0. Pure counting module + test first; wiring only in the ENGINE-INTEGRATION window.

## Rules
- No restart outside the ENGINE-INTEGRATION restart gate.
- Never stop processes by name — only own PIDs.
- The admin terminal stays off (W128).
- Terminals inside Vabes (W124) come after this audit and reuse its findings.
