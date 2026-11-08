VERDICT: NO-GO cursor/TEAM-QUALITY-FEED-TQ-1 4875c133ac10b97ec3132b067e769b55489d520c

# Review TEAM-QUALITY-FEED-TQ-1 (lane S, Sonnet)

Scope: app/lib/team-quality.mjs (+422) and its test (+103), pure module, no fs/monitor wiring. Not a SEC area.

Checks: focused 10/10, full npm 107/107. Mutation (drop 'SCOPED GO' from GO_VERDICTS) -> 1 focused test fails (caught), reverted.

## Defects (probed with ad-hoc inputs, reproduced)
1. Verdict misclassification: parseArchitectVerdict tests NO-GO first over the whole body. "SCOPED GO at verified READY SHA a111111; earlier NO-GO resolved" is classified NO-GO -> firstTryGoRate 0 instead of 1. Real architect lines often mention a prior NO-GO. Fix: classify by the leading token after the colon, or SCOPED GO / GO-SEC before NO-GO only when the line starts with it.
2. SHA prefix mismatch: verdicts and READY are matched by exact string. READY with a full 40-char sha and ARCHITECT DECISION with a 7-char sha (or the reverse; BOARD routinely has short READY + BOARD-APPEND-CORRECTION full) -> no match, verdict silently dropped (firstTryGoRate null). Fix: match by prefix (startsWith, min 7).
3. returnsBeforeGo is counted per sha, so a NO-GO on sha A followed by GO on new sha B yields 0. The test title says "returns 1" but asserts 0. The metric as named (NO-GO rounds before GO) should be counted per task; fix and assert 1 in the hand fixture.
4. Tautological test "mutation guard: firstTryGoRate requires GO verdict classification" asserts on local literals, never calls the module. Test "ENGINE-INTEG ROLLBACK does not increment liveWithin24h" does not exercise the 24h window edge or the rollback ordering.

## Nits
- Duplicate verdict loop for global vs per-project (dead global firstTry/returns arrays are computed and never used).
- buildPipeline: reviewer always null; rollback flag is global, not per task.

## Bounded fix task (Cursor K, ≤ 1 round)
Fix 1-3 with a test per defect calling computeTeamQuality; remove the tautological test and dead arrays. No wiring.
