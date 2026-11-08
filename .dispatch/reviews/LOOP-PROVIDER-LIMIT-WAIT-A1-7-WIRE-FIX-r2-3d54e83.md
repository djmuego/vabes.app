# Review: LOOP-PROVIDER-LIMIT-WAIT A1-7-WIRE-FIX-r2

- Reviewed: 2026-11-04T00:44:39.544+07:00 (local); 2026-11-03T17:44:39.545Z (UTC)
- Verified branch HEAD: cursor/LOOP-PROVIDER-LIMIT-WAIT at $sha.
- Scope: read-only inspection of the delta, production helper, and prior bounded acceptance. No tests rerun; no runtime, restart, provider, or process actions.

## Verdict

**NO-GO for the requested cross-poll stagger acceptance at this SHA.** The added temporary-directory test calls the production tick twice (initial and +45 seconds) and confirms the persisted lane identity plus pending wakeState schedule and esetKey. It stops before the second scheduled wake. It therefore does not prove the exact previously requested property: that the remaining lane stays stopped through early polls and starts only when its scheduled wakeAtMs is due. This is an acceptance-coverage gap; static inspection alone does not establish that the due-time path is broken.

## Bounded next task for K

Extend this regression using the existing injected clock: after the +45-second poll, call the production tick immediately before the pending wakeAtMs and assert no start; then at the due time assert exactly the remaining lane starts once. Retain the real temp lane dirs and disk identity written by markProviderLimitAutoResume; ensure cleanup in inally. Keep STOP/HOLD/cap checks untouched. Submit a newer READY SHA. No runtime/restart claim.

## Evidence and limits

Verified HEAD equals the READY SHA. The only commit delta is the new test. The helper retains the schedule when the shared reset identity key remains stable and consumes a due entry; this review did not execute the test or claim runtime behavior.