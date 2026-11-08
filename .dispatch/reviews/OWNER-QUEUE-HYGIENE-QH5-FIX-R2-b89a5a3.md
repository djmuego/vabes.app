# QH-5-FIX-r2 review

- Reviewed at: 2026-11-02T18:52:54Z / 2026-11-03 01:52:54 +07:00
- Candidate: `cursor/OWNER-QUEUE-HYGIENE`
- Verified HEAD: `b89a5a359e83ed831220a1c05d9100a27f9b9e11`
- Scope: QH-5 archive idempotency key. Read-only source review; no tests, runtime actions, or status mutation.

## Verdict

NO-GO for complete archive revision preservation at this SHA.

`archiveEntryStableKey()` now excludes compaction time and includes the decision text and SHA, so the reported duplicate caused by different `compactedAt` values is addressed. However, archived rows also retain `evidence`, while the key omits it. For source rows without a SHA, two revisions with the same `id`, original `since`/`at`, record flag, and decision text but different evidence produce the same key. `appendArchiveToLog()` then silently suppresses the newer evidence. This violates distinct source-revision preservation for legacy rows that lack `sha`.

Evidence: `app/lib/status-compact.mjs` (`archiveLogEntry`, `archiveEntryStableKey`, `appendArchiveToLog`); `app/lib/status-compact.test.mjs` (SHA-change test does not cover evidence-only change with absent SHA).

## Bounded next task for K

Keep the different-`compactedAt` idempotency fix. Extend the stable key with a stable representation of archived evidence (or an equivalent content identity), and add a test with identical ID/time/decision and absent SHA but changed evidence; both source revisions must remain in JSONL. Retain the existing different-compaction-time dedupe and changed-SHA tests. Submit a newer READY SHA. No runtime/restart work.