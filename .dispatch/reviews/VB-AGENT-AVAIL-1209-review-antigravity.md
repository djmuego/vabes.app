# VB-AGENT-AVAIL-1209 — Cross-Vendor Read-Only Review (Antigravity)

- **Reviewed at (Now):** 2026-12-10 14:26 (UTC+08:00)
- **Reviewer:** Antigravity (`night-antigravity Vabes`, task `NVAGY-1210-3`)
- **Target branch / SHA:** `claude/VB-AGENT-AVAIL-1209` @ `044493bc3af932ed6b8a61a02df6f9867b424dbd` (`044493bc`)
- **Base SHA:** `069d3428` (`claude/AUTOSTART-1`), diff `069d3428..044493bc` (5 files, +131/-5 lines; `git diff --check` clean; target worktree `.worktrees/claude-agent-avail` clean)
- **Spec:** `Obsidian/50 Спеки/VB-AGENT-AVAIL-1209 — доступность агентов на табло.md`
- **BOARD request:** `2026-12-10T03:33:07+08:00 READY VB-AGENT-AVAIL-1209`
- **VERDICT:** **NO-GO** at `044493bc3af932ed6b8a61a02df6f9867b424dbd` (0 CRITICAL / 1 HIGH / 4 MEDIUM / 4 LOW)

---

## Executive Summary

Core launch safety is sound: every board start/restart path (`startLane`, `restartLane`, `fixLane`, `pendingRestart`, `terminalCycles.open`, `restartFlagsTick`, `BATCH_UI`, `control` project start, Telegram `/start`, `projectMutation`) rejects a limited agent **before** removing `STOP` and **before** calling `killLane()` or `launch()`. Expiration at `until <= now` works cleanly at the exact millisecond boundary, HOLD stays above agent limits, and Telegram/PDF reports, owl/mascot passive classification, and `BATCH_UI` selection are not broken.

However, the candidate is **NO-GO** for 1 HIGH and 4 MEDIUM issues:
1. **[HIGH]** Direct regression: `app/lib/terminal-cycle-launch.test.mjs` regresses from **9/9 PASS** on base `069d3428` to **4/9 PASS / 5/9 FAIL** on `044493bc`.
2. **[MEDIUM]** `dayReport()` prints literal **`undefined`** for `provider-limit` lanes (`app/monitor.mjs:1300`), `attention.sort` returns `NaN` for `level: 'amber'` breaking alert sort order (`app/monitor.mjs:596`), and CSS lacks `.lv.amber`/`.al.amber` (`app/index.html:249,292`).
3. **[MEDIUM]** Terminal launch (`terminalCycles.open`) discards the Russian limit reason and returns generic `cycle-launch-failed` («Не удалось запустить цикл.»), and `terminalCycles.list` does not mark limited lanes blocked (`app/monitor.mjs:1620,1688-1713`).
4. **[MEDIUM]** Project start (`control()`) queues non-first limited lanes (all 4 Codex lanes in `app/lanes.json`) as **`в очереди (+20 с)`** instead of refusing immediately, discards the later refusal silently, and adds 20 s phantom delays (`app/monitor.mjs:814-830`).
5. **[MEDIUM]** `readAgentsAvailability()` fails to strip UTF-8 BOM (Windows PowerShell/Notepad split-brain: CLI returns exit 0 `доступен` while board blocks) and silently fails open on corrupt/0-byte JSON with zero log, alert, or stderr warning (`app/lib/agents-availability.mjs:70-72`, `app/monitor.mjs:291,293`).

---

## Findings by Severity

### CRITICAL
None.

### HIGH

