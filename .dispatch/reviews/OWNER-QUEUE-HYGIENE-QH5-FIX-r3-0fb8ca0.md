# OWNER-QUEUE-HYGIENE QH-5-FIX-r3 review

- Reviewed at: 2026-11-03 03:02 Asia/Bangkok (2026-11-02 20:02 UTC; clock tool)
- Candidate: `cursor/OWNER-QUEUE-HYGIENE` at `0fb8ca03cf0469a42f013f710b5e5b4072378fdd`
- Scope: QH-5 archive stable identity only; read-only source review.

## Verdict

SCOPED GO for QH-5 archive identity at this SHA. The stable key now includes the already-masked `evidence` field, so legacy rows with no source SHA but different evidence paths remain separate. The new regression fixture holds id/decision/time/SHA constant while changing evidence and asserts two archive records. Existing `compactedAt` exclusion remains unchanged, preserving replan deduplication across compaction runs.

## Evidence and limits

- Diff from prior reviewed r2 `b89a5a359e83ed831220a1c05d9100a27f9b9e11`: one key component (`evidence`) and one focused regression test.
- `archiveLogEntry` masks evidence before it reaches the log and stable key, so this change does not add unmasked evidence to archive output.
- READY reports 20/20 focused hygiene checks and 151/151 npm checks; not rerun during this read-only review.
- No `--apply`, status mutation, runtime, restart, or deployment was performed. Runtime remains unverified.

## Next bounded task

K: after this claim is already released, continue the next unclaimed task in the current manifest/claim order. QH-5 runtime activation remains gated; do not run `--apply` or restart as part of this source review.
