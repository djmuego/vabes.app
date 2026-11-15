# AUD-03 — Unblock the server event loop

Priority: P0 · Block 0 · Findings: P-01, P-03 (first part), A-14, M-02 (log noise) · Depends on: AUD-01 (same file); start from a baseline that contains AUD-05 (same files: `app/monitor.mjs`, `app/lib/planning-architect-cli.mjs`) · Global rules: `00-README.en.md`

## Context

Measured on the live board: about once a minute every request stalls for roughly 3 seconds (`/favicon.ico` took 3036 ms and 2943 ms). Cause: `scheduleMcpHealthCheck` (`app/monitor.mjs:1585-1597`) calls `vabesMcpHost.refresh()` every 60 s; for each row `app/lib/mcp-host.mjs` calls `commandExists` (synchronous `where` through `spawnSync`, `mcp-github-preset.mjs:50`) and, for the `cursor` and `codex` rows, `probeSubscriptionCli` (`mcp-host.mjs:324-334`), which is the synchronous `probePlanningArchitectCli` (`planning-architect-cli.mjs:285-298`): `where.exe` plus `<cli> --version` with timeouts of 8–12 s, all on the main thread.

Also: `/api/status` is recomputed synchronously for every request (134–216 ms, 141 KB, polled every 5 s by each open tab), and every architect message repeats the executable lookup and a `--version` run. The log receives `mcp binary missing {"id":"github"}` once a minute (2074 lines).

## Goal

No timer or request handler blocks the main thread for more than 100 ms; a 10-minute soak shows a worst-case latency under 150 ms for a trivial request.

## Scope

1. **Async, cached CLI resolution.** In `planning-architect-cli.mjs` add `resolveArchitectCli(channel)` (async, `execFile`, same candidate logic as `resolveExecutable`) with an in-memory cache `{ exe, version, checkedAt }`, TTL 10 minutes, invalidated when a run fails with class `not-installed` or a spawn error. Add `probePlanningArchitectCliAsync`. The main thread resolves the executable and passes it to the worker in `workerData` (`resolvedExecutable`); the worker skips its own lookup when it is given. Keep the synchronous functions for tests and as worker fallback.
2. **MCP host probes.** `vabes-mcp-stack.mjs` passes the async cached probe. Make `commandExists` async-capable in `mcp-host.mjs` (await its result) and replace the synchronous `where` in `mcp-github-preset.mjs` and the cursor/codex path checks with async cached lookups (TTL 10 minutes).
3. **Log state changes only.** `mcp binary missing`, `mcp subscription cli missing` and similar are logged when a row's state changes, not on every pass.
4. **Status cache.** Wrap `status()`: recompute at most once per 1000 ms; keep the serialized JSON and a strong ETag (hash of the body); answer `If-None-Match` with 304. Internal callers (owl digest, MCP board status) may use the cached object. Do not change the shape of the status object.
5. **Lag monitor.** Use `perf_hooks.monitorEventLoopDelay`. Every 10 s read max and p99, reset. Log `loop-lag max=<ms> p99=<ms>` when max exceeds 250 ms (at most one line per minute). Expose `diagnostics.loopLag { maxMs, p99Ms, at }` in the status object.
6. **Inventory.** Add a short table to the report: every `spawnSync`, `execSync`, `execFileSync` call reachable from the main thread (`monitor.mjs:418`, `:651`, `chats-terminal.mjs` taskkill, others found), with "on a timer / on a request / on an owner action". Convert those on timers and on read requests. Leave owner-action calls (lane control) as they are and list them for AUD-15.
7. **Guard test.** New test that scans non-test modules under `app/` for synchronous process calls and fails for any file not in an explicit allowlist with a reason per entry.

## Out of scope

Changing the polling model of the page (AUD-15); splitting the page (AUD-14); provider calls.

## Mode

IMPLEMENT in a worktree; apply with a restart in an owner-present window.

## Files

`app/lib/planning-architect-cli.mjs`, `app/lib/planning-architect-cli-worker.mjs`, `app/lib/vabes-mcp-stack.mjs`, `app/lib/mcp-host.mjs`, `app/lib/mcp-github-preset.mjs`, the cursor/codex MCP preset helpers, `app/monitor.mjs` (status wrapper, lag monitor), tests.

## Tests

- With an injected slow probe (resolves after 500 ms) `refresh()` does not block: a timer scheduled every 20 ms during the refresh never observes a gap above 100 ms.
- Cache: two probes within the TTL run the executable once; a `not-installed` failure invalidates.
- Worker uses `resolvedExecutable` and performs no `--version` run (assert on the injected spawn).
- Status: two calls within 1 s return the same object; `If-None-Match` with the current ETag yields 304 with an empty body.
- Log dedupe: three passes with a missing binary write one line.
- Guard test passes with the allowlist.
- `app/lib/mcp-host.test.mjs`, "builtin Vabes stdio server completes a real MCP handshake": AUD-18B (2026-11-15) left this test to you and may have marked it as skipped with the reason "deferred to AUD-03". Remove the skip and make the test pass; if it cannot pass, report why and leave it failing, not skipped.

## Acceptance (PASS)

Tests pass. Owner-present measurement after applying: 10 minutes of requests to `/favicon.ico` every 2 s — maximum under 150 ms; `/api/status` repeated request under 30 ms or 304; no `loop-lag` line in the log during the soak; the MCP list still shows the same states as before.

## Evidence

The latency series (min, median, max), the inventory table, log excerpt.

## Stop conditions

A probe change would alter which executable is chosen for a channel compared with the current logic (differences must be reported, not silently accepted).
