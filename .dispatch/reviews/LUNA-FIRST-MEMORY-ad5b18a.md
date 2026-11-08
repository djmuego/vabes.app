# LUNA-FIRST-MEMORY review ? 2026-11-03 19:26 +07

Candidate: `cursor/LUNA-FIRST-MEMORY` at `ad5b18a0399138d83dd90288897164f833532a68`. Verified worktree HEAD matches READY and worktree status is clean. Read-only source review; READY reports 16/16 focused and npm 130/130, not independently rerun. No runtime actions.

## Verdict: NO-GO

The prior two findings are addressed in this candidate: `memoryPriorityTick` now schedules release starts through `startLane`, and `restartFlagsTick` preserves MEMHOLD, owner HOLD, and AUTO-STOP. However, the 20-second spacing is not maintained by the production scheduler. `memoryPriorityTick` is called from `guardTick`, whose interval is 60 seconds (`app/monitor.mjs`, `setInterval(guardTick, 60000)`). `planMemoryReleaseStarts` spaces rows by 20 seconds. `processMemoryReleasePending` drains every row whose `startAtMs <= nowMs` in one invocation. Consequently, if rows are planned at t, t+20s, and t+40s, the first starts at t and the next guard tick at t+60s starts the remaining two in the same loop, back-to-back. The existing test advances exactly to each scheduled timestamp and misses the real 60-second production cadence. This violates the spec's explicit 20-second separation acceptance.

## Next bounded K task

Preserve at least 20 seconds between actual `startLane` calls even when monitor ticks are delayed: schedule the next due start from the actual previous start time and process it with a dedicated due-start timer (or equivalent). Add an injected-clock test that advances past two due times in one tick and proves starts are still separated by 20 seconds. Keep MEMHOLD-only removal and RESTART protections intact. Submit a new READY SHA. Runtime remains unverified.
