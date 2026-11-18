# AUD-15 review 2 — Lane-C

Head `a61a50957e06dd02f440eca561faab70cdcdeabe` (`cursor/AUD-15`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Reviewed in `.worktrees/_review-C`; `git rev-parse HEAD` matched and the worktree was clean. Task: `../prompts/AUD-15-status-transport.en.md`.

## Short-form checks from review 1

- Stable fingerprints: **FAIL**. `diagnostics.loopLag.at` is regenerated every 10 seconds (`app/lib/monitor-loop-lag.mjs:11-16`) and remains in the `diagnostics` fingerprint (`app/lib/monitor-status-sections.mjs:12-20, 64-74`). `machine()` also samples `cpu` on each build and includes the timestamped `PROCS` snapshot (`app/monitor.mjs:457-475, 485`). These values are not normalized, so an otherwise idle board continues to change the diagnostics version.
- Stream-only refresh driver: present (`app/monitor.mjs:599-609, 611-625`); it refreshes while clients are connected. The unit test confirms notification without an HTTP poll.
- Trailing coalescing: present; a pending latest version payload is flushed after the interval (`app/lib/monitor-status-stream.mjs:32-54`). The focused test observes the trailing payload.
- Full `/api/status` shape: the unfiltered path returns the computed object with `versions` added, and does not pass through `pickStatusSections` (`app/monitor.mjs:1745-1755`). The key test is not a true snapshot: it compares a fixture's keys to the same fixture (`app/lib/monitor-status-transport.test.mjs:94-99`).

## Scope table

| Scope item | Where | Result |
|---|---|---|
| 1. Named sections, own builders/caches, change-only versions | `monitor-status-sections.mjs:76-90`; `monitor.mjs:618-625` | Partial. Versions are calculated per slice, but `refresh()` calls the single full `compute()` and has no per-section builder or content cache. See BLOCKER 2. Fingerprints also include the volatile fields above (BLOCKER 1). |
| 2. Incremental file caches and asynchronous refreshers | `monitor.mjs:489-493, 524-551`; `monitor-status-async-logs.mjs:2-22` | Partial. `buildStatus()` still builds all sections together and performs synchronous status reads. `createAsyncLogsSnapshot` schedules `read()` with `setImmediate`, but `read()` is `logsState()`, which calls synchronous `readJson`; this does not move the I/O off the event loop. See BLOCKER 2. |
| 3. SSE change stream, partial fetches, polling fallback | `monitor.mjs:1726-1755`; `monitor-status-stream.mjs:3-106`; `monitor-status-transport-client.mjs:4-80` | Present: host gate, 15-second heartbeat, 500 ms coalescing, section fetches, and 5-second fallback are wired. |
| 4. Render only affected views | `monitor-status-transport-page.mjs:3-85`; `index.html:26108-26110, 26124-26147, 28193-28196` | Present. The page maps section changes to views and guards the corresponding render calls; focused helper tests pass. |
| 5. Ten-minute lag budget check | Owner-present acceptance | Deferred to owner, as allowed by the task. No live run was performed. |

## Tests table

| Test requirement | Result |
|---|---|
| Version changes only for changed sections | Partial. The content-change cases pass (`monitor-status-transport.test.mjs:39-79`), but tests do not advance `diagnostics.loopLag.at` or the process snapshot, so they miss BLOCKER 1. |
| `?sections=` contents and unknown names | Unit helpers pass (`monitor-status-transport.test.mjs:81-92`); no end-to-end partial-route assertion is present. |
| Stream coalescing, heartbeat, shutdown | Pass (`monitor-status-transport.test.mjs:102-118, 145-154`). |
| View mapping and unaffected rendering | Helper and guard tests pass (`monitor-status-transport.test.mjs:120-143`); the HTML render calls are wired to those guards. |
| Legacy `/api/status` top-level shape | Partial. The implementation preserves full-mode fields, but the fixture comparison at `monitor-status-transport.test.mjs:94-99` does not pin the actual legacy key set. |

## BLOCKER 1 — volatile diagnostics still emit notices while idle

The `diagnostics` slice includes `diagnostics.loopLag.at`, which `createMonitorLoopLag` changes on each 10-second sample. `machine()` adds a newly sampled CPU value on every `buildStatus()` and a `PROCS.at` timestamp updated by its refresh. `stabilizeSliceValue` does not normalize these values. Therefore the diagnostics fingerprint changes without a board-status change, and connected tabs continue to fetch and repaint. Normalize the volatile fields or give them an appropriate separate refresh/version policy. Add tests that advance the loop-lag timestamp and process snapshot while keeping the meaningful status unchanged, then assert the diagnostics version stays stable.

## BLOCKER 2 — full synchronous status build remains on the request and refresh paths

`createSectionedStatus.refresh()` calls `compute()` once for the whole body; it does not cache or rebuild sections independently. `statusCache.get()` therefore still runs `buildStatus()` for all sections. That function performs synchronous reads and system calls; the new `createAsyncLogsSnapshot` only moves the synchronous `logsState()` call into a `setImmediate` callback. With the stream driver, the full synchronous build is requested every second while a client is connected. Implement per-section builders/caches and move the specified I/O to actual asynchronous refreshers. Add tests proving unchanged sections reuse their cached results and the background readers do not block the status computation.

## Test runs

- Focused tests at the review head: 27 passed, 0 failed, 0 skipped. Included `monitor-status-transport.test.mjs`, `monitor-status-transport-client.test.mjs`, `monitor-host-gate-routes.test.mjs`, and `index-main-script-parse.test.mjs`.
- Whole app suite at the review head, in the machine slot with Node 24: 1,589 tests, 1,585 passed, 0 failed, 4 skipped. Control list `probe-app-0118-fail.txt` is empty; 0 net-new failing names. TAP evidence: `docs/audit-2026-11-11/evidence/AUD-15-review-2-app.tap`.
- Review worktree remained clean at `a61a50957e06dd02f440eca561faab70cdcdeabe`.

VERDICT: NO-GO — BLOCKER 1 (volatile diagnostics fingerprint) and BLOCKER 2 (full synchronous, uncached section build); see the fixes above.