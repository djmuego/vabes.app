# ARCH-CHOICE-1A review 4 — Lane-S (STRONG, short form)

Head `21096320f53bc781f6d1b6e74c54291bc0b6d247` (`cursor/ARCH-CHOICE-1A`), on `19b7b785` (the head of review 3): 2 files (`architect-cli-errors.mjs`, its test). Reviewed in `.worktrees\_review-B`; `HEAD` matched.

## Defects of review 3 -> evidence

| Defect | Result | file:line |
|---|---|---|
| A. DST offset taken at "now" | Fixed | `architect-cli-errors.mjs` `zonedWallToUtc` recomputes the offset at the resulting instant. Probe: now 03-07 12:00 LA, `Mar 9, 9am` -> `2026-03-09T09:00:00-07:00`. Test added. |
| B. Date taken in UTC | Fixed | `calendarYmdInZone` (Intl, in the zone). Probe: now 01-16 04:00Z, `10pm (LA)` -> `2026-01-15T22:00:00-08:00`. Test added. |

Extra probes OK: `9am` on the spring-forward day -> `-07:00`; Tokyo past dated reset -> next year; Auckland 31 Dec; fall-back `1:30am` -> `-07:00`.

## Remaining defects (all of them)

**B1. An unknown time zone now throws.** `calendarYmdInZone` builds `new Intl.DateTimeFormat(..., { timeZone })` with no guard. `parseArchitectLimitRetryAt('resets 9am (Bogus/Zone)', now)` throws `RangeError: Invalid time zone`; the previous head returned `null` (the old `zoneOffsetMinutesAt` guards the zone with try/catch). The caller `classifyCliFailure` (limit branch) has no catch, so a limit message with an odd zone name would crash the failure path instead of giving `retryAt: null`. Fix: in `calendarYmdInZone` catch the RangeError and return `null`, and have `parseResetsClause` return `null` on it; add a test that a bogus zone gives `null` without throwing.

**B2. The offset recompute loop is not tested.** Mutation M1 (loop count 4 -> 0 in `zonedWallToUtc`) survives: 20/20 pass. The shipped DST test (`Mar 9, 9am`) is correct already at the first pass. The loop matters when the wall time is on the transition day after the switch, e.g. now = 2026-03-08T12:00Z, `resets 9am (America/Los_Angeles)` -> `2026-03-08T09:00:00-07:00` (a first pass at -08:00 gives 10:00-07:00... i.e. wrong). Fix: add this test; M1 must then fail.

Not blocking, noted: a nonexistent date (`Feb 29` in a non-leap year) is accepted as `2026-02-29T...` (existed before this rework).

## Mutations (reverted; worktree clean)

- M1 loop 4 -> 0: survives (B2).
- M2 calendar from UTC again: caught (1 fail).

## Tests

- Focused errors file: 20/20 on Node 24.
- Whole suite inside `app\` on Node 24 in slot `vabes-s`: 1612 tests, 1608 pass, 0 fail, 4 skip; 0 net-new failing names vs the empty control list. Slot released.

## Owner acceptance after rework and apply

Unchanged from review 3.

VERDICT: NO-GO
