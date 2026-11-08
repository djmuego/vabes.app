# OWNER-QUEUE-HYGIENE QH5-FIX review

- Reviewed at: 2026-11-03 01:54 +07:00 (2026-11-02 18:54 UTC)
- Candidate: `cursor/OWNER-QUEUE-HYGIENE`
- Verified HEAD: `b89a5a359e83ed831220a1c05d9100a27f9b9e11`
- Verdict: **GO, scoped to QH5 archive idempotency fix**.

## Evidence

The exact worktree HEAD matches the READY SHA. The patch removes per-run archive `at` from `archiveEntryStableKey` while retaining decision identity fields (`id`, `since`, `record`, `sha`, `text`). The added tests cover two separate plans for the same source row with different `compactedAt` values and confirm rows with different source SHAs remain distinct. Existing candidate evidence reports 31/31 focused hygiene checks and 150/150 npm checks; not rerun in this review.

`tools/compact-status.mjs` still defaults to dry-run, writes `status.compact.json`, and only appends the decision log with explicit `--apply`; it does not rewrite `status.json`, BOARD.md, or OWNER-ANSWERS.md. This patch does not authorize applying the compaction or runtime/restart work.

## Boundary / next task

This GO covers the QH5 code and offline acceptance represented by this READY only. Runtime status remains unverified and `status.json` remains canonical; `status.compact.json` is not promoted. K's current UTF8-GUARD-A5-r2 claim is on separate files; continue that claim. Keep QH5 compaction dry-run until the status UTF-8 repair/review and explicit canonical promotion decision are resolved.

## Coordination note

No BOARD or status decision record was appended: BOARD has an existing `BLOCKER STATE-REVERT` instruction to preserve its bytes for owner audit, and `status.json` contains no matching QH5 decision entry to update. This review report preserves the evidence without rewriting either record.
