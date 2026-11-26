# CURSOR-TERMINAL-START — owner-present acceptance (live Vabes, Windows)

**Handoff:** `plans/project-page-simple-sections-for-cursor.en.md` · Cursor Chat 1 (Terminal).  
**Reviewed candidate:** `cursor/terminal-embedded-start` @ `0735c1ff889a051563d4f18c8145272d30393a88` (Lane-S GO `0735c1f-S`).  
**Isolated fixture evidence (already PASS):** `cursor-terminal-start-windows-acceptance-0735c1f.en.md` + `.json` (M1–M5 @ same review SHA; acceptance script in tree through `7ef9377`).  
**Worktree:** `.worktrees/cursor-terminal-embedded-start`.

This document is the **owner-present** procedure on the real dashboard (`startAll`, embedded terminal, cycle logs). It does **not** authorize applying the candidate to primary runtime, stopping live cycles, or restarting production Vabes without an explicit owner decision.

---

## 0. Preconditions and safety

| Rule | Detail |
|------|--------|
| Platform | Windows only (same contract as fixture). |
| Runtime | Monitor must be built from the **terminal branch worktree** (or a revision the integration owner has already applied with your authorization). **Do not** treat this sheet as approval to merge or auto-apply to primary. |
| Cycles | Use **stopped disposable test lanes** where possible. For real lanes, owner confirms each start/stop. Agent sessions **must not** start/stop owner cycles without the owner in front of the UI. |
| Scope | Ordinary / grouped hidden launch (`terminalCycleLaunch` path), not the explicit interactive shell session that intentionally uses ConPTY. |
| Fixture baseline | Before live work, optional re-run: `node app/lib/terminal-cycle-launch.windows-acceptance.mjs` and `node --test app/lib/terminal-cycle-launch.test.mjs app/lib/terminal-cycle-feed.test.mjs` (expect M1–M5 PASS, 17/17). |

**Recorded pass:** owner initials each row and appends one `OWNER-ACCEPTED` or `OWNER-PARTIAL` line on `BOARD.md` with date, runtime SHA, and this file path.

---

## 1. Fixture ↔ live map (M1–M5)

| Fixture ID | What the fixture proves | Live owner step (UI / disk) | What live adds beyond fixture |
|------------|-------------------------|-----------------------------|-------------------------------|
| **M1-grouped-hidden-spawn** | `control({ action:'start', project:'all' })` → `windowsHide`, `detached`, stdio → `logs/launch-startup.log` | **L1** (batch start via dashboard) | Real `startAll` → `BATCH_UI` dialog, 20 s stagger, cap/duplicate guards; unit test `control batch start uses the same hidden direct launcher` pins backend only |
| **M1-no-new-console-windows** | `EnumWindows` + `ConsoleWindowClass` + `IsWindowVisible`; no owned novel consoles after 800 ms | **L1** (visual / optional enum script) | Brief flashes &lt; 800 ms may be missed; unrelated consoles (build tools, Cursor) must be excluded by PID |
| **M2-durable-logs** | Parent `unref()`; `createCycleFeed({ attach:true })` reads `loop.log` | **L2** (close UI, reopen, attach terminal) | Browser refresh, multi-tab, and global terminal roster behavior |
| **M3-no-duplicate-launch** | Second `startLane` → «уже запущен»; spawn count 1 | **L3** (second start + attach) | Project card start, power bar, and REST `control` from UI |
| **M3-attach-feed** | `terminalCycles.open(..., 'attach')` ×2; 0 extra spawns | **L3** (reopen terminal tab) | Tab chrome, auto-open tabs, Russian status strings in panel |
| **M4-failure-vs-clean-exit** | `exit /b 39` + `noteCycleLaunchStartupFailure` guard for `0`/`null` | **L4** (failed test launcher) | Real launcher stderr, masking, and timing before `loop.log` exists |
| **M4-real-launcher-exit-39** | Live cmd child exit 39 annotated in `launch-startup.log` | **L4** (same) | Owner-chosen broken lane only |
| **M5-interrupted-reattach-or-stopped** | Fresh monitor slice after simulated exit; attach OK or explicit stopped | **L5** (kill monitor, restart Vabes) | Full process tree, autostart, watchdog, and single-instance gate |
| **M5-no-duplicate-worker** | Second slice `spawns=0`; «уже работает» | **L5** | Same after OS reboot / autostart |
| **M5-startup-errors-visible** | Pre-interrupt `launch-startup.log` visible in attach feed | **L5** + **L4** | Embedded terminal scrollback vs raw file |
| **M5-old-log-not-live-iteration** | Closed iteration in `loop.log`; no stale body replay | **L5** | Real day-folder iteration archives on disk |

---

## 2. Owner-present steps

Run in order **L1–L5**. Stop on first fail and record the step ID on BOARD.

### L1 — Grouped start without extra console windows (M1)

1. Note visible console windows (Task View or optional helper from `app/lib/terminal-cycle-launch.windows-acceptance.mjs` → `visibleConsoleWindows()` in Node REPL/import).
2. In the dashboard rail, click **«Запустить»** (`#startAll`) → batch dialog → select **two or more stopped** eligible test cycles (not HOLD-protected unless you intend to override).
3. Confirm start; allow the **20 s** stagger to finish.
4. **Pass:** No new **visible** black console windows whose title or PID clearly belongs to the started cycle workers (hidden `cmd`/`powershell`/`node` workers are OK). Per-cycle `logs/launch-startup.log` files appear or append for each started lane.
5. **Fail signals:** Flashing console per lane; blank batch with silent spawn errors; only some lanes started with visible consoles.

