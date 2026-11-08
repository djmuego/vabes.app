# LOOP-PROVIDER-LIMIT-WAIT (A3) — "limit until HH:MM" instead of "3 launch errors"

Owner of spec: Vabes architect. Implementer: K. Reviewer: C. Date: 2026-11-03. Priority 0.
Decision: CHIEF-ARCH-LOOP-ENGINE-20261103. Related: P0-FALSE-LIMIT (safe-negative rule stays), P0-LIMIT-SIGNAL (this slice gives a runner-written structured state file; it does not claim a provider API signal).

## Problem
Claude CLI prints `You've hit your weekly limit · resets 11pm` and exits without a `RESULT:` line. The runner treats it as `RESULT: none` -> `$fails++` -> after `maxConsecutiveFailures` (3) it logs "too many failures in a row" and **exits for good**. The monitor then shows «3 ошибки запуска подряд». After the reset nobody starts the lane. Same family: the daily iteration cap is shown as a red-ish «дневной лимит» with no time.
Also `app/provider-limit.mjs` cannot place `resets 11pm` (no zone) for the weekly window: `resetAt` stays null.

## Target behaviour
1. Runner: an iteration with **no RESULT line**, duration < 180 s, and a provider-limit line in the **last 40 lines** of stdout+stderr (reuse `detectProviderLimit`/`LIMIT` from `app/provider-limit.mjs`) is a *limit*, not a failure:
   - write `<laneDir>\provider-limit.json` = `{window, resetAt|null, observedAt, evidence (<=200 chars, secret-masked), vendor}`;
   - do NOT increment `$fails`; log `provider limit until <HH:MM local|unknown>`;
   - sleep until `resetAt + 2 min` in chunks of <= 5 min, checking the STOP file each chunk (STOP still wins);
   - unknown `resetAt` -> wait 30 min, then 60, then 120 (cap) and retry; a refused attempt is cheap;
   - first iteration with a RESULT line deletes `provider-limit.json`.
2. Safe-negative (P0-FALSE-LIMIT): a match inside a normal run (RESULT present, or run >= 180 s) is never a limit. Enable by config `providerLimitWait` (default **true** when `command` is `claude`, **false** otherwise until C accepts recorded Codex/Cursor refusal fixtures).
3. Reset parsing: extend `resetTime` so that `resets 11pm`, `resets 23:00`, `resets Nov 4, 11pm`, `resets 11pm (Asia/Makassar)` resolve to the next matching local time (zone from the text, else the machine zone), within 7 days for `weekly`, within 6 h for `5h`. Unparseable -> null (never guess).
4. Daily cap: runner unchanged (it already sleeps). Monitor shows `лимит до 00:00` (or until `capSince`-based reset) with status word «лимит», amber, no alarm.
5. Monitor state: if `provider-limit.json` exists and `resetAt` is in the future -> `state: 'provider-limit'`, note `лимит до HH:MM` (or `лимит провайдера · время сброса неизвестно`), amber, no restart button, excluded from guard and from «Упали или зависли».
6. Revival of lanes that already died before this fix: monitor auto-starts a lane once when ALL hold: power `down` (not `off`, not HOLD, no STOP), the last stop line is "too many failures", the last iteration log shows a provider-limit refusal, and now > resetAt + 2 min (or > observedAt + 6 h if resetAt unknown). One attempt per lane per reset; record `AUTO-RESUME after provider limit <lane>` in the guard events and BOARD. This is wiring -> restart gate rules apply.

## Slices
- **A3-1 pure.** `app/provider-limit.mjs` reset parsing (+ tests for the 4 formats above, DST-safe, `now` injected) and `app/lib/limit-wait.mjs`: `classifyIteration({hasResult, durationSec, tailText, vendor, config, now})` -> `{kind: 'limit'|'failure'|'ok', resetAt, sleepPlanSec[]}`; `nextBackoff(prev)`. Tests >= 10 incl. false-positive fixtures (agent prose mentioning "rate limit" in a 20-min run with RESULT -> ok). ≤ 300 lines.
- **A3-2 runner.** Wire into `tools\claude-sonnet-loop\cursor-loop.ps1` and `tools\codex-loop\cursor-loop.ps1` of Vabes (through the same node CLI pattern as A1-2, fail-safe). Fixtures replay, no live provider calls.
- **A3-3 monitor.** Read `provider-limit.json`, `лимит до HH:MM`, daily-cap wording, revival rule (item 6) behind config `guard.autoResumeAfterLimit` (default true). Adapter tests with an injected clock.
- **A3-4 rollout (NOT K).** Same canonical runner/installer as A1-4; chief architect GO.

## Acceptance
- Replay of the 03.11 Claude refusal fixture: runner sleeps, `$fails` stays 0, `provider-limit.json` has resetAt 23:00 local, monitor shows «лимит до 23:00».
- After reset all Claude lanes that are `on` resume without a click; lanes `off`/HOLD stay off.
- No change to caps, STOP/HOLD semantics, guard thresholds, args, auth.
