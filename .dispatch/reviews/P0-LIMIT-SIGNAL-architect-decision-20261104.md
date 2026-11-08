# P0-LIMIT-SIGNAL architect decision

Clock: 2026-11-04 00:42:33 +07:00 (2026-11-03 17:42:33 UTC).

## Decision

Keep P0-LIMIT-SIGNAL blocked. Do not treat message text in official `error.message` or `turn.failed.error.message` event fields as authoritative provider-quota evidence by itself. The official event names establish that the CLI reported an error/failure, but the inspected ThreadEvent schema has no dedicated usage-limit refusal code or provenance field that distinguishes a provider refusal from a CLI, transport, or echoed-content error. Matching limit phrases in these generic fields would reintroduce an inference from prose and cannot meet the accepted current-invocation/provider-origin requirement.

## Evidence inspected

- `plans/p0-limit-signal-for-cursor.en.md`: explicitly asks C to decide whether message-text matching on `error` and `turn.failed` is authoritative before any build.
- `app/lib/provider-limit-codex-schema.mjs`: enumerates the official ThreadEvent types and records `provider-usage-limit-refusal-with-current-invocation-provenance` as missing; invented `rateLimitReached` and `rate_limits` are rejected.
- `app/lib/provider-limit-codex-json.mjs`: `limitEvidenceFromCodexJsonEvent` and `findAuthoritativeCodexLimitEvidence` return `null`.
- `app/lib/monitor-provider-limit.mjs`: consumes only structured current-invocation JSONL, rejecting unstructured log evidence.
- Current P0 candidate pointer remains `abc74fbde0f2f5bda73c58312566c33250467245`, state `reviewed-scoped-go`; this decision is a separate signal-contract question, not a new review of that candidate.

## Bounded next action

Keep `P0-LIMIT-SIGNAL` in `BLOCKED-SIGNAL`. K continues the active `RUNNER-DISTRIBUTION-A1-7-WIRE-FIX-r2` claim. Reopen this signal task only when a supported official CLI contract or captured offline fixture provides a dedicated refusal code tied to the current invocation; then scope parsing to that exact field and add positive/negative offline tests. No provider call, runtime change, retry behavior change, or STOP/HOLD change.
