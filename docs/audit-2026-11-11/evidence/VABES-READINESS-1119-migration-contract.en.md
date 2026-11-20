# N12 — versioned scope and current readiness evidence

Proposal for review. The isolated calculation at `2644ccbf0030cd74f37ccc4c0f83231b028e8314` can consume the projection below. The current `/api/plan` and its estimate, standards and historical BOARD fields retain their existing contract.

## One opt-in snapshot per project

Use `.dispatch/readiness.v1.json` alongside `.dispatch/modules.json`. A missing sidecar is normal for a legacy project. Read it once per response through the existing injected IO; a future writer must atomically publish each complete snapshot. The project record determines the path. Require version `1`, the exact registered project key, an opaque approved `scopeRevision`, and `modules` and `events` arrays. Publish the first snapshot only after the owner has approved its exact inventory. Treat previous snapshots and original evidence sources as history.

- A module entry is keyed by its existing module ID. Only modules included in the existing plan total are eligible for the project projection. A missing or empty inventory gives that module unknown scope. Use the current plan mapping for module-to-group membership. Duplicate or unknown module IDs make the snapshot invalid.
- A slice has a canonical `id`, a positive safe-integer `weight` and `resultRevision` (the selected immutable artifact ID, or `null` before a result). Use the helper's task-ID grammar and require already-canonical spelling. Each canonical slice has one accounting owner across the project. Dependencies may refer to a slice without contributing weight. Reject duplicate slice IDs and project weight overflow. Do not convert legacy prefixes into exact IDs.
- Change `scopeRevision` when the approved inventory or its weights change. Change a slice's `resultRevision` when selecting another result. A retry keeps the same slice ID and weight. Carry old evidence forward only by an explicit, traceable confirmation for the new scope or result.
- An event has `seq`, `scopeRevision`, `sliceId`, `resultRevision`, `kind`, and `ref` to its source record. `seq` is positive, unique and assigned by the writer within the snapshot history. The file/array order and wall-clock timestamps have no precedence. Duplicate sequences or malformed events invalidate the projection. Record acceptance and rejection from the authorized owner channel, reviews from the review channel, and release/verification from their actual receipts. Free-form BOARD text remains historical input until those references are resolved. Unknown IDs under the current scope are invalid; older scope IDs may refer to retired slices.

## Resolve evidence before calculation

Use events with matching project (via the snapshot), scope, exact slice ID and selected result revision. For a null result, only `planned` and `claimed` are applicable. Within the matched set, take the newest sequence for each of these decision pairs: `accepted` / `rejected`, `verified` / `verification-revoked`, `released` / `release-revoked`, and `ready` / `review-no-go`. `planned` and `claimed` are explicit events and do not imply a result. A claim seen in readiness is evidence of an assignment, not the live cycle state.

- A rejection supersedes the current acceptance. Keep independently valid review, verification and release receipts, expose `ownerDecision: rejected` separately, and ensure the module never appears accepted on the strength of the rejected slice. A later explicit acceptance for the same result can supersede the rejection.
- A current `review-no-go` caps the displayed stage at `claimed` or `planned` (or unknown if neither is present). A later `ready` opens a new review round. Count its higher-stage receipts only when they postdate that no-go. A later no-go never erases the historical records.
- Otherwise select the highest remaining valid stage using `SLICE_LEVEL`, or leave that slice out of the level map for `unknown`. An ordinary cycle failure, pause or `BLOCKED` line never revokes a receipt. The stage counts are disjoint and do not infer deployment from acceptance.

## API and rollout

Add `readinessV1` as a sibling projection under `/api/plan` through `mergePlanEvidenceIntoResponse`, with `scopeRevision`, module/group/project rows and explicit reason codes. Keep legacy response fields, ordering and fallback behavior intact. With a missing or rejected sidecar the sibling reports unavailable and the legacy output is still returned. A valid sidecar must work even when the legacy BOARD and owner-answer files are absent.

Sum integer `plannedWeight` and each stage's weight before calculating group or project shares. Unknown evidence contributes its known slice weight to `unknown`. If any included module has unknown scope, report the aggregate as `partial` with `knownPlannedWeight`, `unknownScopeModuleIds` and null overall percentages. Empty totals stay unavailable. Validate slices globally before aggregating. Keep the UI off this field until the injected-IO route tests pass and the owner approves the first scope snapshot; show stage distribution and rejected decisions when enabled. Do not populate gaps from estimates, legacy prefix hits or standards.

## Acceptance fixture

Greenfield project `fixture`, current scope `s1`, three equally weighted slices. A previous scope intended for the same artifact and a different artifact under the current scope both carry historical approvals.

```json
{
  "version": 1,
  "project": "fixture",
  "scopeRevision": "s1",
  "modules": [{"id": "core", "slices": [
    {"id": "FIX-1", "weight": 1, "resultRevision": "a2"},
    {"id": "FIX-2", "weight": 1, "resultRevision": "b1"},
    {"id": "FIX-3", "weight": 1, "resultRevision": null}
  ]}],
  "events": [
    {"seq": 4, "scopeRevision": "s1", "sliceId": "FIX-1", "resultRevision": "a2", "kind": "rejected", "ref": "owner/4"},
    {"seq": 2, "scopeRevision": "s1", "sliceId": "FIX-1", "resultRevision": "a2", "kind": "verified", "ref": "checks/2"},
    {"seq": 3, "scopeRevision": "s1", "sliceId": "FIX-1", "resultRevision": "a2", "kind": "accepted", "ref": "owner/3"},
    {"seq": 6, "scopeRevision": "s1", "sliceId": "FIX-1", "resultRevision": "a1", "kind": "accepted", "ref": "owner/6"},
    {"seq": 7, "scopeRevision": "s0", "sliceId": "FIX-1", "resultRevision": "a2", "kind": "accepted", "ref": "owner/7"},
    {"seq": 5, "scopeRevision": "s1", "sliceId": "FIX-2", "resultRevision": "b1", "kind": "ready", "ref": "board/5"}
  ]
}
```

Expected denominator 3: verified 1, under review 1, unknown 1, accepted 0, and `FIX-1.ownerDecision: rejected`. Append sequence 8, an explicit acceptance for `s1/FIX-1/a2`, and only that slice moves to accepted. Select `a3` without receipts and both old decisions disappear from the current projection; the denominator stays 3. For `FIX-2`, add a no-go and verify that the old READY and any older verification disappear from the current stage; a newer READY reopens review and only post-no-go receipts apply. Shuffle event order and the output is unchanged. Add a second visible legacy module and the project becomes partial with `knownPlannedWeight: 3` and null overall percentages. Add duplicate scope ownership and the projection becomes invalid while the legacy payload remains available.

Implementation owner handoff: exact-scope validator and current-event resolver first, sibling API next, consumer only after both pass a separate review. Candidate `app/lib/plan-evidence.mjs`, plan loader/model, shared UI, and owner records were read only during N12. No live migration or write API is part of this contract.

## N12 verification

The isolated readiness helper passed 29 of 29 tests in its existing evidence suite. An in-memory probe parsed the example and checked selected-result and scope filtering, sequence-based rejection, weighted shares, re-acceptance, a new result, duplicate scope, and legacy scope. The proposed resolver and API remain implementation acceptance criteria.
