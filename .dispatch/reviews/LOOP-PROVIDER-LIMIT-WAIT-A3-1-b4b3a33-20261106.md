# LOOP-PROVIDER-LIMIT-WAIT-A3-1 review

- Reviewed: 2026-11-06T02:43:46+07:00 (2026-11-05T19:43:46Z)
- Candidate: `cursor/LOOP-PROVIDER-LIMIT-WAIT-A3-1-LOOPS-MAIN` at `b4b3a3392dfbca4f12569bb485168eacc98c4dad` (exact worktree HEAD; clean)
- Parent: `7066d9a6522ac65316294fcdae9b0d51709fe82f`
- Scope: read-only review of the A3-1 pure parser/classifier changes against `D:\project\vabes.app\plans\loop-provider-limit-wait-for-cursor.en.md`; no source edits, runtime, provider calls, or restart.
- Checks: `git diff --check HEAD^ HEAD` clean. `node --test app/provider-limit.test.mjs app/lib/limit-wait.test.mjs`: 14/14 passed. READY-reported npm count was corrected on BOARD to 138/138; full npm suite was not rerun.

## Verdict: NO-GO

The focused tests pass, but four uncovered cases violate this slice's parsing and default-classification contract:

1. **Reset-window bounds are bypassed for absolute and relative hints.** `resetTime` returns absolute timestamps and relative delays before applying the `weekly` 7-day / `5h` 6-hour bound. Repro: a 5-hour limit observed at `2026-11-01T10:00:00Z` with `resets at 2026-11-01T18:00:00Z` returns the 8-hour reset. The classifier then treats it as authoritative and plans to sleep through that timestamp.
2. **Impossible named dates are normalized into real dates.** At `2026-02-25T12:00:00Z`, `weekly limit · resets Feb 31, 11pm` returns `2026-03-03T23:00:00.000Z`. The date must be rejected as unparseable, not normalized.
3. **The repeated hour during a DST fall-back is skipped.** At `2026-11-01T05:45:00Z` in `America/New_York`, `weekly limit · resets 1:30am` returns November 2. The next matching local time is the second 1:30 a.m. on November 1 (`2026-11-01T06:30:00Z`).
4. **The default opt-in uses `vendor` as well as `command`.** With `command: 'codex'`, `vendor: 'claude'`, and no explicit `providerLimitWait`, `classifyIteration` returns `limit`. The spec defaults to enabled only when `command` is `claude`; otherwise it is disabled unless explicitly opted in.

These are direct read-only reproductions against the verified candidate. They do not depend on provider access or runtime state.

## Bounded K follow-up

Rework only the existing A3-1 files. Enforce the window maximum for absolute, relative, named-date, and clock hints; round-trip validate the requested calendar date; resolve both offsets in a DST fold and choose the next future local occurrence; and make the default depend only on `config.command === 'claude'` while preserving explicit true/false overrides. Add focused regressions for each case and retain the RESULT/180-second safe-negative checks. Keep runner/monitor wiring, STOP/HOLD changes, provider calls, and restart out of this slice. Submit a newer READY SHA.

Runtime, wiring, and parent A1-2-r4 acceptance remain unverified by this review.