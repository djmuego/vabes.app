# Review: BULK-GO-WIRE-1

- Reviewed: 2026-11-06 05:27:39 Asia/Bangkok / 2026-11-05 22:27:39 UTC
- Verdict: **NO-GO**, source-only, at verified READY SHA 9ecb3d615ac5b6ab5b6efcef7cbc9a07510c2a77.
- Candidate: cursor/OWNER-QUEUE-HYGIENE-LOOPS-MAIN, worktree D:\project\vabes.app\.worktrees\cursor-OWNER-QUEUE-HYGIENE-LOOPS-MAIN.
- Evidence: exact READY SHA matches clean worktree HEAD; git diff --check HEAD^ HEAD is clean; focused existing suites (monitor-bulk-go-action, bulk-resolve, decision-model) pass 20/20. No runtime, server, restart, or provider activity.

## Findings

1. **Untrusted request data can create an architect answer.** app/monitor.mjs:660-662 accepts body.resolutions and passes it to planBulkGoForAll; app/lib/monitor-bulk-go-action.mjs:18-24 marks any non-hard-exception item with confident: true as resolved. Independent repro with open DATA-OPEN, no answer lines, and resolutions containing an unverified client answer returned resolvedCount=1 and formatted an ????? ??????????? line. No server-side resolver, matching precedent check, or source attestation is performed. This can silently close DATA/ACCESS questions using caller-controlled text.

2. **Confirmation is not bound to the displayed IDs.** app/monitor.mjs:659-660 returns IDs for preview, then accepts any confirm=true and recomputes the current pending set without comparing a submitted confirmation snapshot. A question added or changed after preview can therefore be processed without having appeared in the confirmed list; there is no API-level regression for this boundary.

3. **Parked retries duplicate persistent rows.** Parked rows are appended at app/monitor.mjs:670-672, but bulkGoForAll never reads the parked log or suppresses an already parked (id, since) item. The item remains owner-pending, so confirming again appends another row instead of maintaining one persistent item.

The candidate is an intermediate source slice; UI/digest visibility and runtime behavior remain unverified and are not claimed here.

## Next bounded task for K

After an exact file-claim check, revise the existing bulk-go action in this worktree and submit a newer READY:

- bind preview and confirmation to a digest of the exact pending IDs and their kind/since; on mismatch, write nothing and return a fresh preview;
- do not treat client-supplied resolutions or confident=true as architect authority; until a trusted resolver exists, park unresolved items with an explicit resolver-unavailable reason;
- make parked persistence idempotent by (id, since) and add boundary tests for caller-spoofed DATA/ACCESS answers, stale confirmation, and repeated parked submissions;
- preserve the MONEY/PROD hard park, architect authorship, append-only records, and no-runtime/no-restart boundary.
