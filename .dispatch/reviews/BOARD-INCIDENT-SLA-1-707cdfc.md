# BOARD-INCIDENT-SLA-1 review

- Reviewed at local: 2026-11-02T04:20:04+07:00; UTC: 2026-11-01T21:20:04Z
- Candidate: cursor/BOARD-INCIDENT-SLA-1 at $sha (verified with git cat-file -t and git show)
- Verdict: NO-GO for SLA-1 acceptance at this SHA. No source edits, tests, runtime actions, or wiring performed.

## Evidence

The candidate adds four pure modules and one test file. Scope matches SLA-1's pure-module boundary, but acceptance is incomplete:

1. classifyIncidentL0() returns 
one when the same lane/task has four different evidence keys because detectGuardRepeatBurst() first requires all keys to match. The K replay test asserts 
one, while the spec explicitly requires a guard false positive classification for distinct evidence.
2. extractResultEvidenceKey() returns an empty string when a RESULT has no parseable SHA. guardTailMatchesRepeatSame() accepts four empty keys as equal and can report a true loop without evidence identity.
3. createIncidentLedger.load() catches every read/JSON error, silently replaces records with an empty map, and a later upsert/save can overwrite the corrupt ledger. That violates restart-safe incident persistence; preserve/quarantine/report corrupt state rather than silently treating it as empty.
4. Existing tests cover one K replay and basic ladder/persistence cases, but omit the specified C replay, explicit false-positive result, no-evidence handling, architect-unavailable deputy behavior if claimed in SLA-1, and mutation coverage for these branches. Focused tests were not rerun.

## Bounded next task for K

Keep the same SLA-1 file boundary. Return a distinct guard-false-positive L0 result when type/item match but valid evidence identities differ; require nonempty valid evidence keys before declaring a loop; make malformed persisted ledger state fail closed without destructive overwrite. Add injected-clock replay tests for K/C, evidence-missing cases, corrupt-ledger handling, and focused mutation checks. Keep SLA-2/SLA-3 wiring and restart out of scope. Submit a newer READY SHA for one finite review.

## Status limits

This is source review only. Nothing is accepted as monitor wiring, runtime activation, lane restart, or production behavior. Existing STOP/HOLD remain authoritative.