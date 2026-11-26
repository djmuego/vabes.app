# VABES-READINESS-1119 independent review

Review completed, 2026-11-19. Claim released. This review owns only this new evidence file. Candidate and primary product sources, maps, owner records, queue, cycles and runtime were read-only throughout.

Candidate under review is `2644ccbf0030cd74f37ccc4c0f83231b028e8314`, in `D:/project/vabes.app/.worktrees/codex-readiness-1119`, based on `5f97c9c01271607285f67fd26a45d0251ef41116`.

## Verdict

**GO for the isolated explicit-scope calculation proposal at this exact commit. NO-GO for direct production readiness wiring.** No blocking defect was found in the new helper within its documented input contract. It is a weighted partition of current per-slice stages supplied by its caller. The candidate does not establish that the supplied evidence is current, approve a scope schema, migrate maps, or repair project aggregation. Its own comment states these limits at `app/lib/plan-evidence.mjs:187–200`.

The required three-slice case is correct. With equal weights and levels `FIX-1=100`, `FIX-2=25`, and no `FIX-3` evidence, the old helper returns `verified=100`, `written=50`. The new helper returns planned weight 3, accepted weight 1, under-review weight 1, and unknown weight 1. Each share is 33.33333333333333%. The missing evidence remains in the denominator.

## Exact candidate and validation

- HEAD was `2644ccbf0030cd74f37ccc4c0f83231b028e8314` before and after review. `git status --porcelain=v1 --untracked-files=all` was empty on both checks. Git inspection used `GIT_OPTIONAL_LOCKS=0` and disabled fsmonitor for the command.
- The commit changes exactly two files, adding 72 lines to `app/lib/plan-evidence.mjs` and 121 lines to its test. Existing functions are textually unchanged. A read-only comparison against the canonical primary files confirmed those same additive hunks after line-ending normalization; the author’s pre-existing primary parser work must be preserved during any later merge.
- Runtime was Node `v24.22.3`. Independently reran the author's exact command in the candidate checkout with **57 passed, 0 failed, 0 skipped**.

```powershell
node --test app/lib/plan-evidence.test.mjs app/lib/plan-model.test.mjs app/lib/plan-standards.test.mjs app/lib/monitor-plan-api.test.mjs
```

- `git diff --check` for the base-to-candidate diff passed.
- An additional inline, no-file probe ran 5,000 deterministic weighted fixtures. Seed `0x19babe`, xorshift32, 1–30 unique slices, positive integer weights up to 1,000,000, levels sampled from `[100,75,50,25,10,0,undefined,-1,'100',NaN]`. Every fixture preserved the integer planned-weight sum, finite stage shares totaling 100 within `1e-10`, invariance under reversing the inventory, and invariance under unrelated or descendant evidence.
- Independently checked normalized duplicate IDs, maximum safe integer weight, overflow, empty and legacy inventory, missing/invalid evidence, and accepted versus verified/released semantics. No candidate files were created or modified by these probes.

Candidate file SHA-256 values after validation

```text
app/lib/plan-evidence.mjs
3255d748af842d56e4f392d4eb0d912c38843c5ee8f150e982dca35a5e6d2f37
app/lib/plan-evidence.test.mjs
e6c588fa4cca6004d49e339e48b44ab4aac0fc60e68858b415f961ff3bc2d7a6
```

## Challenged boundaries

| Input or condition | Observed result | Review assessment |
| --- | --- | --- |
| Missing scope, `null`, or `[]` | Unknown scope, null denominator and percentages | Conservative; empty scope is not a completed plan |
| `['W91']` or `['W91-']` with accepted matching history | Unknown legacy scope | An apparent exact match does not convert a prefix into agreed scope |
| Explicit A weight 1, B weight 3; only A accepted | Accepted 25%, unknown 75% | Unknown planned weight is retained |
| A plus normalized alias `codex/a` | Whole projection invalid with duplicate reason | Denominator never silently shrinks |
| Unsupported level, including `-1` or string `'100'` | Unknown stage within the denominator | Invalid or blocked-like scalar cannot manufacture acceptance |
| Retried/unplanned descendant IDs in the evidence map | No added scope or automatic credit | Retries require upstream canonical identity |
| Accepted slice alone | Accepted 100%, verified 0%, released 0% | Disjoint highest-stage shares; these are not cumulative receipt coverage |
| Sum of weights above `Number.MAX_SAFE_INTEGER` | Whole projection invalid | Arithmetic overflow is rejected |

The helper expects a real map of canonical IDs to valid current scalar levels. Revision, revocation and operating status are not fields of that input. A block may describe current execution while an older receipt remains historically valid. A production resolver must decide current validity against the relevant result/scope revision rather than treating either every old receipt or every later block as decisive.

## Concrete production integration blockers

