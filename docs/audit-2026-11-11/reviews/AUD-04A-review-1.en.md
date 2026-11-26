# AUD-04A — review 1 (cross-review)

Branch `cursor/AUD-04A`, base `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`, head `4326f76ff551c08d9d987307b1f5b5b6f77797bd`. Reviewer: **Cursor-A** (did not implement). Task: `AUD-04A-runtime-server-side.en.md`.

**Verdict: GO-with-notes** — server slice matches scope; Luna Node path removed from resolvers; token route and gate modules are tested; full app suite adds no new failures. Add `restart-server.ps1` gate fallback before integrated apply (per `INTEGRATE-rc-aud-0.en.md` and REVIEWER queue).

## Diff scope

`git --no-optional-locks diff --name-status bb91064..4326f76`: 22 paths — `launch/{resolve-node,start-monitor,restart-server,recover-monitor}.ps1`, `package.json`, thin `app/monitor.mjs` wiring, seven new `app/lib/monitor-*.mjs` modules + tests, `resolve-node-candidates`, evidence. **No** `app/index.html` or other page files. No `BOARD.md`, `.dispatch`, lane runners, or `tools/*-loop/*`. Worktree porcelain clean.

## Scope items (AUD-04A)

| Item | Status | Evidence |
|------|--------|----------|
| 1 Node resolver + engines ≥24 | **done** | `launch/resolve-node.ps1`; `start-monitor.ps1` calls it; `package.json` `"node": ">=24"`; `resolve-node-candidates.mjs` rejects Luna fragment |
| 2 Startup self-check / account runtime reason | **done** | `NODE_OUTDATED` in status; `createMonitorAccountRuntime` logs once + `reason` code |
| 3 VERSION, clientBuild, status fields | **done** | `monitor-client-build.mjs`; status payload includes `version`, `started`, `clientBuild`, `node` |
| 4 `GET /api/session/token` checks | **done** | `monitor-session-token-route.mjs`; wired in `monitor.mjs` ~1572–1575 |
| 6 Restart gate + `restart-server.ps1` | **partial** | Gate module + control actions; script uses exact `monitor.mjs` path; **no legacy fallback** when gate/token unavailable (FIX 1) |
| 7 Single instance | **done** | `EADDRINUSE` → probe healthy board → exit 0; `monitor-single-instance` tests |
| 8 Native imports Node 24 | **done** | Reviewer-run native check: node-pty, better-auth, fontkit, pdfkit, MCP SDK OK; `node --check monitor.mjs` OK |
| 8 Restart ledger | **done** | `monitor-board-restart-ledger.mjs` + tests |

## REVIEWER-specific checks

| Check | Result |
|-------|--------|
| No page files changed | **pass** |
| Token route Host / Origin / Sec-Fetch-Site | **pass** (tests + implementation) |
| Luna folder not used as Node source in changed launch code | **pass** (baseline Luna node line removed; exclusion constant in tests only) |
| `restart-server.ps1` product-scoped process match | **pass** (full path; Luna excluded in wait loop) |
| Gate fallback on pre-gate server | **fail** → FIX 1 |

## BLOCKER

None.

## FIX

**FIX 1 — `restart-server.ps1` fallback when gate or token file is unavailable**

- **Where:** `launch/restart-server.ps1` (~26–39).
- **Symptom:** Missing `loops-monitor-page.token` → exit 4; no `grantId` after polling → exit 5. No branch that stops/restarts via exact `monitor.mjs` path like baseline `bb91064` script. `INTEGRATE-rc-aud-0.en.md` requires fallback for the first restart after merge while the live board may still lack gate routes.
- **Fix:** After failed gate (no token, REST error, or no `grantId`/shutdown acknowledgement), log and run the legacy path: locate processes with this product's `monitor.mjs` command line only (same filter as `start-monitor.ps1`), stop, resolve Node 24+, start hidden — without Luna path candidates.
- **Acceptance:** Script completes restart when `/api/control` does not implement `restart-request`; still refuses unrelated `node.exe` processes.

**FIX 2 — Force-stop pass uses exact path only (nit hygiene)**

- **Where:** `restart-server.ps1` ~54–57.
- **Symptom:** Post-shutdown `Get-CimInstance` filter lacks the Luna exclusion used in the wait loop (~48).
- **Fix:** Reuse one shared `Where-Object` predicate for both loops.
- **Acceptance:** Both loops use identical command-line filters.

## Tests (reviewer-run, 2026-11-14)

| Suite | Node | Result |
|-------|------|--------|
| Focused AUD-04A modules (7 files) | 24.20.0 | **12 pass / 0 fail** |
| Full `app` (`node --test --test-reporter=tap`) | 24.20.0 | **1339 tests, 1318 pass, 20 fail, 1 skip** |
| vs control `probe-app-1114-fail.txt` | — | **20/20 names match** (+11 tests, 0 new failures) |
| Native imports + `node --check monitor.mjs` | 24.20.0 | **pass** |

## What's done well

- Logic extracted into small testable modules; `monitor.mjs` wiring stays thin.
- Page token file written at startup for scripted restarts after apply.
- Resolver and engines cleanly target Node 24 without resurrecting Luna runtime paths.

---

Signed **Cursor-A**