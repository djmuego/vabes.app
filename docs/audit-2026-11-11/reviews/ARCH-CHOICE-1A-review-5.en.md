# ARCH-CHOICE-1A review 5 — Lane-S (STRONG, short form)

Head `3a87b1c83836a66f7b703277c419178342c9ef92` (`cursor/ARCH-CHOICE-1A`), on `21096320` (head of review 4): 2 files (`architect-cli-errors.mjs`, its test). Reviewed in `.worktrees\_review-B`; `HEAD` matched.

## Defects of review 4 -> evidence

| Defect | Result | file:line |
|---|---|---|
| B1. Unknown zone throws | Fixed | `architect-cli-errors.mjs` `calendarYmdInZone` try/catch returns null; `parseResetsClause` returns null on it. Tests: bogus zone -> `null`; `classifyCliFailure` limit with bogus zone -> class `limit`, `retryAt: null`. |
| B2. Offset loop untested | Fixed | New test: now 2026-03-08T12:00Z, `resets 9am (America/Los_Angeles)` -> `2026-03-08T09:00:00-07:00`. |

## Mutations (reverted; worktree clean)

- M1 loop 4 -> 0 in `zonedWallToUtc`: now caught (1 fail).
- M2 remove the `if (!today) return null` guard: caught (2 fail).

## Tests

- Focused errors file: 23/23 on Node 24.
- Whole suite inside `app\` on Node 24 in slot `vabes-s`: 1615 tests, 1611 pass, 0 fail, 4 skip; 0 net-new failing names vs the empty control list. Slot released.

No remaining defects. Owner acceptance after apply: unchanged from review 3.

VERDICT: GO