### L2 — Logs survive closing the dashboard (M2)

1. With at least one cycle running from L1 (or a single project start), open the embedded **terminal** for that cycle in **attach** mode; confirm live tail in UI.
2. Close the **browser tab** or Vabes dashboard window **without** «Остановить» / stop for that cycle.
3. Wait ≥ 30 s (one iteration tick if applicable).
4. Reopen the dashboard (same monitor instance or authorized restart **without** killing workers).
5. Re-open terminal **attach** for the same cycle; optionally open `<cycle-dir>/logs/loop.log` on disk.
6. **Pass:** New lines after step 2 appear in UI attach and on disk; cycle still marked running if the worker survived.
7. **Fail signals:** Feed frozen at pre-close offset only; worker gone without an explicit stop; empty attach with no `launch-startup.log` hint when startup never reached `loop.log`.

### L3 — Reattach without duplicate workers (M3)

1. With the same running cycle, open terminal attach (if closed).
2. From the project/cycle controls, attempt **start** again on that lane.
3. **Pass:** UI or toast indicates already running (Russian copy along the lines of «уже запущен» / «уже работает»); **no** second worker (Task Manager: one obvious loop/managed process per lane, or stable `loop.pid`).
4. Close the terminal tab; open attach again twice.
5. **Pass:** Both opens succeed («Подключено» or equivalent); output continues; no extra spawn (monitor log has no duplicate hidden launch for the same `n`).

### L4 — Startup failure visible vs clean success (M4)

**Requires a disposable test lane** the owner controls (temporary `start.cmd` or registered fixture project — **not** production lanes without agreement).

1. **Failure path:** Configure launcher to write to stderr and `exit /b 39` (or another non-zero code). Start once from dashboard or project start (not batch required).
2. Open terminal attach or read `<cycle-dir>/logs/launch-startup.log`.
3. **Pass:** stderr content and a line containing `launch failed: exit 39` (or matching code); lane not treated as healthy iteration.
4. **Clean path:** Restore a successful launcher; start once; exit 0.
5. **Pass:** No spurious `launch failed:` line for exit 0; normal `loop.log` growth when the worker runs.

### L5 — Interrupted monitor / reopen (M5)

**Owner-only:** simulates power-loss or monitor crash while workers stay on disk.

1. Start one test cycle; wait until `loop.log` shows a live line and `loop.pid` is set.
2. **Stop only the Vabes monitor process** (or full Vabes shell if that is how you run it) — **do not** deliberately kill the cycle worker unless testing the stopped path.
3. Start monitor again from the **same branch build** the integration owner authorized.
4. Open dashboard → same cycle: try **start** once, then terminal **attach**.
5. **Pass (reattach):** Attach works; roster shows active cycle; **no** second hidden launch (same as M3). Prior `launch-startup.log` lines (including errors from L4 if reused) still readable in attach.
6. **Pass (stopped alternative):** If the worker died, UI shows stopped/failed clearly — **not** a duplicate start creating two PIDs.
7. **Pass (archived iteration):** If a previous iteration file exists under `logs/<date>/`, attach shows current `loop.log` tail without replaying an old closed iteration body as live output.

---

## 3. Optional console enumeration (M1 aid)

Same method as fixture doc: PowerShell `Add-Type` P/Invoke `user32.dll` (`EnumWindows`, `IsWindowVisible`, `GetClassName === "ConsoleWindowClass"`). Export lives in `visibleConsoleWindows()` in `app/lib/terminal-cycle-launch.windows-acceptance.mjs`.

**Limitation:** Sub-second flashes may pass; owner judgment + PID correlation is the acceptance tie-breaker.

---

## 4. Recording template (BOARD / owner note)

```text
OWNER-ACCEPTED|PARTIAL CURSOR-TERMINAL-START <runtime-sha> live L1-L5 YYYY-MM-DD:
L1 M1: pass|fail — ...
L2 M2: pass|fail — ...
L3 M3: pass|fail — ...
L4 M4: pass|fail — ...
L5 M5: pass|fail — ...
Runtime: worktree|primary-after-apply; cycles: <ids>; blockers: ...
```

---

## 5. Remaining blockers (integration, not fixture)

| Blocker | Owner / lane action |
|---------|---------------------|
| Candidate not on primary monitor | Integration owner merges `cursor/terminal-embedded-start` and owner authorizes **one** monitor restart to test SHA. |
| `startAll` only from UI | Agent cannot complete L1–L5 without owner at keyboard (`#startAll` → `BATCH_UI`). |
| `app/monitor.mjs` overlap | Sequential hunk review with OWNER-CMD-1 / other monitor claims before production apply. |
| Lane-S deferred items | Group window count on **live** multi-project batch and **real** failed launcher — this procedure closes that gap when signed. |
| Non-Windows | Out of scope; macOS bootstrap is a separate lane. |

---

## 6. References

- Terminal plan: `plans/vabes-cursor-terminal-start.en.md`
- Review: `docs/audit-2026-11-11/reviews/CURSOR-TERMINAL-START-review-0735c1f-S.en.md`
- Fixture evidence: `docs/audit-2026-11-11/evidence/cursor-terminal-start-windows-acceptance-0735c1f.en.md`