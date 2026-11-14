# CYCLE-TERMINALS-AUTO-1 — review 1 (cross-review)

Branch `cursor/CYCLE-TERMINALS-AUTO-1`, base `461b97df63211fe8caa3cc7ba59d222c5df10354` (`baseline/primary-20261114-2153`), head `f53780b8834242b1b9a0a75613f8666fbc76f163`. Reviewer: **Cursor-A** (did not implement; implemented by chat 3). Task: `plans/cycle-terminals-auto-open-for-cursor.en.md`.

**Verdict: GO** — attach is watch-only with no `startLane` path; scope matches the plan; focused tests 41/41; full app suite adds three tests and no new failures vs control `probe-app-2153-fail.txt`.

## Diff scope

`git --no-optional-locks diff --name-status 461b97d..f53780b`: eight paths — `app/lib/chats-terminal.mjs`, `app/lib/chats-terminal.test.mjs`, `app/lib/chats-terminal-ui.test.mjs`, `app/lib/chats-terminal-projects-root.test.mjs`, `app/lib/terminal-cycle-launch.test.mjs`, `app/monitor.mjs` (`terminalCycles` only), `app/chats-terminal-ui.js`, `app/index.html` (two hunks: hint CSS + hint copy). **No** `BOARD.md`, `.dispatch`, lane runners, or unrelated `monitor.mjs` regions. Worktree porcelain clean.

## Scope and test matrix (plan)

| # | Scope / test | Status | Evidence |
|---|----------------|--------|----------|
| 1 | Server `attach`: existing session or read-only attach; inactive → `409 cycle-not-active`; never starts lane / STOP / gates | **done** | `monitor.mjs` early return `mode === 'attach'` (~1371–1385) before STOP/`startLane`; `chats-terminal.mjs` accepts `attach`; `terminal-cycle-launch.test.mjs` `attach mode only follows…` (`spawned.length === 0`) |
| 2 | UI auto-attach on mount/roster refresh; background tabs; dismiss while same run; re-open after new run | **done** (test gap) | `chats-terminal-ui.js` `autoAttachActiveCycles`, `dismissedCycleRuns` + `runKey`; UI test covers two lanes + no focus steal; **no** automated dismiss/re-run test (FIX 1) |
| 3 | Tab label, live/finished state, `finishedTab` eviction | **done** | `sessionView` + `updateTabState`; `cycleSlot` / `finishedTab` / `reservedCycleTabs` in `chats-terminal.mjs` |
| 4 | All-projects scope: registered lanes + project keys; group tabs; attach with lane project; no cycle/once start | **done** | `chats-terminal.mjs` GET/POST `all`; hub test; all-projects tab sort by `project` |
| 5 | Limits 12/project, 40 total; unselected tab no log read | **done** | `CYCLE_SESSIONS_*`; per-project limit test; `updateCycle` only on GET with `session`; listing test asserts no read on roster GET |
| 6 | Tabs restore via refresh after board restart (no persistence) | **done** | By design; no new persistence |
| 7 | Hint near lane selector | **done** | `index.html` surgical hunks only (reviewed `-U0`) |

| Plan test bullet | Status |
|------------------|--------|
| attach inactive; no `startLane`; STOP untouched | **done** |
| attach twice → same session | **done** |
| two active lanes auto-attach; focus; dismiss; re-run | **partial** (FIX 1) |
| all-projects lanes; refuse cycle/once | **done** |
| 13th tab per project / other project unaffected | **done** (global 40 not exercised end-to-end) |
| unselected tab no log read | **done** (server + listing test) |

## Safety gate (plan)

No path from `mode === 'attach'` to `startLane` or STOP mutation: **pass** (`terminalCycles.open` returns before launch block; fixture test asserts `spawned.length === 0`).

## BLOCKER

None.

## FIX

**FIX 1 — UI test: dismissed cycle tab until new run**

- **Where:** `app/lib/chats-terminal-ui.test.mjs`.
- **Gap:** Plan test roster bullet 3 third clause — close tab while lane stays active (no re-attach); after `runKey` change, attach runs again.
- **Fix:** Fake fetch: active lane with `runKey` A, attach, close tab, refresh → no second attach; roster with `runKey` B → one attach.
- **Acceptance:** Test fails if `dismissedCycleRuns` logic regresses.

## Optional

- **Global cap 40:** Only per-project 13th is asserted; add a compact multi-project fixture if regressions are a concern.
- **Dismiss fallback:** On close, `runKey` falls back to `'closed'` when lane row missing — rare race; could store `runKey` from last roster on attach.

## Tests (reviewer-run, 2026-11-14, Node 24.20.0)

| Suite | Result |
|-------|--------|
| Focused (chats-terminal, UI, projects-root, terminal-cycle-launch, index-main-script-parse) | **41 pass / 0 fail** |
| Full `app` (`node --test --test-reporter=tap`) | **1398 tests, 1377 pass, 20 fail, 1 skip** |
| vs control `probe-app-2153-fail.txt` | **20/20 failing names match** (+3 tests, 0 new failures) |

## What's done well

- Attach isolated in `terminalCycles.open` with a dedicated early return; launch path unchanged for `cycle`/`once`.
- Cycle session limits decoupled from shell `SESSIONS_PER_KIND`; slot accounting handles finished-tab replacement.
- All-projects wiring reuses registry keys only; hub test guards against accidental cycle start in `all` scope.

---

Signed **Cursor-A**