1. **[HIGH] Test suite regression: `app/lib/terminal-cycle-launch.test.mjs` fails 5/9 tests on `044493bc` (was 9/9 PASS on base `069d3428`)**
   - **Locations:** `app/monitor.mjs:768`, `app/lib/terminal-cycle-launch.test.mjs:36-70`
   - **Cause:** `app/lib/terminal-cycle-launch.test.mjs:68-70` extracts `launchingLanes..pauseLane` (including `startLane`) and `terminalCycles` from `app/monitor.mjs` into a `vm` context that does not define `agentRefusal`. Commit `044493bc` added `const refusal = agentRefusal(l)` inside `startLane` (`app/monitor.mjs:768`) without updating the test harness. Every launch call throws `ReferenceError: agentRefusal is not defined`, which `terminalCycles.open`'s `try/catch` (`app/monitor.mjs:1689-1709`) swallows as `{ ok: false, error: 'cycle-launch-failed' }`.
   - **Verified:**
     - `node .worktrees/claude-autostart-1/app/lib/terminal-cycle-launch.test.mjs` (base `069d3428`) → **9/9 PASS**.
     - `node .worktrees/claude-agent-avail/app/lib/terminal-cycle-launch.test.mjs` (`044493bc`) → **4/9 PASS, 5/9 FAIL**.
   - **Fix:** Provide `agentRefusal` (and `laneAgentLimit` once wired into `terminalCycles`) in `terminal-cycle-launch.test.mjs` and add an explicit test case asserting a limited agent refuses with `cycle-limit` without removing `STOP` or spawning.

### MEDIUM

