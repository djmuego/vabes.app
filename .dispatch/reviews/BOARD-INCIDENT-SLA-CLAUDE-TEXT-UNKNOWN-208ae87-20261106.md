# Review: BOARD-INCIDENT-SLA-CLAUDE-TEXT-UNKNOWN

- Reviewed at: 2026-11-06T07:29:43+07:00 (2026-11-06 00:29:43 UTC)
- Candidate: `cursor/BOARD-INCIDENT-SLA-2-LOOPS-MAIN`
- Verified HEAD: `208ae877591a39a5c86ea023ecac7265c0cd6c0f`
- Verdict: **SCOPED GO**, source only

## Scope and evidence

The candidate changes only the monitor provider-routing helper and its focused/integration tests. The READY SHA matches the branch HEAD. The K claim was released on the BOARD before this review. The only worktree status entry is the untracked `.tmp-commit-msg.txt`; there are no tracked source edits beyond the commit.

`app/monitor.mjs` supplies `resolveMonitorProviderLimit` with the lane provider, attempt/success timestamps, and the latest iteration-log tail (`lines` plus file mtime). It supplies no structured non-Codex event, producer identity, invocation ID, or other provenance binding. The existing provenance-tagged evidence helper distinguishes process streams and Codex JSON stdout; the monitor's Codex route remains JSONL-only. The removed non-Codex path matched arbitrary current iteration-log text, which can contain copied fixture or transcript content.

At this source boundary, returning `null` for non-Codex providers is the safe behavior supported by the evidence. The updated Claude and Cursor cases assert unknown on limit-looking iteration text; Codex still does not consume unstructured echoes. There is no verified source here that can support a positive Claude five-hour limit. The exact missing contract is a provider-specific authoritative producer/event whose evidence is tied to the current invocation and exposes the limit plus reset information. Until such a contract exists, non-Codex positive classification remains unavailable.

The READY record reports 18/18 focused provider tests and `npm test` 192/192. These were not independently rerun for this read-only review. No provider calls, runtime actions, restart, deploy, or STOP/HOLD change occurred. Runtime behavior remains unverified.

## Review boundary and next step

Scoped GO applies only to fail-closed unknown behavior for non-Codex iteration-log text at this SHA. It does not accept true quota recognition or runtime integration. The source comment's reference to `P0-LIMIT-SIGNAL` should not be treated as an unlock for non-Codex support: that separate blocked signal decision concerns Codex. If non-Codex positives are pursued later, first document the provider-specific producer and invocation provenance, then add positive, stale-source, and text-echo regressions before wiring it.
