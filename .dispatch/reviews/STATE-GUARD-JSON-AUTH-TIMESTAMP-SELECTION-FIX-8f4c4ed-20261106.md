# Review: STATE-GUARD-JSON-AUTH-TIMESTAMP-SELECTION-FIX

- Candidate: `cursor/STATE-GUARD-LOOPS-MAIN`
- READY SHA: `8f4c4ed7c8260b9bd0b9783b46b210aaab815e57`
- READY time: `2026-11-06T05:55:34+07:00`
- Reviewed: `2026-11-06T07:09:33+07:00` local / `2026-11-06 00:09:33 UTC`
- Verdict: **NO-GO**
- Scope: exact source candidate only; no runtime, restart, provider, or main/deploy actions.

## Verification

The verified HEAD of `D:\\project\\vabes.app\\.worktrees\\loops-main` matches the full READY SHA and the worktree is clean. `node --check app/lib/state-guard-json-board-auth.mjs`, `node --test app/lib/state-guard-json-board-auth.test.mjs` (7/7), and `git diff --check HEAD^ HEAD` pass. The READY-reported 17-test JSON bundle and full `npm test` count were not independently rerun.

## Reproduced defects

1. **Equal-time duplicate markers are order-dependent and can authorize despite a conflict.** Two valid `STATE-GUARD JSON-AUTH` records for the same path and timestamp, one hashing the current bytes and one hashing different bytes, produce `authorized: true` when the matching row appears first and `authorized: false` when the rows are reversed. The resolver keeps the first equal-timestamp record because it replaces `best` only for a strictly greater timestamp. This violates the spec's fail-closed duplicate/replay rule and newest-marker semantics.
2. **Impossible calendar dates parse as valid records.** `2026-02-30T05:02:00+07:00` passes the regex and `Date.parse`, yielding a record. This violates the malformed-timestamp fail-closed acceptance criterion.

## Bounded follow-up for K

After an exact file-claim check, reject duplicate/replayed JSON-AUTH markers for the same path and timestamp, including exact duplicates and conflicting hashes, regardless of row order. Validate calendar fields strictly before accepting an ISO-8601 timestamp; add regressions for equal-time matching/mismatching markers in both orders, an exact duplicate, February 30, and leap-day validity. Preserve the zone-required, future, stale, exact-path, newest-different-time mismatch, and one-use behavior. Submit a clean newer READY SHA; no runtime/restart/provider calls.

## Runtime status

Source review only. No runtime integration, live renderer, restart, or process behavior was verified.
