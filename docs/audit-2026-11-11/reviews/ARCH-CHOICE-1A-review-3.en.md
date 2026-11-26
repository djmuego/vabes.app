# ARCH-CHOICE-1A review 3 — Lane-S (STRONG, short form)

Head `19b7b785349edcc71e0f9887458b8c249e1b5bee` (`cursor/ARCH-CHOICE-1A`), on `906299ed` (the head of review 2) — `git range-diff` shows one new commit, 4 files (+130/-13). Reviewed in `.worktrees\_review-B`; `HEAD` matched, worktree clean.

## Blockers of review 2 → evidence

| Blocker | Result | file:line |
|---|---|---|
| 1. IANA zones, DST | Partly | `app/lib/architect-cli-errors.mjs:65-80` resolves any zone through `Intl` (London, Los Angeles tests pass), but the offset is taken at `nowMs`, not at the reset instant (defect A below) |
| 2. Malformed clock, past dated reset | Done | `architect-cli-errors.mjs:37` bounds 12-hour values; `:109-119` rolls a past dated reset to the next year. Tests `architect-cli-errors.test.mjs:90-111` |
| 3. Invalid-model no-spawn route test | Done | `app/owl-brain.test.mjs:119-153`: unknown and forbidden id both `invalid-model`, `spawns === 0` |
| 4. Profile invariants pinned | Done | `architect-provider-models.test.mjs:18-47`: Codex ordinary+strong IDs, cap 12, public projection keys |

## Remaining defects (all of them)

**A. Offset is computed at "now", so a reset across a DST change is an hour off.** `parseResetsClause` calls `zoneOffsetMinutesAt(zoneName, nowMs)` once (`:80`) and uses it for the target. Probe: now = 2026-03-07 12:00 America/Los_Angeles, `resets Mar 9, 9am (America/Los_Angeles)` returns `2026-03-09T09:00:00-08:00`; the zone is on -07:00 from 8 March. The reserve would unblock the provider an hour late. Fix: compute the offset for the target wall-clock time (resolve once with the now-offset, recompute the offset at the resulting instant, and use that), and add the test above.

**B. The calendar date is taken in UTC, not in the reset's zone.** `:93-95,98` use `getUTCFullYear/Month/Date` of `nowMs`. Probe: now = 2026-01-15 20:00 America/Los_Angeles (= 01-16 04:00Z), `resets 10pm (America/Los_Angeles)` returns `2026-01-16T22:00:00-08:00`, 26 hours late; the correct value is `2026-01-15T22:00:00-08:00`. The shipped LA test passes only because it uses a time that is already past. The same slip moves the year/month rollover for dated resets around midnight UTC. Fix: derive year/month/day from `now` formatted in the supplied zone (`Intl.DateTimeFormat` with `timeZone`), and add a western-zone test with an evening reset still ahead of now.

## Mutations (reverted; worktree clean)

- Profile cap 12→24: caught (1 fail).
- Drop `strongModel` from the seed: caught (1 fail).
- Remove the 12-hour bound: caught (1 fail).

## Tests

- Focused on Node 24 (errors, models, owl-brain, cli-mode, failover, planning-cli): 80/80.
- Whole suite inside `app\` on Node 24 in slot `vabes-s`: 1610 tests, 1606 pass, 0 fail, 4 skip; 0 net-new failing names vs the empty control list. Slot released.

## Owner acceptance after rework and apply

Claude+`opus` in one chat, Codex strong model in another, saved-order auto label, a Claude limit that falls back to Codex with the same reset time in status.

VERDICT: NO-GO
