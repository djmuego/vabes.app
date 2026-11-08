# P0-MONITOR-PROVIDER-ROUTING-FIX — Cursor handoff

Canonical parent: `BOARD-INCIDENT-SLA` in `D:\project\vabes.app\.dispatch\runtime-task-index.json`.
Reviewed candidate: `cursor/BOARD-INCIDENT-SLA-2-LOOPS-MAIN` at `af166885076dcc721027dd776af03099312fe283`.
Review: `D:\project\vabes.app\.dispatch\reviews\BOARD-INCIDENT-SLA-2-P0-MONITOR-af166885-20261106.md`.

## Goal

Keep Codex quota classification fail-closed while preventing the Codex-only schema gap from disabling every other provider's monitor status.

## Decision

- For `provider === 'codex'`, keep the JSONL-only resolver. Until an official typed, current-invocation quota refusal signal exists, unsupported events and text remain unknown. Do not infer a quota from `error` or `turn.failed` message strings, invented event types, fixtures, diffs or transcripts.
- Do not route all providers through the Codex resolver.
- For non-Codex providers, preserve a positive classification only when the evidence can be tied to the current provider invocation. Verify the producer and provenance before wiring the existing provider-specific classifier. Preserve the existing Claude five-hour session-limit case with its explicit reset when that evidence contract is supported.
- If a non-Codex source cannot be proven current and authoritative, leave it unknown and document the provider-specific telemetry gap. Do not silently present the Codex schema gap as a global provider limit policy, and do not restore regex matching over arbitrary accumulated logs.

## Owned files

After an exact file-claim check, K may change only the monitor provider-routing seam and focused integration tests:

- `D:\project\vabes.app\app\monitor.mjs`
- `D:\project\vabes.app\app\provider-limit-integration.test.mjs`
- `D:\project\vabes.app\app\lib\monitor-provider-limit.mjs` and its focused tests, only if needed for provider separation
- `D:\project\vabes.app\app\provider-limit.mjs` only if the current-invocation provenance contract requires a narrowly scoped adapter

Do not replace the complete monitor file from an older worktree. Preserve current unrelated changes.

## Acceptance scenarios

1. A Codex fixture diff, quoted refusal, ordinary `error`/`turn.failed` text, invented `rateLimitReached`/`rate_limits`, or unknown JSON event does not set `providerLimit`; the lane keeps existing STOP/HOLD behavior.
2. A Codex log older than the latest attempt, or superseded by a later success, remains unknown.
3. A Claude session-limit signal from a verified current invocation retains the existing five-hour classification and explicit reset. If the producer cannot establish that provenance, add a test for unknown and record the exact missing source contract; do not use arbitrary log text as a positive.
4. Non-Codex evidence is never parsed as Codex JSONL, and Codex events never fall through to the legacy text matcher.
5. Existing provider-limit and monitor integration tests pass; `npm test` is green.

## Stop conditions

- No official Codex quota refusal signal: keep Codex positive detection blocked and return unknown.
- No verified current-invocation source for another provider: stop that provider's positive path as unknown and report the gap; do not broaden matching.
- No provider calls, credentials, runtime launch, restart, STOP/HOLD removal, quota bypass, main/deploy, or unrelated file edits.

Source READY does not establish runtime behavior. Stop at a newer READY SHA for C review.
