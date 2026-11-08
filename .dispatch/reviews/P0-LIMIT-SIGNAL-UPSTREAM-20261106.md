# P0-LIMIT-SIGNAL: current upstream contract check

Checked: 2026-11-06 02:12:21 Asia/Bangkok (2026-11-05 19:12:21 UTC)

## Decision

Keep `P0-LIMIT-SIGNAL` at `BLOCKED-SIGNAL`. The condition to implement a positive quota classifier is still unmet: the current public `codex exec --json` ThreadEvent contract does not expose a typed provider quota refusal bound to the invocation.

The accepted `P0-FALSE-LIMIT` candidate remains unchanged and is not being re-reviewed here.

## Evidence

- Upstream `exec_events.rs` defines the top-level JSONL `ThreadEvent` variants as `thread.started`, `turn.started`, `turn.completed`, `turn.failed`, `item.started`, `item.updated`, `item.completed`, and `error`. `ThreadErrorEvent` contains only a `message` string.
- Upstream `event_processor_with_jsonl_output.rs` converts server error notifications and failed turns to `ThreadErrorEvent { message }`; its serializer contains no `rate_limits` or `codex.rate_limits` path. Thus generic error text cannot be upgraded to a typed quota signal.
- Upstream Codex does parse `codex.rate_limits` into usage snapshots on the WebSocket/API side, but this is not a quota-refusal event in the `codex exec --json` serializer and is not evidence that the current invocation was refused.
- The local `app/lib/provider-limit-codex-json.mjs` deliberately returns `null` for both event and stream classification, matching this contract gap.

Primary sources (the `main` branch is moving; inspected at the timestamp above):

- https://github.com/openai/codex/blob/main/codex-rs/exec/src/exec_events.rs
- https://github.com/openai/codex/blob/main/codex-rs/exec/src/event_processor_with_jsonl_output.rs
- https://github.com/openai/codex/blob/main/codex-rs/codex-api/src/rate_limits.rs
- https://github.com/openai/codex/blob/main/codex-rs/codex-api/src/endpoint/responses_websocket.rs

## Routing

Keep unsupported or ambiguous results unknown/null and preserve the existing HOLD/STOP behavior. Do not implement a positive classifier from message text, a usage snapshot, CLI exit status, or speculative event names. K continues the already-routed independent `LOOP-STRONG-A1-2` CLI fix after the exact file-claim check; no runner launch or restart.

No source, runner, provider, process, or guard changes were made.

## Routing update (2026-11-06T02:22:55+07:00 / 2026-11-05T19:22:55Z)

K submitted A1-2 r3 READY at 02:10:30+07 before the earlier note was written; this review records the current branch result at ff6d4a5cf9c934a4770f03613c136c7ad3f10d5b. The previous next-task sentence is superseded by the bounded fix in D:\project\vabes.app\.dispatch\reviews\LOOP-STRONG-A1-2-FIX-r3-ff6d4a5-20261106.md. The P0-LIMIT-SIGNAL decision above is unchanged.
