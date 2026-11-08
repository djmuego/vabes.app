# LOOP-PROVIDER-LIMIT-WAIT-A3-3-FIX review

- Reviewed: 2026-11-03T20:01:13+07:00 (2026-11-03T13:01:13Z)
- Candidate: `cursor/LOOP-PROVIDER-LIMIT-WAIT` at `52054c2e9caad4c2e4d58062a6079fee16192408` (verified worktree HEAD)
- Scope: read-only source review against `plans/loop-provider-limit-wait-for-cursor.en.md`; no tests rerun, no runtime/provider/restart actions. READY reports 14/14 focused and npm 149/149.

## Verdict: NO-GO

1. **The feature is incorrectly coupled to the general guard switch.** In `app/monitor.mjs`, `guardTick()` returns at `if (!GUARD.autoStop)` before `runProviderLimitAutoResumeTick()` is reached. Therefore `guard.autoResumeAfterLimit: true` cannot resume eligible lanes whenever auto-stop is disabled. The manifest/spec exposes auto-resume as its own setting. Move the auto-resume poll ahead of that early return or otherwise gate it solely by `autoResumeAfterLimit`; preserve HOLD/STOP behavior.
2. **Required durable BOARD event is missing.** The spec requires an `AUTO-RESUME` event in guard events and BOARD. The current callback updates in-memory `guardEvents`, `slog`, and `appendOwnerLog`; no BOARD append is made. Add a safe append-only BOARD record through the established writer and cover the event path, or obtain an architect decision changing the acceptance before implementation.

## Bounded K follow-up

Rework this A3-3 fix: (a) test `autoStop=false, autoResumeAfterLimit=true` and prove an eligible lane gets one attempt; (b) prove the ordinary guard remains disabled and HOLD/STOP/manual-off lanes remain untouched; (c) append exactly one durable AUTO-RESUME BOARD event for the attempt, including a duplicate-poll assertion. Keep provider calls, restart, and broader wiring out of this slice. Submit a newer READY SHA.

No source edits or tests were performed by the reviewer. Runtime behavior remains unverified.
