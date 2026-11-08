# QH-5-FIX review

- Reviewed at: 2026-11-02T18:45:35Z / 2026-11-03 01:45:35 +07:00
- Candidate: `cursor/OWNER-QUEUE-HYGIENE`
- Verified HEAD: `3246405e842df16a07dc734878291e5c30a8fb0c`
- Scope: QH-5 archive quarantine and repeat-apply idempotency; source review only. No tests, runtime actions, or status mutation.

## Verdict

NO-GO for QH-5-FIX acceptance: archive deduplication is not stable across ordinary apply runs.

`archiveEntryStableKey()` includes `entry.at`, and `archiveLogEntry()` sets that field from `compactedAt`. The CLI calls `planStatusCompact()` without a fixed `compactedAt`, so each ordinary invocation creates a different key for the same source decision. `existingArchiveKeys()` therefore does not recognize a row archived by a previous invocation; a second `--apply` appends a duplicate. The test only repeats the operation using one prebuilt row with a fixed `at`, so it does not cover the CLI/default timestamp path.

Evidence: `app/lib/status-compact.mjs` (`archiveLogEntry`, `archiveEntryStableKey`, `appendArchiveToLog`); `tools/compact-status.mjs` (default `planStatusCompact(status, answerLines)`); `app/lib/status-compact.test.mjs` (`appendArchiveToLog is idempotent for the same archive twice`).

## Bounded next task for K

Keep quarantine behavior. Define an idempotency key from stable source identity that excludes compaction time (for example ID + original timestamp/since + SHA, with an explicit collision policy). Add a test that plans the same unchanged source decision twice with different `compactedAt` values and proves the second append adds no row, while changed source revisions remain distinct. Verify apply remains dry-run by default and does not mutate `status.json`, BOARD, or OWNER-ANSWERS. Submit a newer READY SHA. No runtime/restart work.