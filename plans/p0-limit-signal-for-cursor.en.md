# P0-LIMIT-SIGNAL — authoritative positive provider-limit detection for Codex exec --json (follow-up to P0-FALSE-LIMIT)

Parent status: architect GO (source-only, branch-only, runtime unverified) for cursor/P0-FALSE-LIMIT abc74fbde0f2f5bda73c58312566c33250467245. False positives are closed. Gap left on purpose: findAuthoritativeCodexLimitEvidence() in app/lib/provider-limit-codex-json.mjs always returns null, so a real Codex limit now ends in the existing hold('Launch or unstructured-result error') instead of a timed wait.

## Gate before any build (C decides once)
The documented schema has no structured quota code, so C first rules whether message-text matching on these two event types counts as an authoritative signal. If C rules no, this task stays BLOCKED-SIGNAL and nothing is built. If C rules yes, K implements the scope below. Either way a real limit keeps ending in the existing hold, which is the accepted interim state.

## Scope (priority 2; never blocks other work; one review per SHA)
Restore positive detection using ONLY the two error-carrying event types of the official codex-rs/exec exec_events.rs ThreadEvent schema: type "error" (field message) and type "turn.failed" (field error.message).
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
