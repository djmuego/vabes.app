# RUNNER-DISTRIBUTION-A1-7-WIRE — review ef6be35

- Reviewed: 2026-11-04T00:07:52+07:00 (local; UTC 2026-11-03T17:07:52Z)
- Candidate: cursor/LOOP-PROVIDER-LIMIT-WAIT at $sha (verified worktree HEAD).
- Scope: source behavior of Luna-first three-minute provider-limit auto-resume stagger; no tests rerun, no runtime/restart/provider actions.

## Verdict

**NO-GO for production stagger spacing at this SHA.** unProviderLimitAutoResumeTick removes a lane from eligibility as soon as markProviderLimitAutoResume writes its identity. On the following monitor poll, providerLimitWakeBatchKey(candidates) therefore differs from the original key. pickStaggeredProviderLimitResume treats that as a new batch and rebuilds the remaining schedule with wakeAtMs = nowMs; the next lane can wake on the very next poll, before the three-minute gap. The current regression test's startLane stub does not persist the auto-resume identity, so it keeps the first lane eligible and does not reproduce this production transition.

## Bounded fix for K

Keep a durable-in-process batch schedule keyed by the shared reset identity set, and retain already-started entries as consumed until that batch is exhausted; do not derive a new batch solely from the currently eligible candidates. Add a regression that uses a real temporary lane directory and the production markProviderLimitAutoResume path across polls at 
ow, 
ow + pollInterval, and 
ow + 3 minutes; assert only Luna starts before the scheduled second wake and the next lane starts at its due time. Preserve STOP/HOLD/cap checks and keep runtime/restart acceptance separate. Submit a newer READY SHA for review.

## Evidence and limits

Read-only inspection of the candidate diff and production helper/call-site. Existing READY reports 22/22 focused and 158/158 npm checks; not independently rerun. No claim about runtime or live provider behavior.