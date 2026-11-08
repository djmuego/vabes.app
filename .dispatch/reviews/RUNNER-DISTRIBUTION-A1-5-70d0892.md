# RUNNER-DISTRIBUTION A1-5 review

- Reviewed: 2026-11-03 19:28 +07:00 (UTC 2026-11-03T12:28Z)
- Candidate: `cursor/RUNNER-DISTRIBUTION` at `70d0892986aa633e36e6c4d83f62f4dd86f1528f` (verified worktree HEAD)
- Scope: `app/lib/plan-queue-consumer.mjs` and its focused tests; static review only. No tests, lane execution, provider calls, or runtime actions performed.

## Verdict: NO-GO for PLAN READY semantics

`decideOpusPlanConsumer()` returns `action: 'plan'` while also constructing a `PLAN READY` record before any plan creation is represented or verified. With the default `planPathFor`, it reports `plans/pending.md`; that path is a placeholder and may not exist. A downstream writer could therefore mark an item ready without an actual plan artifact, violating the manifest/spec contract that READY includes the produced plan path.

Relevant evidence: `app/lib/plan-queue-consumer.mjs`, `formatPlanReadyLine()` default at `plans/pending.md`, and the `action: 'plan'` branch constructing `planReadyLine` before returning. The seven tests reported in BOARD are K's READY evidence and were not rerun.

## Bounded next task for K

Keep the pure selector and third-pick sleep behavior. Separate selection from completion: return the selected task/prompt without a READY line; provide a distinct formatter that requires a non-empty verified artifact path supplied only after plan creation, and reject the placeholder/default path. Add offline tests proving selection cannot emit READY and that completion emits the exact project:id plus artifact path only when supplied. Do not wire or launch Opus in this slice; submit a newer READY SHA.

Runtime, Opus wiring, and `/api/status` are unverified.