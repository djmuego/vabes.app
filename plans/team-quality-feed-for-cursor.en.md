# TEAM-QUALITY-FEED (P1) — loop quality numbers and per-project relay state, read-only

Owner of the spec: Vabes architect. Implementer: K. Reviewer: C. Written 2026-11-05.

Owner decision 2026-11-05: the main thing is that the loops work well. To improve loop quality we first have to measure it. The same numbers feed the Pult and the Galaxy "quality gate" (`plans/galaxy-refactor/23-team-view-v1.en.md`). This spec adds data only, with no UI.

## Inputs (read-only)
- `BOARD.md` lines:
  - `CLAIM <lane> <task> files: …`
  - `READY FOR REVIEW <branch> <sha> reviewer: <name> -- <text with "N/N focused" and "npm N/N">`
  - `VERDICT: GO|SCOPED GO|GO-SEC|NO-GO <branch> <sha> -- …`
  - `ARCHITECT DECISION <id>: (SCOPED) GO|NO-GO at … <sha>`
  - `DONE <lane> <task> <branch> <sha>`
  - `ENGINE-INTEG <family> merged <sha> live <manifest> canary <lane> PASS|ROLLBACK`
- `.dispatch/OWNER-ANSWERS.md`: architect answers that close a false STUCK/DOWN alert.
- Lane state already in `/api/status`.

Tolerate malformed lines: the file contains literal `\n` inside some lines and earlier shell-quoting damage (`BOARD-APPEND-REPAIR`). Skip a line you cannot parse; never throw.

## Output (additive fields in `/api/status`; the contract only grows)
- `quality.byProject[<project>]` with:
  - `firstTryGoRate` — the first verdict per READY SHA is GO / SCOPED GO / GO-SEC;
  - `returnsBeforeGo` — average count;
  - `medianReadyToGoMinutes`;
  - `liveWithin24h` — `{ go, live }` counts;
  - `falseAlarms7d`;
  - `testsLatest` — `{ passed, total }` parsed from the latest READY text.
  - Every field is `null` when there is no data. Include `window: "7d"` and `computedAt`.
- `pipeline.byProject[<project>][]` with one entry per active task: `{ task, stage: queued|claimed|ready|verdict-go|verdict-nogo|integrated|rollback, lane, reviewer, sha, files[], since, evidence, artifact }`. `artifact` is the thing handed over at that stage (spec path, READY SHA with tests, verdict id, integration manifest); the Galaxy uses it as the edge label.
- `events.byProject[<project>][]`: the last 20 parsed facts, `{ at, kind, lane, task, textRu }`. `textRu` is one plain Russian line without SHA or paths, for example «Ada сдала срез, тесты 40/40» or «Evi: NO-GO — выход за границы среза». Details stay in `evidence`.

## Slices
1. **TQ-1 pure module** `app/lib/team-quality.mjs` plus node:test.
   - Fixtures: real BOARD excerpts from 2026-11-03..05, plus synthetic edge cases (NO-GO then GO on a new SHA, SCOPED GO, malformed and `\n` lines, an ENGINE-INTEG ROLLBACK).
   - Expected numbers are hand-computed in the test.
   - No fs, injected clock.
2. **TQ-2 wiring** into `app/monitor.mjs`.
   - Compute on the existing status tick; cache by BOARD size and mtime, so the file is not re-parsed when unchanged.
   - Additive fields only.
   - Shared-file rules apply: claim on BOARD, re-read before write.
   - Takes effect only through the integration window (restart gate).

3. **TQ-3 (P2, after TQ-2) cost of an accepted change**: iterations and tokens spent per GO, per lane and per model. Use existing token data from the Tokens section (G07). This shows whether «the cheap model routes, the strong one works» holds on our own tasks. Report it as a measurement, never as a saving claim.

## Acceptance
- TQ-1: all fixture numbers match; a malformed line does not change the results; parsing 400 KB of BOARD takes under 200 ms on the owner's PC class (measure and record).
- TQ-2: `/api/status` gains `quality` and `pipeline`; existing fields are unchanged byte-for-byte on a fixture snapshot; no new writes to any file.

## Out of scope
UI, Galaxy and Pult rendering (separate slices); changing how lanes log; any provider call; restarts outside the gate.

## Stop conditions
Claim conflict on monitor.mjs → BOARD `BLOCKER TQ-2`, then the next slice. Two failed review rounds → ask the Vabes architect for a scope decision.

## Shared BOARD parser (2026-11-05)
Do not add a second BOARD parser. Build TQ-1 on the primitives of `app/lib/plan-evidence.mjs` (W143 PLAN-2: `normalizeTaskId`, `extractBoardTaskId`, `boardLineLevel`) once PLAN-INTEG lands. The VERDICT / ENGINE-INTEG / HOTFIX-INTEG / canary parsing is added once, in PLAN-2b, and reused here. Galaxy and the Project Plan page read the same facts; see the 2026-11-05 addendum in `plans/project-plan-page-for-cursor.en.md`.
