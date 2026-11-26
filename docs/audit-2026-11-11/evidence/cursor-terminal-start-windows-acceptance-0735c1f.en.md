# CURSOR-TERMINAL-START — isolated Windows acceptance (owner handoff Chat 1)

Assignment: `plans/project-page-simple-sections-for-cursor.en.md` · External handoffs · **Cursor · Chat 1 (Terminal)**.  
Candidate: `cursor/terminal-embedded-start` @ `0735c1ff889a051563d4f18c8145272d30393a88` (Lane-K review GO `0735c1f-S`).  
Worktree: `.worktrees/cursor-terminal-embedded-start`. **No live Vabes restart, no owner cycles.**

## Scope of this run

| # | Criterion | Method |
|---|-----------|--------|
| 1 | Grouped launch without extra top-level console windows | `control({ action:'start', project:'all' })` on three disposable legacy `.cmd` lanes; assert spawn `windowsHide`, `detached`, stdio tee to `logs/launch-startup.log`; compare visible `ConsoleWindowClass` windows before/after |
| 2 | Log output survives simulated dashboard/monitor exit | `startLane` with hidden detached worker; parent `unref()`; read `logs/*` via `createCycleFeed({ attach:true })` |
| 3 | Reopen terminal reconnects without duplicate launch | Second `startLane` while worker alive; `terminalCycles.open(..., 'attach')` ×2; spawn count stays 1 |
| 4 | Startup failure vs normal exit | Live `exit /b 39` launcher + `noteCycleLaunchStartupFailure` for `0`/`null`; feed exposes stderr and `launch failed: exit 39` only when appropriate |

### Console enumeration method (criterion 1)

PowerShell `Add-Type` P/Invoke on `user32.dll`:

- `EnumWindows` over all HWNDs
- filter `IsWindowVisible`
- filter `GetClassName === "ConsoleWindowClass"`
- record `(pid, title)` via `GetWindowThreadProcessId`

Exported from `visibleConsoleWindows()` in `app/lib/terminal-cycle-launch.windows-acceptance.mjs`.  
**Limitation:** does not count brief flashes shorter than the post-start 800 ms sample; hidden `windowsHide` + detached workers are the primary contract (matches unit test `control batch start uses the same hidden direct launcher`).

### Hidden spawn contract (grouped / ordinary dashboard path)

From `app/monitor.mjs` `launch()` when `terminal` inputs are present and no `onLaunch` callback:

- `terminalCycleLaunch` plans argv (`powershell -WindowStyle Hidden` or hidden `cmd`)
- `detached: true`, `stdio: ['ignore', fd, fd]` → `logs/launch-startup.log`
- child `unref()` — worker outlives monitor process handle

## Commands run (Windows 11, UTC+8 lab)

```text
node app/lib/terminal-cycle-launch.windows-acceptance.mjs
node --test app/lib/terminal-cycle-launch.test.mjs app/lib/terminal-cycle-feed.test.mjs
```

Node: `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`.

## Results

| ID | Pass | Notes |
|----|------|-------|
| M1-grouped-hidden-spawn | yes | 3-lane batch; `cmd.exe` hidden path; stdio fds |
| M1-no-new-console-windows | yes | 0 novel visible consoles owned by spawned PIDs |
| M2-durable-logs | yes | `lifetime.marker` + `loop.log` via attach feed after parent unref |
| M3-no-duplicate-launch | yes | second start → `уже запущен (процесс найден)` |
| M3-attach-feed | yes | attach ×2, 0 extra spawns |
| M4-failure-vs-clean-exit | yes | exit 39 annotated; exit 0/null silent |
| M4-real-launcher-exit-39 | yes | live cmd exit 39 |

Focused unit bundle at same SHA: **17/17** (`terminal-cycle-launch.test.mjs` + `terminal-cycle-feed.test.mjs`).

Machine-readable log: `docs/audit-2026-11-11/evidence/cursor-terminal-start-windows-acceptance-0735c1f.json`.

## Verdict

**ACCEPTANCE PASS** for isolated Windows fixture criteria in the owner terminal handoff. Owner-present live procedure: `cursor-terminal-start-owner-acceptance-0735c1f.en.md` (L1–L5 mapped to M1–M5; owner at UI; no primary auto-apply).