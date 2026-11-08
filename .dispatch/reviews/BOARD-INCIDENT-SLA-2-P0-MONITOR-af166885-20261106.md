# Review: P0-MONITOR-LOOPS-MAIN

- Reviewed at 2026-11-06 03:25 +07 (2026-11-05 20:25 UTC).
- Candidate: `cursor/BOARD-INCIDENT-SLA-2-LOOPS-MAIN`, READY SHA `af166885076dcc721027dd776af03099312fe283`.
- Verified worktree HEAD equals the READY SHA. The commit is based on `79db3bb98ba909118ddc083bcb2b6d9ed65a5d51`; worktree was clean at review. The intervening `af166885` commit adds the stale-log regression; it does not change the monitor routing.
- `npm test`: 163/163 passed at this SHA. `git diff --check 79db3bb98ba909118ddc083bcb2b6d9ed65a5d51 HEAD` passed.
- Source only. Runtime, live cycles, provider calls and restart were not exercised.

## Verdict: NO-GO

The Codex safe-negative behavior is appropriately conservative: unsupported or unstructured signals stay unknown, and `findAuthoritativeCodexLimitEvidence()` remains `null` until an official typed current-invocation signal is documented. This matches the blocked positive-signal decision in `D:\project\vabes.app\plans\p0-limit-signal-for-cursor.en.md`.

The integration applies this Codex-only resolver to every lane. `app/monitor.mjs` passes each lane's `vendor` into `resolveMonitorProviderLimit()`, which accepts only Codex exec JSONL and returns `null` for all current event types. The previous `detectProviderLimit()` path is removed from the monitor without a provider guard. As a result, an established non-Codex signal is lost too: `app/provider-limit.test.mjs` still verifies that a current Claude session-limit message with an explicit Bangkok reset is classified as an active five-hour limit, while the changed monitor integration test now expects a Claude lane's limit text in its current log to remain unclassified. The candidate has no owner decision to disable that non-Codex behavior and no replacement provider-aware route.

Keep the Codex path fail-closed. Correct the shared call site so a Codex-only schema gap does not silently disable other providers; accept non-Codex positives only when their source is verified as the current provider invocation. If that provenance cannot be established, keep the signal unknown and report the provider-specific gap instead of restoring broad transcript matching.

## Evidence

- READY and release record: `D:\project\vabes.app\BOARD.md`, 2026-11-06 03:21:05 +07.
- Current canonical task: `D:\project\vabes.app\.dispatch\runtime-task-index.json`, `BOARD-INCIDENT-SLA`.
- Monitor call site: `D:\project\vabes.app\.worktrees\cursor-BOARD-INCIDENT-SLA-2-LOOPS-MAIN\app\monitor.mjs`.
- Codex-only resolver and intentional null signal: `D:\project\vabes.app\.worktrees\cursor-BOARD-INCIDENT-SLA-2-LOOPS-MAIN\app\lib\monitor-provider-limit.mjs`, `provider-limit-codex-json.mjs`.
- Existing Claude positive behavior: `D:\project\vabes.app\.worktrees\cursor-BOARD-INCIDENT-SLA-2-LOOPS-MAIN\app\provider-limit.test.mjs`, test `observed Claude session message has a documented five-hour window and explicit zoned reset`.
- Bounded follow-up: `D:\project\vabes.app\plans\p0-monitor-provider-routing-for-cursor.en.md`.
