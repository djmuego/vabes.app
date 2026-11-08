# Review: P0-MONITOR-PROVIDER-ROUTING-FIX

- Candidate: `cursor/BOARD-INCIDENT-SLA-2-LOOPS-MAIN`
- READY SHA: `770e8e73dcfacbe48effa5635c81358ffa97c259`
- READY time: `2026-11-06T03:38:19+07:00`
- Verdict: **NO-GO for this routing change**
- Scope: source-only; no provider calls, runtime actions, restart, or guard changes.

## Verification

The branch HEAD matched the exact READY SHA. The worktree was clean and `git diff --check HEAD^ HEAD` passed. Focused checks passed: `node --test app/lib/monitor-provider-limit.test.mjs app/provider-limit-integration.test.mjs` (11/11). The READY-reported full `npm test` result (166/166) was not rerun.

## Reproduced defect

`resolveNonCodexMonitorProviderLimit` sends every line of the latest iteration log to the broad legacy `detectProviderLimit` matcher. Using the existing `FIXTURE_DIFF_INCIDENT` text as a fresh Claude iteration log (`mtime` at the latest attempt, `successAt: 0`) returns an active provider limit with `window: "unknown"`, `resetAt: null`, and evidence `+ "type": "rate_limit_error",`. The same input returns `null` for Codex because Codex remains on the JSONL-only route.

This is not proof of a provider refusal: quoted fixture/source text in the current iteration is enough to trigger the non-Codex route. In `monitor.mjs`, any truthy provider-limit result changes the lane to `provider-limit`, emits an amber provider-limit alert, and clears the guard burst. A missing or unknown provider also currently falls through to the non-Codex matcher.

## Bounded follow-up for K

Keep Codex JSONL-only and fail-closed. For non-Codex providers, accept only provider-specific refusal evidence whose producer and current-invocation provenance are established; otherwise return unknown. Add a regression that feeds `FIXTURE_DIFF_INCIDENT` as a fresh Claude log and expects no limit, plus missing/unknown-provider coverage. Preserve a Claude five-hour positive only if its source contract is verified. Retain the existing stale-log, latest-attempt, success, STOP/HOLD, and guard protections. No provider calls, runtime wiring, restart, or protection removal.

## Runtime status

Source reviewed only. This SHA is not integrated or applied to a running monitor.