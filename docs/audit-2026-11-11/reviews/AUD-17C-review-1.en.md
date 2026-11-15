# AUD-17C cross-review 1

Reviewer: **Cursor-A** (did not implement) · Implementer: Cursor-C (chat 3) · Branch: `cursor/AUD-17C` · Base: `9c0c85b78777c49f41fcda56b0e6c5d43396412d` · Head: `5a7ff24fb2f1a7511cbd19653a95f3bdb10386cc` · Task: `AUD-17C-autostart-watchdog.en.md` · Control: `probe-app-0004-fail.txt` (unchanged app suite)

**Verdict: NO-GO**

## Review Summary

**Overview:** `start-monitor.ps1 -NoWindow`, `install-autostart.ps1`, and focused tests meet most task scope. **`board-watchdog.ps1` calls `recover-monitor.ps1` on every failed HTTP probe** (5s timeout) with no port/listener distinction and no consecutive-probe gate. REVIEWER queue (2026-11-15) requires: empty port → start immediately; **listener present but status slow/unanswered → increment state and recover only after three consecutive failed probes**. With AUD-03 outstanding, a healthy board can miss one probe and trigger full recovery—blocker.

## Diff scope

`git --no-optional-locks diff --name-status 9c0c85b..5a7ff24`: `launch/start-monitor.ps1` (modify), `launch/board-watchdog.ps1` (add), `launch/install-autostart.ps1` (add), `app/lib/board-autostart.test.mjs` (add). **In scope.** Worktree porcelain clean.

## Scope table

| # | Scope item | Status | Note |
|---|------------|--------|------|
| 1 | `-NoWindow` on `start-monitor.ps1` | **done** | Browser/tidy gated; early exit when already healthy |
| 2 | Watchdog + recover path | **partial** | Logging, cooldown after 3 failed **recoveries** — not 3 failed **probes** before recover |
| 3 | Installer WhatIf/Remove/hidden | **done** | Two task names; `-Force` idempotent register |
| 4 | Paths via `$PSScriptRoot` / resolver | **done** | Tests flag foreign roots |

## `start-monitor.ps1` default path

Without `-NoWindow`, diff only wraps desktop tidy/shortcut block and adds early exit branches for `-NoWindow`. Kill-port-restart and browser path unchanged for the legacy interactive launch — **OK**.

## Hidden start / window flash

Autostart runs `powershell.exe` with `-WindowStyle Hidden`. `start-monitor.ps1` still calls `Start-Transcript` at top (may allocate a console host briefly). **FIX** for owner acceptance; not the primary blocker.

## Tests (Node 24, reviewer-run 2026-11-15)

| Suite | Result |
|-------|--------|
| `app/lib/board-autostart.test.mjs` | **6/6 pass** |
| Full app suite | **not re-run** (no `app/*` product diff; READY claims +6 tests, 22 baseline fails unchanged) |

Tests validate immediate recover on `-TestStatus Down`; they do **not** assert three-probe gating for slow-but-alive boards.

## BLOCKER

1. **BLOCKER — Recover on first probe failure while a listener may be healthy.** `board-watchdog.ps1` L90–102: any failed `/api/status` (including timeout while event loop blocked) immediately invokes `recover-monitor.ps1`. Queue rule: when a process holds the port but does not answer, count failures in `board-watchdog-state.json` and call recover **only after three consecutive failed probes**; call recover/start immediately only when no listener. **Fix:** Before recover, use occupancy consistent with `recover-monitor.ps1` / `Get-BoardListenerIds`: if port free → recover now; if listener present → append failure timestamp, recover only when `failures.Count >= 3` (separate counter from post-recover exit-code failures). Reset failure streak on successful probe. **Acceptance:** simulated slow board (listener up, injected `-TestStatus Down` twice) does not invoke recover; third consecutive failure does; empty port still recovers on first failure.

## FIX

1. **FIX — Owner acceptance: no Task Scheduler console flash.** Document or eliminate `Start-Transcript` / console host for `-NoWindow` autostart (e.g. VBS hidden launcher or transcript disabled when `$NoWindow`). **Acceptance:** owner logon + 5-minute watchdog with no visible window.

2. **FIX — Test slow-board probe streak.** Add watchdog test: two `-TestStatus Down` with recover mocked/skipped, assert recover not called; third call invokes recover. **Acceptance:** matches queue behaviour.

## What's done well

- Installer `-WhatIf` leaves no marker; task XML uses `Hidden` and `LeastPrivilege`.
- Cooldown after three failed recover **exits** with alert file is clear and test-covered.

## Verification story

- Tests reviewed: **yes** (focused 6/6); missing slow-board probe scenario
- Build verified: **n/a**
- Security checked: **yes** — scripts stay loopback-local; no elevation

Signed **Cursor-A**