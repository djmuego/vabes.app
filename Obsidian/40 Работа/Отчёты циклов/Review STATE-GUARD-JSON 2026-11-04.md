VERDICT: GO cursor/STATE-GUARD-JSON-WIRE 3634f6e4ada195cfedabe7fa98acdd3dd18d80e9 (stack: cursor/STATE-GUARD-JSON 54003587a3bbfbf6887eed6f8f6b83163ec83c08)

# Review STATE-GUARD-JSON + STATE-GUARD-JSON-WIRE — 2026-11-04 (lane S)

Worktree: .worktrees/sonnet-review-STATE-GUARD-JSON @ 3634f6e (detached; stack also contains the earlier state-guard slices 26fdcfe..78cf9c1 vs loops-main).

## Checks
- `npm test`: 131/131 pass.
- Focused (state-guard-json + monitor-state-guard-json-tick): 15/15 pass.
- Mutation: `sizeDropRatio(...) > threshold` -> `<` in app/lib/state-guard-json.mjs => 6 tests fail (caught). Reverted, tree clean.
- Scope: read-only watcher. Writes only under TMP/state-guard/json; no heal of JSON files, no process control, no network, no secrets printed (lane config.json is fingerprinted, never logged; alert text names the path only). Not a SEC area.

## Findings (non-blocking, follow-ups for K)
1. `boardAuthorized` is never passed from app/monitor.mjs stateGuardTick (hardcoded default false), so every legitimate >20% shrink of status.json/review-queue.json or any lane config.json edit raises an alert. The "without BOARD action" suppression from the spec is effectively not wired.
2. Alert repeats every 60s guardTick until the snapshot refreshes (10-min interval): up to ~10 duplicate alerts per change, each `guardEvents.unshift` (cap 50) — can push real guard events out of the list. Suggest: refresh snapshot (or remember alerted fingerprint) right after alerting.
3. Missing/unreadable file is read as '' -> 100% shrink alert and then snapshot of 0 bytes; acceptable but worth a distinct "file missing" reason.
4. Tick-level test does not cover the monitor.mjs call site (runtime unverified, no restart done by S).

Runtime/owner acceptance not claimed.
