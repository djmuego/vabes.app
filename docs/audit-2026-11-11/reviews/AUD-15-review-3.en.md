# AUD-15 review 3 — Lane-S (short form)

Head `c757986b464c536b3bf50cc2ffb9f8fffa6fd305` (`cursor/AUD-15`), base `1e7ab83…`. Reviewed in `.worktrees/_review-B`, HEAD verified. Against review 2.

| Review-2 item | Where | Result |
|---|---|---|
| BLOCKER 1 volatile diagnostics | `monitor-status-sections.mjs` stabilizeSliceValue (loopLag.at, machine.cpu, procs.at dropped); tests `monitor-status-transport.test.mjs` "loopLag sample timestamps…", "volatile machine cpu…" | Closed |
| BLOCKER 2 per-section builders/caches | `monitor-status-build.mjs` (signature -> cached slice); `monitor.mjs` slices; async logs via `fs.promises` | Closed in form, **new defect below** |
| Full `/api/status` key set | unchanged | Not re-pinned (see FIX 1) |

## BLOCKER 1 — the `lanes` cache never sees time or process death

`slices.lanes.signature` is `laneInputsSignature()` = mtimes of loop.log, config.json, STOP, loop.pid only (`monitor.mjs`). `laneStatus(l, now)` (`monitor.mjs:272-335`) also depends on `now` and on `alive(pid)`: `stuck` when the process lives and the log is silent for 75 min (line 299), `iterMin`, `logAgeMin`, the 24 h `hours` histogram, `procAlive`, provider limit windows. A stuck lane is exactly one whose log stops changing, so its signature never changes: the cached slice stays `working` forever, the "Упали или зависли" bottleneck and attention alerts never appear, `logAgeMin` freezes. The same holds for a lane process that dies without touching a watched file. `events`, `tokensSummary` and `power`/`summary` are derived from this cached slice, so they freeze too. Before this change every build recomputed them. That is a regression of the board's main safety signal.

Fix: add a time bucket (e.g. `Math.floor(now/15000)`) and the `alive(pid)` result per lane to the lanes signature (cost: one `process.kill(pid,0)` per lane), and test it with a lane whose log mtime is fixed while `now` advances 76 min (state becomes `stuck`) and with a pid that stops being alive. Mutation to prove the test: drop the bucket from the signature — the test must fail.

## FIX 1 — pin the legacy key set

`monitor-status-transport.test.mjs` still compares a fixture's keys to itself. Now that every section is rebuilt from slices (`Object.assign` over `core()`), a missing legacy top-level key would pass. Add a test of the full `/api/status` body with the real slice builders against the fixed key list of base `1e7ab83` (version, started, clientBuild, node, now, machine, logs, bottlenecks, apps, attention, decisions, projects, power, lanes, feed, releasesToday, blockedToday, systemEvents, summary, telegram, projectRegistry, attentionPolicy, guard, caps, tokens, owl, mcp, connectorStatus, runtime, diagnostics, gate fields, versions).

## FIX 2 — stream rebuild guard can skip a cycle

`statusCache.compute` returns the previous body while `statusStreamRebuildInFlight` and `now - lastStatusStreamFullBuildAt < 5000`; the timer fires every 5000 ms, so timer jitter of a few ms returns the stale body and the real rebuild waits another 5 s. Use `<= STATUS_STREAM_REBUILD_MS - 250` or drop the guard (the slice caches already make the rebuild cheap). Minor; fix together with BLOCKER 1.

## Tests

Whole app suite in the machine slot, Node 24, at the head: 1592 tests, 1588 pass, 0 fail, 4 skip; control list empty, 0 net-new. TAP: `docs/audit-2026-11-11/evidence/AUD-15-review-3-app.tap`. No mutation was run on the lanes path because the defect is a missing input, shown by reading `laneStatus`.

VERDICT: NO-GO — BLOCKER 1 (lanes cache ignores time and process liveness); FIX 1 and FIX 2 with it.
