# OWNER-QUEUE-HYGIENE QH-5 review

- Checked: 2026-11-03 01:02:42 +07:00 (2026-11-02 18:02:42 UTC)
- Candidate: `cursor/OWNER-QUEUE-HYGIENE` HEAD `7b93a28594d259030e053008de19acb24c5cbdd3`
- Scope: QH-5 writer validation and compact/archive planner/tool only. Read-only source review; no tests rerun, no live status mutation, no runtime action.

## Verdict: NO-GO for `--apply`

`planStatusCompact()` puts only normalized records into `archive`, but removes every non-kept row from the compacted `decisions` array. Rows for which `normalizeDecision()` returns null are therefore silently dropped from both outputs. A malformed legacy row or one with a missing/invalid ID can disappear from `status.compact.json` without an archive entry. This violates the preservation requirement for a one-time archive/compaction operation.

The `--apply` path is also not repeat-safe: it always appends the same archive rows to `decision-log.jsonl` while leaving canonical `status.json` untouched. Running it twice duplicates every archived record. Since the command documents `--apply` but does not enforce one-time use or idempotency, this needs a deterministic duplicate guard or a clear one-shot completion marker before acceptance.

The source otherwise has useful bounded protections: it writes a separate compact file, caps fields, filters owner-only questions, and does not touch BOARD/OWNER-ANSWERS. Existing READY reports tests; not independently rerun. Runtime remains unverified.

## Next bounded task for K

Claim QH-5-FIX only: preserve unnormalizable rows in a reviewable quarantine/output and report their count (do not silently discard); make archive apply idempotent by stable entry identity or explicit completion guard; add fixtures for malformed row preservation and two consecutive apply attempts. Keep canonical `status.json`, BOARD, and OWNER-ANSWERS unchanged; no runtime/restart. Submit a newer READY SHA for review.