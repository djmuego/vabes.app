# AUD-15 — Status transport

Priority: P2 · Block 3 · Findings: P-03 · Depends on: AUD-03 · Global rules: `00-README.en.md`

## Context

Each open tab requests `/api/status` every 5 seconds (`setInterval(tick,5000)`). The response is 141 KB and was computed synchronously on every request (134–216 ms). AUD-03 adds a one-second cache and ETag. What remains: the full object is still rebuilt once per second under load, all of it is parsed and the whole page render runs on every tick, and synchronous file reads and owner-action process calls stay on the main thread (see the inventory produced by AUD-03).

## Goal

An idle board costs almost nothing: the page receives a small change notice only when something changed, and building the status never blocks the server for more than 50 ms.

## Scope

1. **Sections with versions.** Split `status()` internally into named sections (projects, lanes, events, connectors, diagnostics, owner questions, tokens summary). Each section has its own builder, its own cache and a version counter that changes only when its content changes. The public `/api/status` response keeps its current shape and adds `versions: { <section>: n }`.
2. **Incremental builders.** Builders reuse parsed data keyed by file mtime and size (several caches of this kind already exist; make it the rule). Move remaining synchronous reads of large files and the PowerShell calls listed in the AUD-03 inventory to asynchronous refreshers that update a section in the background.
3. **Change stream.** `GET /api/status/events` (server-sent events, authorised like other routes, heartbeat every 15 s): emits `{ versions }` when any version changes, at most twice per second. The page subscribes; on a notice it requests `/api/status?sections=a,b` for the changed sections only and re-renders only the views that depend on them. Fall back to polling every 5 s when the stream is unavailable. The widget and Luna keep using plain `/api/status`.
4. **Render on change.** `render()` in the page takes the set of changed sections and skips unaffected views. Views not visible in the current section are not rendered.
5. **Budget check.** The lag monitor from AUD-03 must show no stall above 50 ms attributable to status building during a 10-minute run with all cycles of the fixture set active.

## Out of scope

Changing the content of status; conversation events (separate stream from AUD-06); the page split (AUD-14).

## Mode

IMPLEMENT in a worktree; apply with a restart in an owner-present window.

## Tests

- Version counters change only for sections whose inputs changed (fixture file touched → one section).
- `?sections=` returns only the requested sections plus `versions`; unknown names are ignored.
- Stream: coalescing to two notices per second; heartbeat; clean close on shutdown.
- Page helper `viewsForSections()` maps sections to views; unaffected views are not rendered (spy).
- Old clients: full `/api/status` shape unchanged (snapshot test on keys).

## Acceptance (PASS), owner-present

With the board idle for 5 minutes and one tab open: no full status transfers after the first, only heartbeats; total bytes received under 20 KB. Starting a cycle updates the lane view within 1 s. Lag monitor shows no stall above 50 ms.

## Stop conditions

A consumer outside this repository depends on a field that would move; list it and keep the field.