1. **The existing evidence index cannot supply the new helper's current-evidence contract.** The max-only BOARD reducer at `plan-evidence.mjs:98–113` and acceptance reducer at `137–145` retain earlier levels. Inline probes reproduced release 100% after `DONE RELEASE FIX-1` followed by `BLOCKED FIX-1`, under-review 100% after READY followed by NO-GO, and accepted 100% after owner acceptance followed by rejection. These are pre-existing index limitations, explicitly excluded by the candidate comment, rather than new arithmetic failures. Directly feeding `buildSliceLevelIndex` into the helper would nevertheless produce misleading current readiness.
2. **The legacy map is not an exact-scope schema.** `validateModulesDocument` at `plan-model.mjs:151–174` accepts duplicate module IDs and object slice entries. `moduleRowFromEstimate:207` serializes object slices to `[object Object]`. Two independent helper calls can credit the same exact slice in two modules. A project-level validator must establish unique module IDs and one primary accounting owner for each slice, with other appearances expressed as dependency references. The current real map had no duplicate module IDs or shared identical prefixes; this is a synthetic integration gap, not an observed owner-data defect.
3. **The existing aggregate and presentation path still drops unknowns.** `plan-evidence.mjs:401–411` and `plan-model.mjs:249–260` omit null rows from their denominator. `applyEvidenceToPlanView:361–392` retains the old max-stage behavior, and estimate-derived groups are passed through by `monitor-plan-api.mjs:107–113`. Standards fallback at `plan-standards.mjs:266–269` can still produce a verified-looking value when evidence is absent. None of those fields can silently become the audited projection.
4. **Stage semantics need one explicit product decision.** Accepted, verified and released are disjoint buckets here. Zero released share does not establish that no accepted work was released. If the product needs independent milestone coverage, it requires separate receipts and an additional representation; a scalar highest level cannot recover it.

Minimal reproducible negative integration probes, using the candidate exports

```js
const scope = [{ id: 'FIX-1', weight: 1 }];
moduleReadinessFromPlannedSlices(scope,
  sliceLevelsFromBoard('DONE RELEASE FIX-1\nBLOCKED FIX-1'));
// percentages.released === 100

moduleReadinessFromPlannedSlices(scope,
  sliceLevelsFromBoard('READY FOR REVIEW codex/FIX-1 abc\nVERDICT: NO-GO codex/FIX-1 FIX-1'));
// percentages.underReview === 100

moduleReadinessFromPlannedSlices(scope,
  sliceLevelsFromOwnerAnswers(
    '- 2026-11-18 01:00 · OWNER ANSWER · FIX-1 · accepted\n' +
    '- 2026-11-19 01:00 · OWNER ANSWER · FIX-1 · rejected'));
// percentages.accepted === 100
```

## Read-only Vabes comparison

Recomputed the named-project comparison inline instead of running the author's `compare.mjs`, which writes into the candidate checkout. Current primary data has 20 modules, 19 visible, 127 legacy string entries, and zero explicit-scope modules. Legacy replay remains `verified=25.5`, `written=6.3`. Canonical readiness is unavailable because the exact agreed denominator is absent. These legacy outputs are not endorsed as current project readiness.

Input SHA-256 values at review capture

```text
.dispatch/modules.json
1c906916bb1e19ef6f06a62eb9debc557456fd934e1ab7d91d05897966a9490b
BOARD.md
6ae04336bb234c212d7efea6f7154f8864639caea65b666c124fe2d536b2c208
.dispatch/OWNER-ANSWERS.md
86602dfce7184e6257f4ddc13811889155ab67f9558eaebfc070ea7bde251e63
```

BOARD is concurrently append-only. Its hash identifies the captured read, rather than a frozen expectation for other sessions. The map and owner-answer hashes were rechecked unchanged after the probes.

## Smallest integration handoff

1. Retain this helper as an additive reviewed primitive. Reconcile just its new export and tests against fresh primary sources. Accepting that source addition alone leaves the live readiness path unchanged.
2. Introduce an opt-in versioned exact-scope field or sidecar through the existing project-plan loader. Preserve the existing `modules[].slices` prefix map and owner documents. Require an agreed scope revision, canonical IDs, positive integer weights, unique module IDs and one accounting owner per slice. Unknown legacy scope stays explicitly unavailable until approved mapping exists.
3. Resolve per-slice evidence against current result and scope revisions, including reopened/rejected/revoked outcomes and retry aliases. Keep historical receipts inspectable. This resolver must precede calling the helper.
4. Add an explicitly versioned sibling projection to the existing `/api/plan` response through `mergePlanEvidenceIntoResponse`; preserve legacy response fields. Carry known stage weights and unknown scope through module, group and project totals. Exclude standards/estimate fallback from this projection. No replacement endpoint or guessed owner-data migration is needed.
5. Before a consumer is enabled, add injected-IO route checks for unchanged legacy responses, partial/empty inventory, duplicate accounting across modules, stale/revoked acceptance, all-unknown groups, denominator preservation and standards separation. Choose the stage-share versus independent-receipt presentation before assigning user-facing labels.

Integration is blocked on those scope/evidence contracts, not on a requested change to the reviewed helper. This report authorizes no migration, automatic job or live release. No application endpoint, model/provider, cycle or runtime action was invoked during the review.
