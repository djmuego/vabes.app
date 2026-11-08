# LOOP-PROVIDER-LIMIT-WAIT A3-3 review

- Reviewed at: 2026-11-03T19:57:06+07:00 (UTC 12:57:06Z)
- Verified branch: `cursor/LOOP-PROVIDER-LIMIT-WAIT`
- Verified HEAD: `876b95e33b6dac23fa187e44aea80bd2c8e3496a`
- Verdict: **NO-GO** for this SHA.
- Scope: read-only source review; no tests rerun, runtime activity, restart, provider call, or integration.

## Findings

1. **Required one-time auto-resume is not integrated.** `app/lib/monitor-provider-limit-wait.mjs:85-105` defines `shouldAutoResumeAfterProviderLimit`, but the only production integration in `app/monitor.mjs` reads the record and changes lane presentation (`:192-197`, `:226-243`). The verified source contains no caller that launches an eligible lane, checks `guard.autoResumeAfterLimit`, records `AUTO-RESUME` in guard events/BOARD, or persists one-resume-per-reset identity. The core A3-3 recovery behavior therefore cannot happen.
2. **Resume predicate does not require both evidence sources.** At `monitor-provider-limit-wait.mjs:99-100`, `if (!iterLogShowsLimit && !limitRecord)` permits a valid record to satisfy the gate even when the required last-iteration limit refusal is absent; the following check only requires `limitRecord`. Require both signals, and test each missing-signal case.
3. **Unknown/malformed timing can create an indefinite displayed limit.** At `:25-27`, a record with neither parseable `resetAt` nor `observedAt` returns active indefinitely. The spec's six-hour unknown-reset hold is based on `observedAt`; a missing/invalid observation time needs a safe bounded/fail-closed display policy, with tests.

## Required bounded rework

K: keep the existing A3-3 file boundary. Integrate the guard-gated one-shot recovery path at the monitor cycle, requiring `power=down`, no STOP/HOLD, the exact prior-stop reason, both current runner record and iteration-log refusal evidence, elapsed `resetAt+2m` or `observedAt+6h`, and a persisted per-lane/per-reset dedupe before launch. Emit the required guard event/BOARD record only when the launch attempt is made. Add monitor integration cases for every gate, missing/invalid timestamps, and duplicate polls; keep live execution and restart outside this READY slice. Submit a newer verified READY SHA.

## Evidence limits

The READY line reports 10/10 focused and npm 146/146, but these checks were not rerun. Source and test diffs were inspected at the verified HEAD only. No runtime, restart, quota-positive recognition, or provider behavior is accepted.
