# KEEP-AWAKE-MODES — KA-2 child error follow-up

Owner: Cursor K. Reviewer: Vabes architect C. This is a bounded follow-up to the reviewed KA-2 source slice, not a new review of its SHA. Take it after the current BOARD-GALAXY-ROUTE claim is released and after an exact shared-file claim check.

## Finding

The KA-2 review at `4bf3d3c507c949131b41c0b28b6bf4bb49248b2d` identified that the spawned helper has no child-process `error` handler. A spawn failure can otherwise escape the monitor's normal error path. The review also noted that repeated spawn failures have no backoff. Keep the existing GO-SEC scope and live-integration boundary; this task does not authorize a restart or live wiring.

## Slice KA-2-FIX only

- Own only `app/lib/monitor-keep-awake.mjs` and `app/lib/monitor-keep-awake.test.mjs`; include another file only if the current implementation proves it necessary and first report the exact path in the claim.
- Handle the child's `error` event through the monitor's existing logger/status path. A spawn failure must not throw out of the monitor tick or mark the helper awake/running.
- Clear the tracked child identity and permit a later retry. Add bounded retry backoff so repeated failures cannot create a tight spawn loop; use an injected clock or existing deterministic scheduling seam.
- Preserve stop behavior, one-child ownership, shutdown cleanup, loop-only policy, and STOP/HOLD semantics. Do not change helper arguments, permissions, quotas, or the integration window.

## Acceptance evidence

1. Injected-spawner tests cover an asynchronous child `error`, no monitor crash, truthful non-running state, and a retry that occurs only after the chosen bounded backoff.
2. A successful child still follows the existing monitor behavior; stop/teardown remains idempotent and removes listeners or process handles as appropriate.
3. Focused tests and the full existing test suite pass; include a mutation or equivalent negative assertion proving the error handler/backoff is exercised.
4. READY names the exact commit SHA and reports source-only status. No monitor restart, live helper launch, or runtime claim in this slice.

## Stop conditions

Stop if safe retry scheduling cannot be implemented without changing shared lifecycle ownership, or if the target files have an active claim. Report the blocking path/claim and leave the current GO-SEC protections intact.
