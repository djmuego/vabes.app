# AUD-04A — review 2 (re-review after rework)

Branch `cursor/AUD-04A`, base `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`, head `ef1af005d2a71464769a5541ad03572ac9ece6af`. Reviewer: **Cursor-A** (did not implement). Checklist: `AUD-04A-review-1.en.md`. Task: `AUD-04A-runtime-server-side.en.md`.

**Verdict: GO** — review-1 FIX 1–2 are fixed on this head; full diff scope unchanged except `launch/restart-server.ps1`; focused and app suites match control failures.

## Prior review checklist

| review-1 item | On `ef1af00` |
|---------------|----------------|
| FIX 1 — legacy restart when gate/token unavailable | **fixed** — `Read-PageToken` miss, gate poll failure, and shutdown REST error all call `Invoke-LegacyProductRestart` |
| FIX 2 — shared monitor process filter | **fixed** — `Test-ProductMonitorProcess` / `Get-ProductMonitorProcesses` used for wait and force-stop |

## Diff scope

`git --no-optional-locks diff --name-status bb91064..ef1af00`: 23 paths (same server slice as review-1; adds `monitor-page-token-file.mjs` in tree). **No** page files, coordination files, or lane runners. Worktree porcelain clean. Delta since `4326f76`: **only** `launch/restart-server.ps1`.

## Scope items (AUD-04A)

| Item | Status | Evidence |
|------|--------|----------|
| 1 Node resolver + engines ≥24 | **done** | unchanged from review-1 |
| 2 Startup self-check / account runtime reason | **done** | unchanged |
| 3 VERSION, clientBuild, status fields | **done** | unchanged |
| 4 `GET /api/session/token` checks | **done** | `monitor-session-token-route.mjs` Host/Origin/`Sec-Fetch-Site` |
| 6 Restart gate + `restart-server.ps1` | **done** | Gate path + legacy fallback + Luna-excluding process match |
| 7 Single instance | **done** | unchanged |
| 8 Restart ledger + native Node 24 | **done** | ledger module; `node --check monitor.mjs` OK; native imports load |

## BLOCKER

None.

## FIX

None (review-1 items closed).

## Tests (reviewer-run, 2026-11-14)

| Suite | Node | Result |
|-------|------|--------|
| Focused AUD-04A modules (7 files) | 24.20.0 | **12 pass / 0 fail** |
| Full `app` (`node --test --test-reporter=tap`) | 24.20.0 | **1339 tests, 1318 pass, 20 fail, 1 skip** |
| vs control `probe-app-1114-fail.txt` | — | **20/20 names match** (+11 tests, 0 new failures) |
| Native imports + `node --check monitor.mjs` | 24.20.0 | **pass** |

## What's done well

- Rework is minimal and targeted: one script, no drift in monitored modules.
- Legacy restart reuses the same product-scoped predicate as the gated shutdown path.

---

Signed **Cursor-A**