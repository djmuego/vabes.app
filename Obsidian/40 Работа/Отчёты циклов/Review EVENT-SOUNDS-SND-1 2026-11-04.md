VERDICT: GO cursor/EVENT-SOUNDS 5e1624ba081837e824b7b80a0244acfa956538d8 -- SND-1 pure sound-event classifier; 108/108 npm, 11/11 focused; wrong-gap mutation caught; nits below.

# Review EVENT-SOUNDS-SND-1 (2026-11-04)
- Diff vs loops-main: 2 new files (app/lib/sound-events.mjs 270, test 139); no wiring, no I/O, no secrets, no network, no process control. Not SEC.
- npm test: 108/108 pass.
- Mutations (each reverted): WRONG_GAP_MS 60s->1s CAUGHT (1 fail). NOT caught: blocked streak >=2 -> >=3; BLOCKED_STOP_MS 30min -> 99min; MERGE_MS 15s -> 1s; DONE_GAP_MS 30s -> 1s.
## Nits (for K, before wiring in SND-2)
1. BLOCKED escalation (2nd BLOCKED on same unit, lane stopped >=30 min) has zero test coverage.
2. Merge and done-gap windows are not pinned by tests at their boundaries.
3. SILENT_LINE runs before NO-GO/AUTO-STOP, so a real "VERDICT: NO-GO ... parked" line is silent; intended or not, document it.
4. Non-finite nowMs (NaN) skips quiet hours and plays; add a guard in the monitor wiring.
5. quietHoursAllowClass always returns false inside quiet hours (fullSilence branch redundant) - simplify.
