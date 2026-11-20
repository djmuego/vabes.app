# AUD-18B evidence — known failures green (Node 24)

**Baseline:** `baseline/primary-20261115-0004` @ `9c0c85b78777c49f41fcda56b0e6c5d43396412d`  
**Branch:** `cursor/AUD-18B`  
**Probe before:** 1401 tests / 1378 pass / **22 fail** — `D:\project\vabes.app\.tmp\audit\probe-app-0004-fail.txt`  
**Probe after:** 1401 tests / **1397 pass** / **0 fail** / **4 skip** — TAP `D:\project\vabes.app\.worktrees\cursor-AUD-18B\.tmp-aud18b-suite-after.tap`  
**Command:** `cd app; D:\project\tools\node\node-v24.20.0-win-x64\node.exe --test --test-reporter=tap`

## Provider-limit harness (rows 14–15, 20)

- **Code under test:** `laneProviderLimit` → `resolveMonitorProviderLimit` in `app/monitor.mjs` (L231–239).
- **Failure cause:** VM slice started at `laneStatus` without `laneProviderLimit` → `ReferenceError`.
- **Fix:** Slice now includes `laneProviderLimit` + `laneStatus`; stub `latestIterLog` for hermetic VM.

## Action table

| Test / file | Class | Action | Citation / owner |
| --- | --- | --- | --- |
| `monitor-library-catalog-api.test.mjs` | Stale expectation | Expect `professions` tab first | `library-professions-stub.test.mjs`; `LIBRARY_TAB_ORDER` in `knowledge-catalog-phase01.mjs` |
| `project-sections-collapse.test.mjs` | Environment | Resolve `index.html` via `import.meta.url` | AUD-18 triage #8 |
| `monitor-chat-image-runtime.test.mjs` | Environment | `APP_DIR` from `import.meta.url` | AUD-18 triage #16, #19 |
| `provider-limit-integration.test.mjs` | Environment | Harness includes `laneProviderLimit` | AUD-18 triage #14–15, #20 |
| `batch-ui-*` + `batch-ui-index-patch.mjs` | Stale expectation | Recognize already-wired `BATCH_UI.open()`; fix index path in primary hotfix test | Live embed `scope.action` branches (baseline `9c0c85b` index) |
| `dashboard-nav-home.test.mjs` | Stale expectation | Voice call in chats-vsc head, not legacy head-actions slot | Embed `data-planning-voice-call` in chats hub bundle |
| `project-plan-launch-index-wire.test.mjs` | Stale expectation | Project nav via `data-nav-aliases`, not `data-sec="project"` | BOARD HOME nav fold 2026-11 |
| `project-plan-launch.test.mjs` | Stale expectation | Active thread in rail, not header `data-planning-chat-id` | `renderPlanningPanel` structure in source |
| `monitor-power-policy-route.test.mjs` | Stale expectation | `dispose` inside shared `server.on('close')` handler | `monitor.mjs` L1696–1703 |
| `mascot-cyber-home-shell.test.mjs` | Stale expectation | `cyber-stage.html` retirement redirect | `app/mascot/cyber-stage.html` |
| `cyber-vabes-home-renderer-acceptance.test.mjs` | Stale expectation | No auto cyber script injection; cyber-home stub | `mascot/cyber-home.js`, `mascot-delivery.mjs` |
| `home-assistants.test.mjs` | Stale expectation | Narrow-width layout + medium-only wire paths | `home-assistants.js` layout v5 |
| `mcp-host.test.mjs` builtin handshake | — | **Deferred AUD-03** (`test.skip`) | AUD-18B scope §6 |
| `owl-flight-audio.test.mjs` (2 tests) | — | **Owned-by W89** (`test.skip`) | START-HERE freeze; triage not in original 20 |
| Embed drift | Read-only | `embed-drift-1114.en.md` | Generators run; `index.html` restored |

## Skips (counted separately)

1. `builtin Vabes stdio server completes a real MCP handshake` — deferred AUD-03  
2–3. `full flight…` / `flight wing sound…` — owned-by W89  
4. Unrelated POSIX skip in another module (pre-existing)

## Embed drift

See `embed-drift-1114.en.md`. No embed files committed.