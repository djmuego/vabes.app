# AUD-15 review 1 — Lane-S

Head `414c4c228f83d941144beec0687d74f9cb55c358` (`cursor/AUD-15`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Reviewed in `.worktrees/_review-B` after `git rev-parse HEAD` = the head above. Task: `..\prompts\AUD-15-status-transport.en.md`.

## Scope table

| Scope item | Where | Result |
|---|---|---|
| 1 sections with versions; `versions` added to `/api/status`, shape kept | `monitor-status-sections.mjs` (`createSectionedStatus`, `SECTION_FIELDS`), `monitor.mjs:599-613` | Shape kept. Versions are **not** change-only: BLOCKER 1. Sections are slices of one full rebuild, not separate builders with caches (scope says "its own builder, its own cache") — named as deferred in READY only for the log builders |
| 2 incremental builders, async refreshers | `monitor-status-async-logs.mjs`, `monitor.mjs:493` | Only `logsState` is moved off the request path. `buildStatus()` still rebuilds everything synchronously on every cache miss (1 s). The READY defers the rest to the owner; that is a scope gap, not an owner-present item |
| 3 `GET /api/status/events`, heartbeat 15 s, ≤2 notices/s, `?sections=`, polling fallback | `monitor.mjs:1708-1726`, `monitor-status-stream.mjs`, `monitor-status-transport-client.mjs` | Route, heartbeat, `?sections=`, fallback exist. Nothing drives the stream (BLOCKER 2); coalescing drops notices (FIX 1) |
| 4 `render(changedSections)` skips unaffected views | `index.html:26108-26146`, `monitor-status-transport-page.mjs` | Present; `viewsForSections` / `planStatusRenders` tested. Cannot be exercised until the notices are real |
| 5 lag-monitor budget | — | Owner-present, deferred in READY. Fine |

## Tests

Whole app suite at the head, inside the machine slot, Node 24: 1586 tests, 1582 pass, 0 fail, 4 skip → 0 net-new vs the empty control list. Task worktree clean (the only untracked file in `_review-B` is a leftover of an older review, not of this branch).

The suite is green because the fixtures hide both blockers (`monitor-status-transport.test.mjs:29-41` pins `now: 100` and never lets time move; the stream test never connects `createStatusVersionStream` to a status cache).

Probe in the reviewer's worktree (module code at the head, not a mutation):

- `createSectionedStatus` with a compute that returns `{projects:[], lanes:[], now: t++, started: 1}`: two refreshes with identical data → `diagnostics` goes 1 → 2, the other six stay at 1.
- `createStatusVersionStream` with `notify({lanes:1})` then `notify({lanes:2})` inside 500 ms: the subscriber receives one chunk, only `lanes:1`.

## BLOCKER 1 — the idle board is never idle: `now` is inside the `diagnostics` fingerprint

`SECTION_FIELDS.diagnostics` (`monitor-status-sections.mjs:20`) contains `now`, and `buildStatus()` returns a fresh `now` on every rebuild (`monitor.mjs:575`). So every cache miss bumps `diagnostics`, the stream notifies, and each tab fetches `?sections=diagnostics` and repaints `header`, `tiles`, `logs`, `settings` — at least once per second per tab, the opposite of the goal and of the owner acceptance (no full transfers on an idle board, < 20 KB in 5 minutes). Any other volatile field in a slice (`machine` metrics, `age`/`recent` timestamps in `lanes`) has the same effect and must be checked.

Fix: fingerprint a slice without volatile fields (`now`, `started` already constant, per-rebuild timestamps; `machine` samples need a coarse rounding or their own refresher), keep `now`/`started` in `CORE_KEYS` only; add a test whose compute advances `now` (and a machine sample) between two refreshes and expects no version change. Drop the `now` literal pin in the existing fixtures.

## BLOCKER 2 — the stream never fires without a polling client

`statusVersionStream.notify` is called only inside the `statusCache` compute, and `statusCache.get()` runs only when some code asks for the status. The page now fetches `/api/status` once and then waits for notices; no timer in `monitor.mjs` recomputes status (`onHeartbeat` is declared in `createStatusVersionStream` and not passed). Result: a single open tab sees no update after the first load except when something else (the Telegram tick, the owl brain) happens to call `status()` — "Starting a cycle updates the lane view within 1 s" cannot pass, and with the stream open the 5 s polling that used to refresh the page is gone.

Fix: while `statusVersionStream.clientCount() > 0`, a 1 s `unref`ed timer calls `statusCache.get()` (the 1 s cache already bounds the cost; the real saving then needs scope 1–2 builders — say so in READY), stopped when the last client leaves and on shutdown. Test: a stream client plus a compute whose input changes, with a fake clock, receives a notice without any `/api/status` request.

## FIX 1 — coalescing drops a notice instead of delaying it

`broadcast` returns when `now - lastEmitAt < minIntervalMs` and nothing re-sends later; the compute path calls `notify` once per version change (`lastStreamVersions`). Two changes inside 500 ms → the second is lost until the next unrelated change, and the page shows stale data. The existing test passes because it only counts notices. Fix: keep the pending latest payload and flush it with a `setTimeout` at the end of the window (trailing edge); test that the final state is delivered.

## FIX 2 — first connect

On the first SSE message `versions` in the client is still `null` (or the version of the earlier `fetchFull` race), so `diffSectionVersions` lists every section and the page downloads all of them again straight after the full fetch. Set `versions` from the full fetch before reading notices, or ignore a notice whose versions equal the fetched ones; add a client test with a fake `EventSource`/`fetch` (the client module has no test today).

## Notes (non-blocking)

- `/api/status/events` checks only `hostAllowed`, as `/api/status` does; consistent with "like other routes".
- The `?sections=` response drops the ETag; fine.
- Shutdown: `closeAll()` is on `server.on('close')`; OK.

VERDICT: NO-GO — BLOCKER 1 (volatile `now` bumps `diagnostics` every rebuild) and BLOCKER 2 (nothing drives the stream), with FIX 1–2.
