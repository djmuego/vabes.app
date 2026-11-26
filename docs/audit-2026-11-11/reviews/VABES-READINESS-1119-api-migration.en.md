# VABES-READINESS-1119 API migration proof

Manual review/evidence completed, 2026-11-19. Claim released. Exact candidate `2644ccbf0030cd74f37ccc4c0f83231b028e8314` in `.worktrees/codex-readiness-1119` remained read-only. This follow-up owns this report and an ignored review-only proof at `.worktrees/codex-readiness-1119/.tmp/readiness-api-migration-review-1119/proof.test.mjs`.

## Outcome for Lane-C

**GO for review of the proposed migration contract. Production integration remains held.** The actual candidate API was invoked with injected in-memory files. A review-only adapter then appended a proposed `readinessV2` sibling to its final response. Removing that sibling reproduced the original response by deep equality in every fixture. The current API still ignores the proposed sidecars; no real migration or new route has been implemented.

**11/11 proof checks pass**, including stale scope/result evidence, acceptance followed by rejection, reversed input arrival order, duplicate accounting, conflicts, full-denominator group/project shares and empty scope. The [original calculation review](D:/project/vabes.app/docs/audit-2026-11-11/reviews/VABES-READINESS-1119-review-manual.en.md) and its scoped GO remain applicable.

Scheduled row N12 assigns the specification to Lane-C. Queue instructions at `docs/audit-2026-11-11/lanes/QUEUE.en.md:23` and `LANES-RUN.en.md:9–10` reserve product implementation/tests for Lane-K. This manual pass takes no scheduled implementation file or queue row. No active exact-file claim referencing the readiness implementation files was found during this audit. That observation is not a reservation for a future implementation.

## Smallest proposed data contract

Use two optional sidecars under the already registered project dispatch directory. Names and version are a proposal for N12 approval.

- `readiness-scope.v1.json` holds an explicitly agreed inventory. Preserve the existing `modules.json` and its legacy prefix strings. Require project key, opaque scope revision, unique module IDs, positive safe-integer module and slice weights, exact canonical slice IDs and the current result revision for every slice. A slice has one accounting owner; another module uses a dependency reference rather than duplicating its weight.
- `readiness-evidence.v1.json` holds trusted ordered receipts and owner decisions. Require a stable event ID and project-wide sequence, and bind every event to `(project, scopeRevision, sliceId, resultRevision)`. An exact replay is idempotent, including changed JSON key order. Conflicting payloads under one event ID or two events occupying one sequence invalidate the projection.

Small single-slice scope fixture

```json
{
  "schemaVersion": 1,
  "project": "demo",
  "scopeRevision": "scope-2",
  "modules": [{
    "id": "m1",
    "weight": 1,
    "slices": [{ "id": "FIX-1", "weight": 1, "resultRevision": "result-2" }]
  }]
}
```

Small acceptance/rejection fixture

```json
{
  "schemaVersion": 1,
  "project": "demo",
  "events": [
    {
      "id": "accepted", "sequence": 1, "kind": "receipt", "stage": "accepted",
      "project": "demo", "scopeRevision": "scope-2", "sliceId": "FIX-1",
      "resultRevision": "result-2", "authority": "owner"
    },
    {
      "id": "rejection", "sequence": 2, "kind": "acceptance-rejected",
      "project": "demo", "scopeRevision": "scope-2", "sliceId": "FIX-1",
      "resultRevision": "result-2", "authority": "owner"
    }
  ]
}
```

The `authority` labels above represent injected trusted fixture context. A production producer must derive authorization from the existing authenticated server-side owner/reviewer context. Reading a caller-supplied string from a sidecar cannot authenticate an owner or prove a result. That transport/producer is outside this proof.

## Resolution and denominator rules to approve

1. Sort by trusted sequence, deduplicate stable event IDs and resolve contradictions before calculating stage shares. File-array arrival order and timestamps cannot decide acceptance. A receipt for an old scope or result revision supplies no current credit. Unplanned retry/descendant IDs do not enlarge the agreed inventory.
2. An owner rejection removes earlier accepted receipts for that exact tuple. With no other valid receipt, the slice becomes unknown. If a separate current verified/released receipt remains, project its highest still-valid stage. This retains the helper's disjoint-stage semantics; it does not recover independent milestone coverage from a scalar.
3. An explicit receipt revocation must reference an earlier existing receipt in the same project/scope/slice/result tuple and must come from an authorized decision source. Missing, future or cross-tuple targets invalidate the reference projection. The minimal proof reserves revocation for owner decisions. Lane-C must ratify the permitted production roles before implementation.
4. Operational `blocked` is separate from receipt validity. It creates no progress and does not itself revoke historical evidence. Reopening a changed result must update the result revision or explicitly invalidate receipts. An arbitrary late block cannot erase a valid unchanged result by inference.
5. Keep missing evidence in each explicit module's full slice-weight denominator. Aggregate module shares using the explicitly agreed module weights at both group and project level. The proof's accepted module of weight 1 and unknown module of weight 3 yield accepted 25%, unknown 75%. Presentation hiding does not remove agreed scope weight. Changing actual scope requires a new scope revision.
6. Missing, incomplete or empty inventory supplies no project percentage. Reject duplicate module IDs, shared accounting slices and unsupported versions as a whole. Preserve unknown breakdown where the exact inventory exists. Standards, documents and estimates cannot fill audited evidence gaps.

