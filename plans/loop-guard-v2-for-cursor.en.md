# LOOP-GUARD-V2: stop circling and disk exhaustion (plan for Cursor K)

Chief architect, 2026-11-05. Reviewer: C. Priority P0. Owner order 05.11: «больше такого, чтобы не повторилось».

## Why the current guard missed it
The guard (monitor.mjs guardCheck) stops a lane on:
- `burst`: 6 iterations in 30 min, 80% of them empty;
- `repeatSame`: 4 identical results in a row;
- `repeatBlocked`: 3 BLOCKED in a row on one item.

Three real cases slipped through:
1. **04.11, 20:42–21:47.** Red Hub lanes reported «prepared; await owner push» every ~30 min. Each report was a full paid iteration, and 3 repeats is below every threshold.
2. **05.11.** Luna lane 3 handed items to the strong model 11 times (41 iterations today). The board only showed an orange alert; the daily cap was what finally stopped it.
3. **05.11, 00:36–03:43.** Free space on D: fell from 10.9 GB to 0.5 GB while lanes kept creating worktrees and a Luna release retried. No gate reads the disk.

## Rules to add
1. **OWNER-WAIT PARK.**
   - Trigger: a result of any type whose text, or the lane's `waiting`, says the owner must act. Examples: «ждёт тебя», «await owner», «owner push», «owner GO», «отправку в main делаешь ты».
   - Action: after that iteration, park the lane. Write `STOP` with the text `PARK owner-wait <item>` and create one decision card. Do not poll.
   - Wake-up, on any of these: a new line in that project's `.dispatch/OWNER-ANSWERS.md`; a new BOARD line naming the project's item; a new commit on that project's main; a RESTART file.
   - On wake-up, the board removes only its own PARK STOP and starts the lane, as `restart` does.
2. **NO-PROGRESS.**
   - Progress means one of: a new commit SHA in the result evidence, a new item, or a verdict change.
   - 3 iterations in a row without progress, of any type and any spacing, within 6 h → AUTO-STOP plus one card.
   - A repeat within 6 h → HOLD.
3. **HOP LOOP.**
   - Trigger: the same item is handed to the strong model (BLOCKED MODEL_STRONG) twice within 6 h.
   - Action: mark the item `needs-architect` in the lane's queue state; the lane skips it and continues with other items. Create one card.
   - An orange alert alone is not enough.
4. **DISK GATE** (like the RAM slot gate).
   - free < 15 GB: no release start and no new `git worktree add` (the runner checks before it); orange alert.
   - free < 5 GB: AUTO-STOP every lane with the STOP text `DISK <free> GB`.
   - The board lifts only its own DISK STOPs once free ≥ 20 GB.
   - The gate never deletes anything.
5. **RELEASE RETRY.**
   - A failed release may retry once.
   - A second failure → STOP that lane and create one card.
6. **Reporting.** Each automatic action appends one BOARD line and one owner-log line, and creates one Russian card for the owner. Never a series of cards.

Thresholds go to `lanes.json → guard`: `ownerWaitPark: true, noProgressIters: 3, noProgressHours: 6, hopRepeat: 2, diskWarnGB: 15, diskStopGB: 5, diskResumeGB: 20, releaseRetryMax: 1`.

## Tests (node:test, pure functions first)
- Owner-wait detection with RU and EN variants; wake-up triggers.
- No-progress with mixed types and 30-min spacing. The Red Hub case of 04.11 must stop at the 3rd report.
- Hop loop: the Luna lane 3 case sets the item aside at the 2nd hop.
- Disk gate: thresholds, auto-lift of its own STOPs only, never touches HOLD files written by the owner or the chief architect.
- All existing guard tests stay green.

## Boundaries
- Worktree only, one claim.
- `app/monitor.mjs` and `tools/*-loop/**` are engine files. Live wiring only in an ENGINE-INTEGRATION window, by the chief architect. No HOTFIX-INTEG into the primary by K.
- No new dependencies. No deletes.
- Red Hub lanes 11–13 stay HOLD (the owner works there himself).

## Acceptance
- Replay of the 04.11 Red Hub log → parks at the first «await owner push».
- Replay of the 05.11 Luna lane 3 log → the item is set aside at the 2nd hop; the lane keeps working on other items.
- Simulated 4.9 GB free → every lane gets a DISK STOP; at 20 GB the STOPs are lifted; owner HOLD files are untouched.
