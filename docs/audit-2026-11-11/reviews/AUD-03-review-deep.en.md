# AUD-03 deep review

Reviewer: **Cursor-A** · Branch: `cursor/AUD-03` · Head: `dd779a694fcd12d24998ecd2f4c795de5c08df00` · Worktree: `_review-A`

**Verdict: GO (deep)**

## Checks

| # | must | Evidence |
|---|------|----------|
| 1 | yes | `rg statusCache` → `monitor.mjs:582-584,1629` only. `status()` callers: `:1168` `dayReport` (reads `S.*` only), `:1292` `getStatus` for owl/Telegram. `rg 'status\(\)\.[a-zA-Z]+\s*=' app` → none. `createMonitorStatusCache` returns shared `body` within TTL (`aud-03-event-loop.test.mjs` `status cache returns the same object within TTL`); no server caller mutates cached fields. |
| 2 | yes | `GET /api/status` `monitor.mjs:1626-1636` — `cors` only, no `denyUnlessTokenRoute`; body/etag from `statusCache.get()` regardless of token. Status payload has no token-gated secret fields (token via separate `/api/session/token`). |
| 3 | yes | `MAIN_THREAD_SPAWN_ALLOWLIST` — **5 entries** in `main-thread-spawn-allowlist.mjs:2-8`, each file path + reason string; test `main-thread spawn guard allowlist is explicit` walks `app/**/*.mjs` (excl tests), 0 violations. |
| 4 | yes | `git diff 11065ac..dd779a6 planning-architect-cli.mjs` adds `resolveExecutableAsync`; sync `resolveExecutable` unchanged. Scripted compare of candidate-order lines (`tryList`/`seen`/`wellKnown` loops) → **CANDIDATE_ORDER_MATCH** between sync and async resolvers. |
| 5 | no | Cache TTL: test `architect cli async cache uses one executable resolution per TTL`. `failPlanningCli` / `runPlanningArchitectCli` call `invalidateArchitectCliCache` on `not-installed` (`planning-architect-cli.mjs:406,450`) — no named unit test asserting map empty after `not-installed`. Worker: `runPlanningArchitectCliAsync` passes `resolvedExecutable` in `workerData` (`:134-136`); `runPlanningArchitectCli` uses `input.resolvedExecutable \|\| resolveExecutable` (`:446`) — no dedicated test asserting worker spawn skips `--version` when `resolvedExecutable` set (covered indirectly by async cache test `resolves++` count). |
| 6 | no | `monitor-loop-lag.mjs:25-26` `timer.unref?.()`; `dispose()` clears interval. `monitor-restart-gate.mjs` — no interval (tick-driven). CLI resolve cache is in-memory `Map` (no timer). |
| 7 | no | `node --test app/lib/mcp-host.test.mjs` → `✔ builtin Vabes stdio server completes a real MCP handshake (398.8856ms)` — not skipped. |
| 8 | no | `aud-03-event-loop.test.mjs` test `mcp refresh with a slow probe does not block a 20 ms timer` — `missingLines.length <= 1` for `mcp subscription cli missing` after slow refresh (`:89-90`). |

## Focused tests

`node --test app/lib/aud-03-event-loop.test.mjs app/lib/mcp-host.test.mjs` — **22/22 pass** (5 aud-03 + 17 mcp-host).

## FIX (non-blocking)

1. Add unit test: seed `cliResolveCache`, run `failPlanningCli` / ENOENT path, assert cache empty.
2. Add worker test: `resolvedExecutable` injected → spawn mock receives no `--version` argv.

## BOARD

`VERDICT Cursor-A AUD-03 cursor/AUD-03 dd779a694fcd12d24998ecd2f4c795de5c08df00 GO (deep)`