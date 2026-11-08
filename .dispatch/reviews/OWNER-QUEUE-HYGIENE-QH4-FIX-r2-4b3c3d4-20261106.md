# Review: OWNER-QUEUE-HYGIENE-QH4-FIX-R2

- Reviewed at: 2026-11-06T01:44:10+07:00 (2026-11-05T18:44:10Z)
- Candidate: `cursor/OWNER-QUEUE-HYGIENE-LOOPS-MAIN` at `4b3c3d407ec182318bd614d8d8da5d61edf76f7e`; the exact READY SHA matched the clean worktree HEAD.
- Verdict: **NO-GO** for QH-4 at this SHA.
- Scope: QH-4 owner-answer guard fix delta only (`app/lib/owner-answer-guard.mjs`, its focused test). The QH-5 ancestor at `c8991afff1c3edc5535370c6f8d68415b8e72cd2` is not accepted by this review. No runtime, restart, or integration acceptance.

## Evidence

- `git diff --check HEAD^ HEAD`: clean.
- `node --test app/lib/owner-answer-guard.test.mjs app/lib/decision-model.test.mjs`: 19/19 passed.
- READY reports 8/8 guard checks, 31/31 focused hygiene checks, and `npm` 154/154; these broader results were not rerun for this review.
- Independent read-only reproduction with an older status row (`GO: older scoped approval`) and a later `ARCHITECT DECISION` whose text is `CHECK: current verdict is unknown` returned `latestVerdictForId() === "GO"`; the bare GO submission was accepted.

## Defect

`latestArchitectAnswerForId()` selects the later architect decision, but `latestVerdictForId()` updates the prior status verdict only when `verdictFromText()` recognizes GO or NO-GO. A later architect decision that parses as `unknown` therefore leaves an older GO active and lets a bare owner GO through. This violates the fail-closed QH-4 rule for an unknown latest verdict.

## Next bounded task for K

After the active LOOP-STRONG-A1-2 claim is safely released and the exact owner-answer file claim is clear, make a newer architect decision with an unrecognized verdict override an older status GO to `unknown`. Add a regression for older GO plus a later `ARCHITECT DECISION` whose text is not a recognized verdict; preserve later recognized GO/NO-GO, the owner-answer ordering regression, reasoned override, and bulk-ID confirmation. Submit a newer READY SHA. No restart.
