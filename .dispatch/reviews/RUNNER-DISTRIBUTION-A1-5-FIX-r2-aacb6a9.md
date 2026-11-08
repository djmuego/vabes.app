# RUNNER-DISTRIBUTION A1-5-FIX-r2 review ? aacb6a9ff7a8f2b2c4446b2b46171075f39d8b49

Verdict: **NO-GO** for the completion guarantee that PLAN READY proves a verified artifact for the selected task.

Evidence: verified `cursor/RUNNER-DISTRIBUTION` HEAD is `aacb6a9ff7a8f2b2c4446b2b46171075f39d8b49`. Read-only source review of `app/lib/plan-queue-consumer.mjs` and its focused test file; READY-reported 11/11 focused and npm 124/124 were not rerun.

The change correctly requires an injected verifier, rejects empty/placeholder/missing artifacts, and rejects an explicit `matchesTask: false`. Two bypasses remain:

1. `verifyPlanArtifact()` accepts `{ exists: true }` with `matchesTask` omitted. The verifier's result therefore does not affirm that the artifact belongs to the selected `{project,id}`. Require explicit `matchesTask === true` (or an equally explicit task identity that is compared to the selection).
2. Exported `formatPlanReadyLine()` accepts any caller-created `{ ok: true, planPath }`, so callers can emit PLAN READY without passing through `verifyPlanArtifact()` / `emitPlanReadyAfterVerification()`. Make the emission boundary impossible to call with an unverified plain object (e.g. keep the formatter private and expose only the verified completion function, or require an unforgeable-in-module verified result). Add regressions for omitted task match and forged verification object.

Next bounded task for K: fix only these two pure-module bypasses in `app/lib/plan-queue-consumer.mjs` and `app/lib/plan-queue-consumer.test.mjs`; add tests for missing `matchesTask`, explicit matching task, mismatched task, and direct forged formatter input. Preserve selection/skip behavior. No Opus wiring, filesystem integration, runtime, restart, or lane apply in this slice.

Timestamp: 2026-11-03T19:44:08+07:00. Static review only; no tests, runtime actions, or provider calls.
