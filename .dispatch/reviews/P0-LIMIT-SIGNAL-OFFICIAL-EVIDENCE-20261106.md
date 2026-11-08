# P0-LIMIT-SIGNAL — official source evidence refresh

- Recorded: 2026-11-06T06:52:11+07:00 local / 2026-11-05T23:52:11Z
- Scope: read-only review of the official Codex `exec --json` event contract. No application edits, tests, provider calls, credentials, runtime actions, or restart.
- Existing decision: `BLOCKED-SIGNAL` in `D:\project\vabes.app\plans\p0-limit-signal-for-cursor.en.md`.

## Decision

Keep P0-LIMIT-SIGNAL blocked. The currently documented `codex exec --json` interface does not expose a typed provider quota refusal tied to the current turn. Continue treating quota status as unknown when that signal is absent; preserve the existing HOLD path. Do not infer quota from `error.message` or `turn.failed.error.message`.

## Evidence checked

The official upstream `ThreadEvent` enum lists the exec JSONL event variants, and `TurnFailedEvent.error` is a `ThreadErrorEvent`. `ThreadErrorEvent` has only a `message: String` field. The official JSONL event processor constructs top-level `error` and `turn.failed` entries from the error message/additional details; it does not serialize a typed error code, quota category, reset timestamp, or invocation provenance.

The upstream Rust protocol has internal typed usage-limit error details, but their existence does not make them part of the `exec --json` event contract. This conclusion is an inference from the public event type and the JSONL serialization path.

- [Codex exec event schema](https://github.com/openai/codex/blob/main/codex-rs/exec/src/exec_events.rs#L830-L974)
- [Codex exec JSONL error serialization](https://github.com/openai/codex/blob/main/codex-rs/exec/src/event_processor_with_jsonl_output.rs#L2284-L2302) and [turn.failed serialization](https://github.com/openai/codex/blob/main/codex-rs/exec/src/event_processor_with_jsonl_output.rs#L2460-L2495)
- [Internal typed quota error definitions](https://github.com/openai/codex/blob/main/codex-rs/protocol/src/error.rs)

## Resume condition

Reopen implementation scope only when the official `exec --json` contract exports a typed quota-refusal field/event bound to the current invocation, including any reset data the monitor intends to present. Keep the safe-negative P0-FALSE-LIMIT acceptance unchanged. No invented event names, string matching, or alternative credential path.

## Runtime and next task

Source/schema decision only; the running monitor was not inspected or changed. K should reconcile the two newer READY pointer/worktree mismatches recorded on BOARD before either enters review, then continue an independent task from the absolute manifest. P0-LIMIT-SIGNAL itself remains blocked pending the resume condition.