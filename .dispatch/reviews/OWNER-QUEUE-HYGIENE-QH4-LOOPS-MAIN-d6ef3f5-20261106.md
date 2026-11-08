# Review: OWNER-QUEUE-HYGIENE-QH4-LOOPS-MAIN

- Reviewed at: 2026-11-06T01:27:29+07:00 (2026-11-05T18:27:29Z)
- Candidate: `cursor/OWNER-QUEUE-HYGIENE-LOOPS-MAIN` at `d6ef3f5ac12909d732f0669c143f3658c4dc636e`; exact worktree HEAD matched the READY SHA and was clean for the reviewed files.
- Verdict: **NO-GO** for QH-4 at this SHA.
- Scope: pure owner-answer guard and `answerDecision` source wiring only. No runtime, restart, or integration acceptance.

## Evidence

- `git diff --check 56e641bf9b46ae963e66d8dfeafe94a0c1ab035d d6ef3f5ac12909d732f0669c143f3658c4dc636e` is clean.
- `node --test app/lib/owner-answer-guard.test.mjs`: 7/7 passed.
- Independent read-only reproduction: an architect line `GO ... previous candidate was NO-GO` plus a later owner answer for the same ID yields `latestVerdictForId() === "unknown"`; a bare GO is refused. `verdictFromText()` also classifies the leading GO as NO-GO because it searches for any NO-GO substring first.

## Defect

`verdictFromText()` must read the current verdict, not a prior verdict mentioned in its explanation. `latestVerdictForId()` uses `indexAnswers()`, which retains only the newest answer per ID across both authors; a newer owner answer therefore hides the architect verdict before the guard checks `hit.by`.

## Next bounded task for K

After the exact file-claim check, parse the leading/current verdict and select the latest architect verdict independently of owner answers. Add regressions for (1) a current GO that mentions an earlier NO-GO and (2) an owner answer later than an architect GO. Preserve refusal for latest NO-GO/unknown, explicit reason override, and the bulk-ID confirmation rule. Submit a newer READY SHA. No restart.

## Separate dependency note

The QH-1 READY ancestor `bf23f63f2f5dfd46a2c7c499e270afa051a5739f` has a 59-row legacy fixture while the canonical QH spec requires 60 rows. This review does not issue a verdict for that older SHA; keep QH-1 unaccepted until its current candidate is corrected and reviewed.
