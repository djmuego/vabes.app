# P0-LIMIT-SIGNAL — authoritative positive provider-limit detection for Codex exec --json (follow-up to P0-FALSE-LIMIT)

Parent status: architect GO (source-only, branch-only, runtime unverified) for cursor/P0-FALSE-LIMIT abc74fbde0f2f5bda73c58312566c33250467245. False positives are closed. Gap left on purpose: findAuthoritativeCodexLimitEvidence() in app/lib/provider-limit-codex-json.mjs always returns null, so a real Codex limit now ends in the existing hold('Launch or unstructured-result error') instead of a timed wait.

## Decision: BLOCKED-SIGNAL (2026-11-05 03:34 +07)
C decision, consistent with `.dispatch/OWNER-ANSWERS.md` decision P0-LIMIT-SIGNAL-20261101 and `.dispatch/status.compact.json`: generic message text in `error` or `turn.failed` is not authoritative quota evidence. The event schema does not guarantee that these strings originate from the provider or identify quota refusal. Do not build the positive path from these event messages. Keep `findAuthoritativeCodexLimitEvidence()` returning `null`; an unrecognized/ambiguous result remains on the existing HOLD path. This does not change the accepted safe-negative classification in P0-FALSE-LIMIT.

Resume condition: a documented, typed quota-refusal signal bound to the current invocation becomes available. At that point, revise the implementation scope below from that official contract before K claims work.

## Deferred proposal (inactive until the resume condition is met)
The following earlier proposal is retained as historical design context only. It is not approved for implementation under the current decision: generic text on these event types is insufficient evidence. Re-derive an implementation from the documented typed signal when the resume condition is met.
- Match the existing limit phrases from app/provider-limit.mjs against those two string fields only, anchored at the start of the message (optionally after "Error:").
- Extract the reset time with the existing parser; fall back to the existing 30-minute wait when none parses.
- Never inspect item.started, item.updated or item.completed (agent messages, command output, file diffs), stderr, non-JSON stdout, transcripts or board prose.
- Unknown event shapes stay unknown (null). Do not invent event names: rateLimitReached and rate_limits stay rejected.

## Offline fixtures
- Positives: an "error" event and a "turn.failed" event carrying a limit sentence (neutral test strings, no real account data).
- Negatives: the same sentence inside item.completed agent_message, inside command_execution output, inside the iteration-052724 fixture diff, in stderr, in plain stdout, and inside a longer message that merely quotes it.
- Managed-loop e2e: turn.failed with a limit sentence waits until the reset time; the fixture-diff iteration still yields a normal RESULT and no wait.
- Mutation checks: widening the whitelist to item.* or stderr must fail a test.

## Boundaries
No live provider call, no real account data, no runtime restart, no change to STOP/HOLD or permissions. Keep the documented schema-gap description in sync (it becomes "positive path supported for error and turn.failed only").
