# BOARD-ARCHIVE-1-BA2 review

- Reviewed: 2026-11-10T14:41:35+07:00 (2026-11-10T07:41:35+00:00)
- Candidate: `cursor/BOARD-ARCHIVE-1` at `146dfadb36efa557cc46ceba59f15f18e61d722a`; exact branch HEAD matched the READY SHA and worktree was clean. Parent: `5b12e0e8d98d3370d28e324f1db4fab00d418df8`.
- Scope: BA-2 fixture-only apply transaction; candidate delta contains only `app/lib/board-archive-apply.mjs` and `app/lib/board-archive-apply.test.mjs`.
- Verdict: **NO-GO**. NO-GO at verified READY SHA 146dfadb36efa557cc46ceba59f15f18e61d722a: apply trusts caller-supplied lockHeld/iterationBusy booleans without acquiring an exclusive lock, checks the board digest only before staging writes (so a later append can be overwritten), and proceeds when the planner has an unresolved CLAIM in protectedRecords.

## Evidence

- `node --test app/lib/board-archive.test.mjs app/lib/board-archive-apply.test.mjs`: 16/16 passed.
- `git diff --check HEAD^ HEAD`: passed; candidate worktree clean at review.
- In `applyBoardArchivePlan`, `lockHeld` and `iterationBusy` are caller-provided flags, not an acquired lock. After its single `readFile(boardPath)` and digest comparison, the helper writes archive/backup/temp and renames without a second digest read. A board append after the first read can therefore be lost.
- The planner may return `eligible: true` while retaining an unresolved claim in `protectedRecords`. The apply helper does not inspect this state; the existing `apply writes ...` fixture includes an open claim and expects `applied: true`, contrary to BA-2's whole-board skip rule. Preserving that claim in the reduced active text does not make the apply safe.

## Bounded next task

K: after exact source-claim checks, revise BA-2 so it acquires and holds an exclusive per-board lock through replacement, refuses any unresolved CLAIM/active iteration/uncertain classification, and re-reads+compares the SHA-256 immediately before rename. Add fixture regressions for unresolved-claim refusal, lock contention/release, a concurrent append between first read and replacement, and archive/backup/rename failures. Submit a clean full-SHA READY. No live boards, apply CLI, runtime, restart, deploy or main.

## Runtime status

Branch source only. No registered-project BOARD.md was archived or rewritten, and no dry-run, production apply, schedule, runtime change, restart, provider call, deploy, or main change occurred. The root coordination BOARD.md received only append-only review records. The first live archive run remains owner-decided.
