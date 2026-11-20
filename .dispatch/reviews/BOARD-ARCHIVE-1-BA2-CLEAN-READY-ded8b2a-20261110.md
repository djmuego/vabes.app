# BOARD-ARCHIVE-1 BA-2 clean READY review

- Reviewed: 2026-11-10T15:42:25+07:00 (Asia/Bangkok); 2026-11-10T08:42:25Z
- Candidate: `cursor/BOARD-ARCHIVE-1`
- Verified full HEAD: `ded8b2a6f87c64cfb50b8f44fde6bd1c1a47596f`
- READY: `BOARD.md` line 4288; exact SHA matches the clean branch HEAD.
- Verdict: **NO-GO**, source-only.

## Evidence

- `git status --short`: clean.
- `git diff --check`: passed.
- Independently ran `node --test app/lib/board-archive.test.mjs app/lib/board-archive-apply.test.mjs app/lib/board-archive-clean-ready.test.mjs`: **26/26 passed**.
- Reviewed the complete branch diff against `loops-main` (six new files), planner, apply helper, CLI, and focused fixtures.
- No project BOARD was read by the archive CLI or touched by the apply path. The root coordination `BOARD.md` was read for context and received only the required append-only review records; no archive/compaction or replacement was run against it. No other project BOARD was read or changed. No provider, runtime, restart, deploy, main, or merge action.

## Blocking findings

1. **Claims are not matched by lane and task together.** In `app/lib/board-archive.mjs:146-165`, `openClaims` is keyed only by `stableTaskId`; any `DONE` for that ID deletes it. `claimDone` is updated but never used. Example: two unresolved CLAIM records for the same task ID in different lanes become unprotected after only one lane's DONE, so the other lane's claim can be archived. The spec requires a matching lane and stable task ID.
2. **READY protection accepts short and cross-task matches.** `readySha`/`reviewSha` accept 7-40 hex characters (`:77-86`), and `buildProtectionState` clears a pending READY on either-direction prefix overlap (`:182-188`) without matching task ID. A short REVIEW SHA or another task's review can therefore make an unreviewed full-SHA READY archivable. The spec requires the same task and exact full 40-character SHA.
3. **Apply fails open when no authoritative iteration-idle signal is supplied.** `app/lib/board-archive-apply.mjs:39-45` treats the optional `isIterationBusy` callback as clear when absent and performs that check before acquiring the archive lock. A caller with an archive lock provider can apply without proving every lane is idle; a lane can also start between the check and lock acquisition. This violates the BA-2 fixture-only/live-write gate.
4. **The dry-run CLI does not enforce the registered-root path boundary.** `tools/board-archive.mjs` joins `project.folder` with `BOARD.md` and reads it directly. It does not reject a reparse point/symlink or verify the resolved BOARD path remains inside the registered project folder, despite the spec's explicit stop conditions.

## Required next bounded task for K

After the current W89 claim is released and exact file claims are checked, fix BA-2 planner/apply safety in the isolated worktree: key open claims by lane plus stable task ID and preserve multiple open claims; require exact full SHA plus task ID for READY/REVIEW resolution; fail closed unless an authoritative all-lanes-idle signal is present and coordinated with the archive lock; validate registered folder and BOARD path against reparse/symlink and escape cases. Add focused fixture regressions for each failure, rerun the existing focused bundle, and submit a clean READY with the full verified SHA. Keep all registered-board apply disabled; no runtime, restart, deploy, or main changes.

## Status

BA-1/BA-2 source remains unintegrated and source-only. Focused checks pass but do not cover the blockers above. The root coordination `BOARD.md` received only append-only review records; no BOARD was archived, compacted, or replaced. Runtime and schedule remain unchanged.
