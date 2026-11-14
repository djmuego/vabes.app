# AUD-18 scope item 1 — failing `app` tests triage (Node 24)

**Probe:** `D:\project\vabes.app\.tmp\audit\probe-app-1114-fail.txt` (20 names)  
**TAP evidence:** `D:\project\vabes.app\.tmp\audit\probe-app-1114.tap`  
**Investigation worktree:** `D:\project\vabes.app\.worktrees\_aud-probe`  
**Date:** 2026-11-14  

## Summary counts

| Classification | Count |
| --- | ---: |
| Stale expectation | 14 |
| Environment-dependent | 6 |
| Embed drift | 0 |
| Product defect | 0 |

## Triage table

| # | Test name | Source (under `_aud-probe`) | Cause (summary) | Class |
| --- | --- | --- | --- | --- |
| 1 | builtin Vabes stdio server completes a real MCP handshake | `app/lib/mcp-host.test.mjs` | Builtin MCP server now exposes 9 tools (`vabes_workspace_*`, `vabes_search_knowledge`, `vabes_read_knowledge`, etc. in `vabes-mcp-builtin-server.mjs`); test still asserts `toolCount === 4`. | Stale expectation |
| 2 | catalog api returns phase 0+1 cards for authorized request | `app/lib/monitor-library-catalog-api.test.mjs` | API returns an extra `professions` tab before the four tabs the test deep-equals against. | Stale expectation |
| 3 | cyber home defers quiet mode to dashboard feed detail | `app/lib/cyber-vabes-home-renderer-acceptance.test.mjs` | `mascot/cyber-home.js` is an inert compatibility stub (removes `.cyber-home-stage`); test still expects `attachCyberHomeBoardListener?.(owl)`. | Stale expectation |
| 4 | cyber stage static assets are served from mascot folder only | `app/lib/mascot-cyber-home-shell.test.mjs` | `/mascot/cyber-stage.html` now serves a retirement redirect page without `vabes-puppet.js`; sibling test in the same file already asserts cyber is not injected into the dashboard. | Stale expectation |
| 5 | deliberate mutation: removing runtime script tag fails idempotent second pass expectation | `app/lib/batch-ui-primary-hotfix.test.mjs` | `patchBatchUiSmartDefaults` throws `BATCH_UI open() pattern missing`: live `index.html` `BATCH_UI.open()` includes `scope.action` start/stop branches, so neither the legacy nor the patch substring matches. | Stale expectation |
| 6 | header has Vabes wordmark and call beside chat settings near workspace control | `app/lib/dashboard-nav-home.test.mjs` | Orchestrator header markup no longer places `data-planning-voice-call` immediately inside `data-chats-chat-head-actions` as the regex requires. | Stale expectation |
| 7 | index embeds project plan launch bundle and project page | `app/lib/project-plan-launch-index-wire.test.mjs` | `index.html` still has launch bundle markers and `projectWorkspace`, but `data-sec="project"` was removed (project nav folded into `data-sec="home"` / `data-nav-aliases`). | Stale expectation |
| 8 | index.html uses project hub only (no legacy projectStrip) | `app/lib/project-sections-collapse.test.mjs` | Resolves HTML via `path.join(process.cwd(), 'app', 'index.html')`; suite was run with `cwd` = `…/_aud-probe/app`, yielding `ENOENT` for `app/app/index.html`. | Environment-dependent |
| 9 | intentional quadrants and a small nursery fit compact desktop and320px mobile with stable flat geometry | `app/home-assistants.test.mjs` | `layoutPositions` now returns objects with `node`/`hero` keys; test still asserts those keys are absent (`true !== false` on `'node' in p`). | Stale expectation |
| 10 | monitor dispatch wires only the dedicated controller and does not mutate cycle controls | `app/lib/monitor-power-policy-route.test.mjs` | `monitor.mjs` disposes via `void powerPolicy.dispose();` (line ~1608), not `server.on('close', () => { void powerPolicy.dispose(); })` as asserted. | Stale expectation |
| 11 | patch wires VabesBatchControls into BATCH_UI | `app/lib/batch-ui-index-wire.test.mjs` | Same `BATCH_UI open()` shape mismatch as row 5; patcher cannot recognize already-wired or extended `open()` body. | Stale expectation |
| 12 | primary index patch is idempotent and wires VabesBatchControls | `app/lib/batch-ui-primary-hotfix.test.mjs` | Same root cause as rows 5 and 11. | Stale expectation |
| 13 | project planning keeps its own architect chat in the header without a Vabes rail | `app/lib/project-plan-launch.test.mjs` | Fixture still uses `planningActiveThreadId: 'architect'`; renderer outputs `data-planning-thread="architect"` while test expects `project-architect` in the header selection. | Stale expectation |
| 14 | quoted fixture diff in old iter log while idle does not trigger provider-limit | `app/provider-limit-integration.test.mjs` | VM harness extracts only `laneStatus` from `monitor.mjs`; `laneProviderLimit` (defined earlier, ~L221) is not in context → `ReferenceError` before assertions run. | Environment-dependent |
| 15 | real launch failures and daily cap remain separate | `app/provider-limit-integration.test.mjs` | Same incomplete VM slice / missing `laneProviderLimit` as row 14. | Environment-dependent |
| 16 | runtime exact routes require token and same Origin; static files are fixed allowlist | `app/lib/monitor-chat-image-runtime.test.mjs` | Fixture sets `appDir: path.resolve('app')`; with probe `cwd` under `…/app`, assets resolve under `app/app/` → `/chat-workspace/capture-core.js` returns 404 instead of 200. | Environment-dependent |
| 17 | served mascot script order loads board runtime before cyber frame and home | `app/lib/cyber-vabes-home-renderer-acceptance.test.mjs` | `attachMascotThemes` no longer injects cyber script tags (cyber retired); indices for board/frame/home are missing, so ordering assert fails. | Stale expectation |
| 18 | seven subagents lazy-load shared artwork, exclude the actual legacy/main choice, and own seven console connectors | `app/home-assistants.test.mjs` | SVG connector `d` paths no longer match `/^M .+ C /` (geometry/wiring change in `home-assistants.js`). | Stale expectation |
| 19 | shared integration candidate is idempotent, parses and preserves existing message/footer source | `app/lib/monitor-chat-image-runtime.test.mjs` | Reads `app/index.html` relative to `cwd`; under `…/app` cwd this becomes `app/app/index.html` → `ENOENT`. | Environment-dependent |
| 20 | unstructured limit echo in iter log no longer marks lane limited | `app/provider-limit-integration.test.mjs` | Same VM harness gap as rows 14–15. | Environment-dependent |

## Notes

- No tests were skipped or deleted; each failure is accounted for above.
- Provider-limit rows (14–15, 20) fail before behavioural assertions. Per AUD-18 scope item 2, treat underlying safety logic as authoritative until a harness fix allows re-assertion; root cause here is non-hermetic partial `vm` extraction, not a demonstrated regression in `laneStatus` output.
- BATCH_UI rows (5, 11–12) are grouped with embed parity in the AUD-18 prompt, but the live failure mode is patch/test substring mismatch against an evolved inlined `index.html`, not a missing `tools/build-*` regeneration step — classified as stale expectation.
- Probe run context: paths in TAP confirm `…\.worktrees\_aud-probe\app\…` and several failures consistent with `process.cwd()` = worktree `app/` directory.