1. **[MEDIUM] Broken daily report text (`undefined`), broken alert sort comparator (`NaN`), and missing `.lv.amber`/`.al.amber` CSS for stopped limited lanes**
   - **Locations:** `app/monitor.mjs:356,596,1300`, `app/index.html:249,292,25884,26231,26410`
   - **Evidence:**
     - **Daily report (`app/monitor.mjs:1300`):** The state-label dictionary `{ working, idle, pause, cap, stuck, stopped, hold }` omits `'provider-limit'`. Previously stopped Codex lanes rendered `остановлен`; with `VB-AGENT-AVAIL-1209`, every stopped Codex lane (#3 Luna, #8 WebMoon, #12 Red Hub) renders literal **`undefined`** in `dayReport()` and `/report`.
     - **Alert sorting (`app/monitor.mjs:596`):** `attention.sort((a, b) => ({ red: 0, orange: 1, gray: 2 }[a.level] - { red: 0, orange: 1, gray: 2 }[b.level]))` omits `'amber'`, yielding `undefined - 0 = NaN`. Verified in Node: sorting `[gray, amber, red, orange]` produces `['gray', 'amber', 'red', 'orange']` — `gray` stays ahead of `red`! With 4 permanently stopped Codex lanes pushing `level: 'amber'` (`app/monitor.mjs:356`), `/api/status.attention` ordering is permanently broken.
     - **Alert CSS & permanent badge noise (`app/index.html:249,292`):** Only `.lv.red/.orange/.gray` and `.al.red/.orange/.gray` exist; `.lv.amber` renders an invisible dot in «Тревоги» (`index.html:25884`) and header notifications, while `.al.amber` on cards/modals has no amber styling and repeats the same limit text a third time on each card (`.st`, `.provider-limit-info`, `.al.amber`). In addition, intentionally stopped limited lanes now permanently inflate «Тревоги», `summary.attention`, `summary.warn`, and the notification bell badge (`+4`).
   - **Fix:** Add `'provider-limit': 'лимит провайдера'` (or `ls.note || 'лимит провайдера'`) to `dayReport()` (`monitor.mjs:1300`); add `amber: 2` (or `amber: 1.5` / `gray: 3`) to the `attention.sort` rank map (`monitor.mjs:596`); add `.lv.amber{background:var(--warn)}` and `.al.amber{color:var(--warn)}` in `app/index.html` (and consider whether intentionally stopped `agent-limit` rows should stay out of red/orange «Тревоги» badge counts or keep distinct styling).

2. **[MEDIUM] Terminal launch discards the Russian limit reason and returns generic `cycle-launch-failed`**
   - **Locations:** `app/monitor.mjs:1620,1658,1688-1713`, `app/chats-terminal-ui.js:101,103,184-195`
   - **Cause:** `terminalCycles.open` checks `laneProviderLimit(...)` at line 1688 to return `{ ok: false, error: 'cycle-limit' }`, but does **not** check `laneAgentLimit(lane)`. Calling `startLane(...)` at line 1690 safely refuses (does not remove `STOP` or spawn), but `terminalCycles.open` ignores `startLane`'s return string and hits `if (!child)` at line 1710, returning `{ ok: false, error: 'cycle-launch-failed' }`. `app/chats-terminal-ui.js:103` translates that to generic «Не удалось запустить цикл.» instead of the spec's required Russian limit reason (spec item 4). Also `terminalCycles.list` (`monitor.mjs:1620`) does not set `blocked: 'cycle-limit'`, so limited lanes remain selectable and auto-preferred in the terminal dropdown.
   - **Fix:** Check `laneAgentLimit(lane)` in `terminalCycles.list` (`blocked: 'cycle-limit'`) and in `terminalCycles.open` (before `createCycleFeed` and at line 1688), returning `{ ok: false, error: 'cycle-limit' }` (and optionally passing the Russian reason text to the UI).

3. **[MEDIUM] Project start (`control()`) reports non-first limited lanes as `в очереди (+20 с)` instead of refusing immediately**
   - **Locations:** `app/monitor.mjs:814-830`, `app/index.html:23456-23471`
   - **Cause:** Project power buttons (`projectPower`, `projectHubAgents(..., 'play')`) send `POST /api/control { action: 'fix', project }`. In `control()` (`app/monitor.mjs:823-825`), `needsLaunch = !st.procAlive || st.state === 'stuck'` is `true` for stopped limited lanes. Because all 4 Codex lanes in `app/lanes.json` (#3 Luna, #8 WebMoon, #12 Red Hub, #17 Vabes) come after at least one Cursor lane, `delay` is already `>= 1` whenever an earlier lane starts: `control()` schedules `setTimeout(() => { try { fn(l); } catch {} }, d * 1000)`, tells the owner **`в очереди (+20 с)`**, silently drops the refusal 20+ seconds later, delays subsequent healthy lanes by 20 s each, and would launch the lane if `until` happened to expire before the timer fired. (While limited, `STOP` is not removed and nothing spawns when the timer fires.)
   - **Fix:** In `app/monitor.mjs:823`, treat lanes with `st.power === 'limited'` / `agentRefusal(l)` (and `st.power === 'hold'`) as `needsLaunch = false` so `fn(l)` runs immediately, returns the Russian refusal in the response toast, schedules no timer, and does not increment `delay`.

4. **[MEDIUM] UTF-8 BOM split-brain in `readAgentsAvailability()` and silent fail-open on corrupt/0-byte file**
   - **Locations:** `app/lib/agents-availability.mjs:70-72`, `app/monitor.mjs:291,293`
   - **BOM bug (verified):** `readAgentsAvailability()` calls `JSON.parse(fs.readFileSync(file, 'utf8'))` **without** `.replace(/^\uFEFF/, '')`, whereas `monitor.mjs:134` (`readText`/`cachedJson`) and every other JSON loader in the repo strip UTF-8 BOM. Saving `app/agents-availability.json` with Windows PowerShell 5.1 `Set-Content -Encoding UTF8` or Notepad UTF-8 BOM causes `readAgentsAvailability()` to return `null` — the CLI prints **`доступен` (exit 0)** while the dashboard still marks the agent **limited** (split-brain between board and planner/loops).
   - **Assessment of «corrupted or empty file = all available»:**
     - **Missing file (`ENOENT`) → all available:** **Acceptable.** Matches zero-config installs and the spec's one-line rollback (delete `app/agents-availability.json`).
     - **Corrupted / malformed / 0-byte existing file → silently all available:** **Not acceptable as implemented.** Because there is no UI editor and owners edit `app/agents-availability.json` by hand — and because Hermes and Codex lanes without `provider: codex` have **no** `codex.blocked` fallback (`docs/agents-roster.ru.md:34`) — a single trailing comma or truncated write silently lifts all owner limits with **zero** `slog` entry, **zero** board warning, and **zero** CLI `stderr` output.
   - **Fix:** Strip `\uFEFF` in `readAgentsAvailability()`; distinguish `ENOENT` from parse/read errors; surface parse errors visibly (`slog`, board status/alert field such as `agentsError`, and CLI `stderr` warning — and consider preserving last-known-good state or failing closed on syntax error of an existing file).

### LOW

1. **[LOW] Case-sensitive JSON keys in `app/agents-availability.json` (`app/lib/agents-availability.mjs:47-49,62-63`):** `agentLimit` lowercases the `agent` argument (`'Codex' → 'codex'`) but looks up `availability?.agents?.[id]` directly. If an owner writes `"Codex": { "state": "limited" }` in JSON, both `agentLimit(..., 'codex')` and `activeAgentLimits(...)` silently return `null` / `{}` (verified). Normalize JSON keys (and `mark.state`) case-insensitively and use `Object.hasOwn`.
2. **[LOW] Server-local timezone formatting without TZ label + `Date.parse` date-only UTC trap (`app/lib/agents-availability.mjs:50-56`, `app/index.html:25817`):**
   - `at.getDate()/getHours()/getMinutes()` formats in server local time without a TZ indicator (matches the owner's single-machine UTC+08:00 Windows host for `+08:00` timestamps like `2026-12-12T23:38+08:00` → `12.12 23:38`, but would display shifted wall time without a TZ suffix if the server ran in another TZ).
   - Date-only `"until": "2026-12-12"` is parsed by JS `Date.parse` as UTC midnight (`00:00Z`), displaying `12.12 08:00` in UTC+08:00 (verified). Non-string `until` values (e.g. `2026`) also coerce via `String()` into past UTC timestamps; guarding `typeof mark.until === 'string'` is safer.
3. **[LOW] `lamp()` renders amber «частично · 0 из N» when all lanes are stopped/hold/limited (`app/monitor.mjs:551,621`, `app/index.html:25262`):** `lamp()` checks `ls.every(l => l.power === 'off' || l.power === 'hold')` without `'limited'`, so a fully stopped project containing a limited Codex lane displays amber «частично» instead of gray «выключены». Also `summary.stopped` omits `'provider-limit'`.
4. **[LOW] Minor parity & test-depth gaps:**
   - `restartLane` (`monitor.mjs:787`) checks `agentRefusal(l)` before HOLD while `startLane` (`monitor.mjs:767`) checks HOLD before `agentRefusal(l)` (neither removes STOP or kills).
   - When both `quotaWaiting` and `agentLimit` are active, `index.html:25817` shows `agentLimit.label` in `providerLimitBlock` while `monitor.mjs:341` sets `note` and `alerts` from `providerLimit`.
   - `agents-availability.test.mjs:134-143` verifies `startLane`/`restartLane`/`restartFlagsTick` via static `indexOf` on `monitor.mjs` source text rather than behavioral execution.
   - `writeBoardState()` (`monitor.mjs:434-435`) carries per-lane `state`/`power`/`note` for Opus on disk, but does not include top-level `agents`.

---

## Launch-Path & Consumer Verification Matrix

| Path / Consumer | Refuses before `STOP` removal & before `kill`? | Text / UX / Status behavior | Status |
|---|---|---|---|
| `start` (`startLane`, `monitor.mjs:765-772`) | **YES** (HOLD → `agentRefusal` → `unlinkSync(sf)` → `launch`) | Returns Russian reason `«… — не запускаю»` | PASS |
| `restart` (`restartLane`, `monitor.mjs:786-795`) | **YES** (`agentRefusal` first, before `stopLane`/`killLane`/`unlinkSync`) | Returns Russian reason | PASS (LOW: order vs HOLD) |
| `fix` (`fixLane`, `monitor.mjs:797-803`) | **YES** (delegates to `restartLane`/`startLane`; HOLD checked first) | Returns Russian reason | PASS |
| Deferred restart (`pendingRestart`, `monitor.mjs:796`) | **YES** (calls `startLane(l)` after iteration ends) | Silent discard of return string (pre-existing) | PASS |
| Terminal (`terminalCycles.open/list`, `monitor.mjs:1620,1688-1713`) | **YES** (`startLane` refuses before `unlinkSync`/`launch`, `STOP` untouched) | Returns `cycle-launch-failed` («Не удалось запустить цикл.»), not limit reason; dropdown unblocked | **FAIL [MEDIUM]** |
| `RESTART` flag (`restartFlagsTick`, `monitor.mjs:456-468`) | **YES** (`agentRefusal` before `unlinkSync(sf)`/`launch`; consumes `RESTART`) | Logs refusal to `slog`, `OWNER-ANSWERS.md`, `guardEvents` | PASS |
| Batch (`BATCH_UI`, `index.html:26570-26768`) | **YES** (`isBatchStartEligible` excludes `provider-limit` & `power !== 'down'`) | Row text clean (`Codex на лимите до 12.12 23:38 · пауза/защита…`); running lane still stoppable | PASS |
| Project start (`control()`, `monitor.mjs:814-830`) | **YES** (when timer runs, `fixLane`/`startLane` refuses) | Non-first limited lanes (all 4 Codex lanes) report `в очереди (+20 с)` & add 20 s delay | **FAIL [MEDIUM]** |
| Telegram bot `/start` & PDF/daily Telegram (`monitor.mjs:1159`, `telegram-*.mjs`, `pdf-report.mjs`) | **YES** (`control({ action: 'start', lane })` → `startLane` immediate) | Clean Russian refusal; PDF/daily Telegram reads `history().events` only — unaffected | PASS |
| Alerts & Daily Report (`monitor.mjs:356,596,1300`, `index.html:249,292`) | N/A | `dayReport` prints `undefined`; `attention.sort` returns `NaN`; missing `.lv.amber`/`.al.amber` CSS | **FAIL [MEDIUM]** |
| Owl/mascot & auto-escalation (`owl-dashboard.js:272`, `attention-settings.mjs:76-81`) | N/A | Classified passive; no spurious escalation or alert sounds | PASS |
| Cycle create/import with `start: true` (`projectMutation`, `monitor.mjs:851`) | **YES** (calls `startLane`) | Refusal stored in `result.startResult` | PASS |

---

## Checks Executed (Read-Only)

- `git -C D:\project\vabes.app diff --check 069d3428..044493bc` → **PASS** (0 issues)
- `node --check .worktrees/claude-agent-avail/app/monitor.mjs` → **PASS**
- `node .worktrees/claude-agent-avail/app/lib/agents-availability.test.mjs` → **PASS (3/3)**
- `node .worktrees/claude-agent-avail/app/lib/agents-availability.mjs codex` → **PASS** (`Codex на лимите до 12.12 23:38`, exit 3)
- `node .worktrees/claude-agent-avail/app/lib/batch-start-defaults.test.mjs` → **PASS (11/11)**
- `node .worktrees/claude-agent-avail/app/attention-settings.test.mjs` → **PASS (15/15)**
- `node .worktrees/claude-agent-avail/app/lib/monitor-host-gate-routes.test.mjs` → **PASS (11/11)**
- `node .worktrees/claude-agent-avail/app/lib/standalone-report-preset.test.mjs` → **PASS (1/1)**
- `node .worktrees/claude-agent-avail/app/lib/terminal-cycle-launch.test.mjs` → **FAIL (4/9 pass, 5/9 fail)** — **PASS (9/9)** on base `069d3428` (`.worktrees/claude-autostart-1`)
- Edge-case verification script (read-only temp fixture): verified UTF-8 BOM → `null`, uppercase JSON key `"Codex"` → `null`/`{}`, date-only `"2026-12-12"` → `12.12 08:00` (UTC+8), `attention.sort` with `amber` → `['gray','amber','red','orange']` (`NaN`), `dayReport` state map `'provider-limit'` → `undefined`, and `until` exact expiry (`exact - 1` active, `exact` null).

## Bounded Next Step for Author (Fix Round)

1. Update `app/lib/terminal-cycle-launch.test.mjs` VM context (`agentRefusal`, `laneAgentLimit`) and add a limited-agent refusal test; verify 10/10 PASS.
2. Check `laneAgentLimit(lane)` in `terminalCycles.list` and `terminalCycles.open` (`app/monitor.mjs:1620,1658,1688`) to return `cycle-limit` instead of `cycle-launch-failed`.
3. Exclude limited/hold lanes from `needsLaunch` delay queueing in `control()` (`app/monitor.mjs:823`).
4. Fix `dayReport()` `'provider-limit'` label (`app/monitor.mjs:1300`), add `amber` to `attention.sort` (`app/monitor.mjs:596`), and add `.lv.amber`/`.al.amber` CSS in `app/index.html` (`:249,292`).
5. Strip UTF-8 BOM in `readAgentsAvailability()` (`app/lib/agents-availability.mjs:71`), normalize JSON agent keys case-insensitively, and distinguish `ENOENT` from corrupt JSON with a visible warning (`slog`, status/alert, CLI `stderr`).
6. Re-submit READY with new SHA; live board remains untouched until GO + owner-present apply.
