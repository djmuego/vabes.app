# ARCH-HANDOFF-1 — targeted manual review

Reviewed `d6a98737154f4a335cc441df2d9d1301f872fd01`. Independently ran the assignment and eligibility suites: 24/24 pass. The new short-lived global claim covers the ordinary overlap that the previous candidate missed. One blocked case remains before integration.

## Blocker — a slow former claim holder can still publish

The reclaim path treats age as proof that a claim holder cannot publish again. In `storeOnce`, the writer checks other projects once under the claim, then `publishOnce` writes and links the file within its own project. Publication is independent of the shared claim. An older request can proceed after losing its claim, while the new holder succeeds in another project.

Deterministic local reproduction in two temporary projects: intercept A's final `linkSync` to its proposal filename, age A's claim by 65 seconds, invoke B with the same request ID and a different allowed project, resume A's `linkSync`, and assert both proposal files exist. Both calls returned success at this head. This fixture models delay or suspension, not a terminated process. No live project data changed.

Required: enforce uniqueness at a single durable publication boundary. A time-limited claim can reduce contention but must not be the integrity guarantee. Test slow former writers, identical retries, changed payload and target conflicts, and recovery after a failed write. The candidate should stay isolated from the live chat and MCP mutation path until this passes review.

## Follow-up on `0e47237`

The new candidate uses one create-once ledger entry per request ID. Independent assignment-proposal rerun passed 21/21, including a writer delayed before publication, a writer delayed after publication, and recovery following a failed write on either side of publication. This verifies the reported duplicate-publication fix in isolation. There was no chat or live MCP write-path verification in this run.
