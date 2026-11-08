# Review: LOOP-PROVIDER-LIMIT-WAIT A3-2

- Verified branch: `cursor/LOOP-PROVIDER-LIMIT-WAIT`
- Verified HEAD: `1cac9de5fd8734635b1d0ca9f27c60669f1773c6`
- Review time: 2026-11-03 02:27:13 Asia/Bangkok (2026-11-02 19:27:13 UTC)
- Verdict: **NO-GO for A3-2 runner acceptance**

## Reproducible defect

The runner passes `[math]::Round($DurationSec)` to `limit-wait-cli` in both `tools/codex-loop/cursor-loop.ps1` and `tools/claude-sonnet-loop/cursor-loop.ps1`. The classifier accepts only durations `< 180` seconds. A provider refusal that ends at 179.5 seconds is rounded to 180 and classified as an ordinary failure, so `$fails` increments instead of entering provider-limit wait. This contradicts A3's strict `< 180 s` contract and can still stop a lane after repeated provider refusals.

## Bounded next task for K

Pass the measured duration without integer rounding in both A3-2 runner call sites, using invariant decimal formatting; add a runner-facing regression proving 179.5 seconds reaches the classifier below the threshold and 180 seconds remains excluded. Keep STOP/HOLD, provider-limit opt-in defaults, retry timing, and all caps unchanged. Submit a newer READY SHA. No runner launch or runtime action is part of this fix.

## Scope

Source review only. No tests run, no provider calls, no runner launch, no restart, no live runtime claim. A3-3 monitor/revival behavior remains a separate slice.