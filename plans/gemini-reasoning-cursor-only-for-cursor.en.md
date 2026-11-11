# GEMINI-REASONING-CURSOR-ONLY — Cursor subscription for reasoning and code

Owner requests: `CMD-1109-0118-729f` and the refinement `CMD-1109-0127-18f5` in `.dispatch/QUESTIONS.md`.
Created: 2026-11-09. Status: specification only; source and runtime unchanged.

## Goal

Route Vabes generated reasoning, planning, code generation, task-array generation, and architect/agent replies through the Cursor CLI subscription only. A user setting controls whether this route is enabled. If the setting is off or Cursor CLI is unavailable, return the existing explicit “Маршрут не настроен” response. Never fall back to Gemini API, DeepSeek API, another provider, MCP generation, or a local generative answer.

Keep deterministic local status answers and explicit non-AI command forwarding available. Leave the existing voice/TTS path and its settings unchanged; this task must not add a Gemini text or voice request.

The separate `CMD-1109-0125-9f10` request for agent/chat registry and chat entities is out of scope. This task only constrains the provider route used by existing reasoning and agent calls.

## Source findings

- `app/lib/planning-compose-options.mjs:16-24,112-113` exposes Gemini and DeepSeek as planning architect/API channels.
- `app/lib/owl-reasoning-route.mjs:9,31-40` accepts `gemini` reasoning mode and normalizes a configurable channel.
- `app/owl-brain.mjs:740-808` has a Cursor-selected CLI path, but its API branch calls `askGemini` when `requestedChannel === 'gemini'` and a key exists. The value can come from request/settings selection.
- `app/settings-connections-runtime.mjs:123-139,192-203` reads and persists the Gemini mode, architect channel, and Gemini model. `app/index.html:1645-1648` exposes these choices in Settings.
- `app/owl-brain.test.mjs:64-132` verifies no Gemini call when Cursor was explicitly selected and a route-not-configured reply when that CLI is missing. It does not cover a Gemini override, a persisted legacy Gemini selection, or a disabled route setting.
- `app/lib/planning-architect-cli.mjs` already supplies the CLI probe and route-not-configured response. Reuse it; do not inspect credentials or call a provider.
- W161 route claims in `BOARD.md` were released. Before implementation, K must still check current claims on every file below. `app/index.html` has separate W89 generated/runtime edits in its history; preserve the current drawer, voice-chrome, SIDEBAR-DOCK, and BATCH_UI blocks.

## Decision and route contract

1. Add one persisted Settings control for “Reasoning and code through Cursor CLI subscription”. New installs default to enabled. Turning it off disables generated reasoning and returns “Маршрут не настроен” for requests that need generation; it does not enable Gemini or another route.
2. Cursor CLI is the only allowed generative route for Planning chat, generated Owl replies, code/task generation, and existing architect/agent orchestration. Resolve the route server-side from saved settings. Ignore client `architectProvider` values and stale saved Gemini/DeepSeek selections for these operations.
3. If Cursor CLI is absent, disabled, times out, exits unsuccessfully, or returns no usable text, return an explicit route error. Do not call Gemini/DeepSeek/MCP or replace the failed generated answer with a local generative answer.
4. Keep deterministic local status/report operations and explicit command forwarding on their existing non-generative paths. Do not change the TTS provider, voice settings, credential handling, or stored user data. Reading legacy settings must not rewrite `owl.json`; only an explicit user save may persist the new setting.
5. Remove Gemini and DeepSeek from the reasoning-mode/channel controls, including the current Gemini model field in the LLM reasoning card. Preserve any independent voice/TTS configuration; do not move the model field into voice settings unless an existing Gemini TTS call site is independently verified. Do not add provider connections, installs, keys, or credentials.

## Bounded implementation

K owns one source-only vertical slice, after exact current file-claim checks:

- Route policy and fake tests: `app/lib/owl-reasoning-route.mjs`, `app/lib/owl-reasoning-route.test.mjs`, `app/lib/planning-compose-options.mjs`, `app/lib/architect-subscription-gate.mjs`, its existing tests, `app/owl-brain.mjs`, and `app/owl-brain.test.mjs`.
- Settings control: `app/settings-connections-runtime.mjs` and the exact current `app/index.html` source. Preserve generated-block ordering and the current W89/shell patches; do not replace the page from an older worktree copy.
- Reuse the existing `planning-architect-cli` probe/error contract. Touch `vabes-connector-executor` or another agent call site only if the inspected call graph proves a reasoning bypass; add a focused fake-path regression at that call site.
- No Luna modules apply; this is a Vabes-only routing policy.

If the current W89/index writer has not released the exact source path, K starts only the independent route-policy/service portion and leaves the settings markup for the next claimed slice. Do not edit a shared file without a released single-writer claim.

## Acceptance scenarios

1. New/default settings resolve generated reasoning to Cursor CLI and never resolve to Gemini, DeepSeek, MCP generation, Codex, or Claude.
2. A request-supplied `architectProvider: gemini` or `deepseek` cannot override the saved Cursor route; a Gemini fetch spy records zero calls.
3. Legacy saved Gemini/DeepSeek mode is treated as the Cursor route when enabled, without rewriting the settings file during read.
4. Disabled setting, missing Cursor CLI, timeout, nonzero failure, and empty CLI output each produce the explicit route-not-configured/error response and make zero paid API calls.
5. Planning, Owl reasoning, and existing architect/agent orchestration all pass through the same server-side policy.
6. Deterministic local status answers and explicit non-AI command forwarding still work without a provider call.
7. Settings show the Cursor subscription switch and no Gemini/DeepSeek reasoning route; changing the switch persists through the existing settings save path. Voice/TTS controls and stored credentials are untouched.
8. Use fake CLI/fetch adapters only. No provider requests, credential reads, live process actions, or runtime checks.

## Rollout, rollback, and stop conditions

- Work in K’s claimed worktree; stop at a clean READY with full verified SHA and focused fake-path results. C reviews only that new READY SHA.
- Source acceptance does not mean the running UI or service has changed. No root integration, main merge, deployment, restart, or live route verification in this task.
- If tests show an existing owner-owned call site or active claim conflicts, stop that file slice and report the exact owner/path; keep the independent route-policy slice isolated.
- If a later owner-authorized integration fails, revert only this task’s reviewed source commit in its isolated worktree. Do not edit user settings or roll back unrelated W89/shell work.

## Next bounded task for K

`GEMINI-REASONING-CURSOR-ONLY-1`: implement the route policy, Settings switch, and fake regressions above; first verify exact current claims on the listed files, especially `app/owl-brain.mjs` and `app/index.html`. Source-only; stop at READY. Do not call a provider or claim runtime delivery.
