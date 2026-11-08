VERDICT: NO-GO cursor/PROJECT-PLAN-PAGE 77bf09a6a92d6f8942445ad47eb1d40c99de4ecc

# Review PROJECT-PLAN-PAGE-PLAN-2 (S, 2026-11-04)

Scope: delta c7162b8..77bf09a = app/lib/plan-evidence.mjs (+ test). Pure module, not yet wired (PLAN-2-WIRE in flight by K). No SEC area touched (reads BOARD/OWNER-ANSWERS text only, no network/process).

Checks: `npm test` 123/123 green. Mutation `doneRelease: 50 -> 5` => 1 focused test fails (15 pass / 1 fail); reverted.

## Findings
1. **Negated acceptance counts as owner-accepted (blocking).** `sliceLevelsFromOwnerAnswers` matches `/принято|accepted|owner accepted/i` anywhere on a line. Verified: `- 2026-11-04 · FOO-1 · не принято, переделать` -> `FOO-1 = 100` (ownerAccepted). Also «not accepted». CLAUDE.md: never infer owner-accepted from anything else; this level also drives the top "verified" bar. Fix: reject lines with `не принято|непринят|not accepted|rejected|отклон` (or require `\bпринято\b` not preceded by «не») + a test for the negative form.
2. **`buildSliceLevelIndex(board, owner)` throws when `io` is omitted** (`io.readFile` on undefined; reproduced: TypeError). The sibling `createBoardEvidenceCache` defaults io, this one does not. Fix: `io = {}` default (and reuse the default fs reader) + one test calling it without io.
3. Nit: `DONE K X -- claim released` lines are scored as CLAIM (10) via the "claim released" text; harmless (max wins) but misleading. Nit: READY lines key on the branch name (`HEADER-REPORT-FILTERS`), not slice id, so all slices of a branch share one id.

Not rerun: runtime / wiring (not present in this SHA).
