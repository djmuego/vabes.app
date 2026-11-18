# AUD-07 — Streaming provider adapters and session bindings

Priority: P1 · Block 1 · Findings: A-06, A-11, A-12, A-15 · Depends on: AUD-05, AUD-06 · Global rules: `00-README.en.md`

## Context

`planning-architect-cli.mjs` runs each CLI with `spawnSync` inside a worker and returns the whole text at the end, with total time limits (120–240 s). Measured start-up overhead before any text: Claude 4.5 s (2.5 s with a lean MCP set), Codex 4.6 s, Cursor 14–16 s. All three CLIs stream structured events; verified on the owner's PC on 2026-11-11:

- Claude 2.1.310: `claude -p … --output-format stream-json --verbose` → lines of type `system` (subtypes `hook_started`, `hook_response`, `init` with `session_id`, `model`, `apiKeySource`, `tools`, `mcp_servers`), `assistant`, `rate_limit_event`, `result` (`result`, `is_error`, `usage`, `session_id`). `--include-partial-messages` adds partial chunks.
- Codex 0.164.0: `codex exec … --json` → `thread.started` (`thread_id`), `turn.started`, then on failure `error` and `turn.failed`. Success events were not captured because the account is at its usage limit until 2026-11-17.
- Cursor 2026.11.10: `agent -p --output-format stream-json …` → `system` (`init`), `user`, `thinking` (`delta`, `completed`), `assistant`, `result` (`result`, `usage`). `--stream-partial-output` adds text deltas.

Only Claude has a session binding today (`claude-chat-session.mjs`). Codex chat turns inherit `model_reasoning_effort = "xhigh"` from the user's global config. The page's power selector (`PLANNING_EXECUTOR_POWER`: economy, balanced, max) is not mapped to any CLI flag.

## Goal

Every provider streams unified events into the conversation service, continues its own session across turns, stops on silence rather than on total time, and honours the power setting.

## Scope

1. **Adapter contract** (`app/lib/conversation/providers/adapter.mjs`): `run({ provider, mode, power, cwd, prompt, binding, env, onEvent, signal })` → `{ ok, text, binding, usage, class, retryAt, detail }`. Unified events: `status { phase: 'starting' | 'ready' | 'thinking' | 'tool' | 'writing', label }`, `delta { text }`, `tool { name, summary }`, `limit { state, resetAt }`, `final { text }`, `error { class, detail }`.
2. **Asynchronous spawn** with `child_process.spawn`, `shell: false`, prompt on stdin (Cursor: argument on the native path, per AUD-05), environment from `safeChildEnv`, `windowsHide: true`. Parse stdout as newline-delimited JSON with a tolerant line splitter; unknown event types are ignored, never fatal. Stderr is kept as a masked tail for diagnostics.
3. **Three adapters.**
   - Claude: `-p --output-format stream-json --verbose --include-partial-messages` plus mode flags from AUD-05; first turn `--session-id <new uuid>`, later turns `--resume <sessionId>`; the session id must stay the same (existing rule of `claude-chat-session.mjs`); surface `rate_limit_event` as `limit`; fail with class `paid-mode` if `apiKeySource` is not `none`.
   - Codex: `exec --skip-git-repo-check --json` plus mode flags, `-c model_reasoning_effort="<level>"`, prompt on stdin; store `thread_id`; later turns `exec resume <thread_id> -`. Until success fixtures exist, take the final text from `--output-last-message` and use the stream for status and errors only.
   - Cursor: `-p --trust --output-format stream-json --stream-partial-output --model <model>` plus mode flags; bind with `agent create-chat` on the first turn and `--resume <chatId>` later.
4. **Fixtures.** Capture one short real turn per provider (owner-present; question "Reply with OK") into `providers/fixtures/<provider>-ok.ndjson`, with ids and request ids replaced by placeholders. Use the failure lines quoted in AUD-01 as failure fixtures. Parsers are tested only against fixtures. Codex success fixture: capture after the limit resets; mark the adapter's streaming part `pending-fixture` until then.
5. **Time limits.** Inactivity: no event for 90 s → terminate the process tree and fail with `timeout`. Absolute cap: 10 minutes in advice mode, 30 minutes in work mode. `signal` cancels at once. Terminate with an asynchronous `taskkill /PID <pid> /T /F` on Windows.
6. **Power mapping** (settings-driven, no hard-coded model names): owl setting `planning.providerProfiles` with per provider and power level `{ model?, effort? }`. Defaults: effort only — economy `low`, balanced `medium`, max `high`; model empty means the provider default; Cursor default model stays `composer-2.5`. Codex never inherits `xhigh` for chat unless the profile says so.
7. **Bindings** live in conversation `meta.json` (AUD-06). A failover attempt does not overwrite the lead provider's binding. Keep reading the existing Claude binding files so current chats continue.
8. **Smoke tool.** `tools/architect-smoke.mjs --provider <name> --mode advice`: one "OK" turn, prints time to first event, time to first text, total, tool count, binding id. Owner-present only. To be run after any CLI update.
9. Wire the adapters into the conversation service behind `chat.serviceV2`. The legacy `/api/owl` path keeps using `planning-architect-cli.mjs` until AUD-08 is accepted.

## Out of scope

Long-lived provider processes (`--input-format stream-json`), background sessions, council mode, external-session import.

## Mode

IMPLEMENT in a worktree. Fixture capture and the smoke run are owner-present.

## Tests

- Each parser against its fixtures: ordered unified events, final text equals the fixture's result, binding extracted.
- Lines split across chunks and a trailing partial line are handled.
- Inactivity: a fake child that goes silent is terminated at the limit and yields `timeout`; a child that keeps emitting status events is not terminated at 90 s.
- Cancel terminates within 2 s.
- Argument builders per provider, mode, power and binding state match a table; no forbidden flag ever appears.
- Second turn uses the stored binding; a changed Claude session id is an error, not a silent rebind.

## Acceptance (PASS)

Tests pass. Owner-present smoke for Claude and Cursor (Codex when its limit allows): first status event within 5 s for Claude and 20 s for Cursor, text arrives incrementally, a second turn recalls a word from the first turn, the journal shows both turns under one binding.

## Stop conditions

An installed CLI rejects a flag used here; a parser would need undocumented fields that differ between two runs of the same version.