These are proposed boundary semantics. Scope acceptance, weight ownership, revocation authority and stage-share labels require Lane-C's contract decision; the reference adapter is an executable review model.

## Actual API proof and observed results

The harness imports the candidate's real `handlePlanApiGet`, `planResponseForProjectWithEvidence`, and reviewed calculation helper. Project files are supplied through a `Map` implementing the existing `exists`, `readFile` and `stat` injection points. All paths refer to a virtual fixture project. No files are created at those paths and no HTTP server, endpoint, provider or real project is invoked.

| Minimal fixture | Observed reference projection or existing-route control |
| --- | --- |
| Add versioned sidecars to the injected file map | Real API response remains deeply identical; it currently does not load these files |
| No sidecar | Additive state unavailable, `scope-missing`; legacy fields preserved |
| Three equal slices, accepted/review/missing, without BOARD | Exact thirds; planned denominator 3; valid sidecar proof works independently of legacy BOARD |
| Old scope, old result revision, unplanned retry | Unknown 100%; another project's evidence is invalid |
| Acceptance then rejection | Legacy control still reports verified 100; proposed accepted 0, unknown 100 |
| Reversed event arrival order | Same result after trusted-sequence resolution |
| Independent verified receipt, accepted receipt, rejection | Proposed accepted 0, verified 100 |
| Operational block after accepted receipt | No new credit or implied revocation |
| Explicit revoke | Target must be earlier, same tuple and owner-authorized in fixture context |
| Duplicate event | One result; conflicting ID or sequence invalidates the projection |
| Duplicate module or accounting slice; invalid weight/version | Invalid scope; no inferred denominator |
| Accepted module weight 1, unknown module weight 3 | Project/group accepted 25, unknown 75, including a presentation-hidden row |
| Estimate/standards completeness 100 without receipts | Audited unknown 100; legacy response remains available unchanged |
| Empty plan or incomplete inventory | Unavailable project total |
| Unknown project request | The actual route retains its 404 denial |

An independent read/rerun of the initial ten checks identified unchecked revocation authority and a forward target. Both cases were tightened in the evidence-only reference and covered by the eleventh check. No product fix is claimed from that correction.

Rerun from `D:/project/vabes.app/.worktrees/codex-readiness-1119`

```powershell
node --test .tmp/readiness-api-migration-review-1119/proof.test.mjs
```

[Executable review proof](D:/project/vabes.app/.worktrees/codex-readiness-1119/.tmp/readiness-api-migration-review-1119/proof.test.mjs) SHA-256 `119d54fa6fa8bf52899810e7659a3f7b650bbce976c4f322a98b898463c2f05d`.

## Exact handoff and ownership map

The smallest integration seam is `planResponseForProjectWithEvidence` in `app/lib/monitor-plan-api.mjs`, after standards/graphs and project-priority enrichment, just before returning the final body (`151–177` in this candidate). Append one sibling projection there. Read optional sidecars independently of legacy BOARD/owner-log presence: placing the reader only inside `mergePlanEvidenceIntoResponse` fails its no-BOARD early-return path.

| Work | Proposed exact files | Owner / gate |
| --- | --- | --- |
| Approve schema, sequence, accounting and rejection policy | N12 contract/evidence document | Lane-C; this report is a review input |
| Implement validator, revision-aware resolver and denominator aggregation | New `app/lib/plan-readiness.mjs`, `app/lib/plan-readiness.test.mjs` | A separately queued and claimed Lane-K slice after N12 approval |
| Attach sibling through existing API and test unchanged legacy response | `app/lib/monitor-plan-api.mjs`, `app/lib/monitor-plan-api.test.mjs` | Lane-K in the same bounded slice after fresh claim check |
| Make reviewed primitive available on the integration base | Additive export/test hunks from `2644ccbf` in `app/lib/plan-evidence.mjs` and its test | Lane-C integrates the reviewed candidate; reconcile current parser work, no file replacement |
| Later display decision or audited consumer | Separately identified consumer files | Separate reviewed slice after API acceptance |
| Existing project map, historical owner answers, operational status and live configuration | No write path needed for this proof | Retained; approved opt-in sidecars are a later explicit data action |

No `plan-model.mjs` change is required if the new module reads the sidecars independently. No `plan-standards.mjs` change is required if the sibling is attached after its enrichment and legacy fields are retained. Those alternatives minimize shared-source ownership. A production writer, authenticated receipt source and consumer remain separate gates.

## Source integrity and remaining blocker

Candidate HEAD remains `2644ccbf0030cd74f37ccc4c0f83231b028e8314`. Its tracked/untracked status is clean; the proof is an ignored `.tmp` artifact. Candidate calculator SHA-256 remains `3255d748af842d56e4f392d4eb0d912c38843c5ee8f150e982dca35a5e6d2f37`; API SHA-256 is `bed472a7830d6b4d94a11a68613a172ad61fc577142659ec03bae1e6f7ab7f16`.

The contract can now be reviewed as N12. Production integration stays blocked on approval of those semantics and a separately assigned Lane-K implementation with independent review. This pass changed only review/evidence artifacts. It did not edit calculation/API/owner data, schedule work, call providers, change live configuration, or operate cycles/runtime.
