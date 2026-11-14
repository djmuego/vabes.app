# AUD-03 — event loop unblock (source-ready)

## Suite (Node 24.20.0)

- Full `app` suite: **1419** tests, **1399** pass, **19** fail, **1** skip.
- Fail names match `probe-app-0004-fail.txt` (22 names); **3** owl-flight / MCP-handshake cases pass this run (allowed variance per NIGHT-RUN).
- Focused: `aud-03-event-loop.test.mjs` 5/5; `mcp-host.test.mjs` handshake no longer skipped (toolCount ≥ 4).
- `node --check app/monitor.mjs` OK.

## Main-thread spawn inventory

| Location | Call | Trigger |
|----------|------|---------|
| `app/monitor.mjs` | `execFileSync` taskkill / PowerShell | Owner lane control (AUD-15) |
| `app/monitor.mjs` | `spawn` terminals / explorer | Owner actions |
| `app/lib/chats-terminal.mjs` | `spawnSync` taskkill | PTY cleanup on owner stop |
| `app/lib/mcp-host.mjs` | `spawnSync` taskkill | MCP session tree kill |
| `app/lib/mcp-github-preset.mjs` | `spawnSync` where (sync API) | Tests only on hot path; stack uses `mcpCommandOnPathAsync` |
| `app/lib/planning-architect-cli.mjs` | `spawnSync` resolve/run | Worker fallback + injected test hooks |

Timers and `/api/status` no longer run sync CLI probes on the main thread; MCP refresh uses async cached probes; status uses 1 s TTL + ETag.

## Deferred (owner-present)

- 10 min soak: `/favicon.ico` max &lt; 150 ms, `/api/status` &lt; 30 ms or 304, no `loop-lag` spam in log.

## Log / lag

- `loop-lag` logged at most once per minute when max &gt; 250 ms.
- MCP missing-binary logs deduped per row id via `logOnStateChange`.