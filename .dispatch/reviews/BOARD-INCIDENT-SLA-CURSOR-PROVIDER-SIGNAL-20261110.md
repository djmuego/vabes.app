# Architecture decision: Cursor provider-limit signal

- Recorded: 2026-11-10 19:36:17 +07:00 / 2026-11-10 12:36:17 UTC.
- Scope: resolve whether the current Cursor Agent CLI failure surface can positively classify a provider quota stop. This is not a review of a READY candidate.
- Source boundary: `app/lib/monitor-provider-limit.mjs` receives provider, attempt/success times, and iteration-log lines plus file mtime. It accepts only schema-recognized Codex exec JSONL and otherwise returns `null`; there is no typed Cursor refusal input.

## Evidence

- The official [Cursor CLI output-format documentation](https://cursor.com/docs/cli/reference/output-format), checked 2026-11-10, says JSON output is emitted for successful runs only. On failure, the process exits non-zero and writes an error message to stderr; no well-formed JSON object is emitted.
- The same documentation says `stream-json` failures may end before a terminal `result` event and write an error message to stderr. Its documented event types include system initialization, user, assistant, tool-call, and successful terminal-result events; it documents no typed provider quota-refusal event.
- The Vabes monitor source currently has no Cursor error-code or invocation-bound refusal field to consume.

## Decision

Do not classify Cursor quota stops from a non-zero exit code, absent terminal result, stderr text, assistant text, or iteration-log text. Those signals do not distinguish quota refusal from other failures. Keep Cursor provider-limit state unknown (`null`) and preserve the existing STOP/HOLD behavior.

Reopen positive Cursor classification only if an official provider contract exposes a typed quota-refusal code bound to the current invocation. The producer must provide the provider identity, invocation/session identity, typed refusal code, event time, and reset time or an explicit unknown reset value. Reject stale or mismatched invocation evidence and any message-text-only match. Then define fresh, stale-invocation, text-echo, ordinary-error, and reset-unknown regression cases before wiring.

No source changes, provider calls, runtime actions, restart, deploy, or STOP/HOLD changes were made. K's next task remains the test-only STATE-GUARD JSON BOARD-auth failure-path case in the current absolute manifest, after an exact claim check.
