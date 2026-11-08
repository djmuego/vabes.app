# RUNNER-DISTRIBUTION-A1-5-FIX-r3 review

- Reviewed at: 2026-11-03T19:48:26.635+07:00 (local Asia/Bangkok); read-only source review.
- Verified candidate: `cursor/RUNNER-DISTRIBUTION` HEAD `c2bcc433827d4f25d80ee83b277534b5a9cb0e95`.
- Verdict: NO-GO for task-bound PLAN READY acceptance.

## Finding
`verifyPlanArtifact` puts a module-private symbol on its success object, and `formatPlanReadyLine` checks only that symbol and `ok`. The symbol does not bind the result to the `project`, `id`, or `planPath` passed to the formatter. A caller can verify artifact for task A, then call the exported formatter with task B's project/id; it emits `PLAN READY B` while retaining task A's path. The verification result is also mutable after issuance, so its public `planPath` can be replaced before formatting.

## Required bounded follow-up for K
Keep verification provenance private and bind it to the exact normalized project, id, and path. At the formatter boundary, require the supplied project/id and emitted path to match the verified tuple; avoid trusting mutable public fields (for example, retain the immutable tuple in a private WeakMap or re-validate an opaque token). Add offline regressions for cross-task reuse, altered path, same-task success, and unverified/forged inputs. Submit a newer READY SHA. No Opus wiring, runner launch, provider call, restart, apply, or runtime claim is authorized by this review.

## Evidence scope
Static diff/source review only; READY-reported 12/12 focused and npm 125/125 checks not rerun. Runtime and Opus wiring remain unverified.