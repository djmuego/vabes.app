VERDICT: GO-SEC cursor/LOOP-PROVIDER-LIMIT-WAIT 975222112d0110e4219b2bc89590600721b3d128

# Review A3-3-FIX-r2 (lane S, 2026-11-04)

Scope: commit 9752221 vs 52054c2 (3 files, +48/-20) against the two points of the prior NO-GO (.dispatch/reviews/LOOP-PROVIDER-LIMIT-WAIT-A3-3-FIX-52054c2.md).

## Findings vs prior NO-GO
1. Auto-resume coupled to autoStop - FIXED. `guardTick` now calls `runProviderLimitAutoResumeGuard()` inside the `!GUARD.autoStop` branch before `return`, and in the normal path via the same helper. Gating is solely `GUARD.autoResumeAfterLimit !== false` plus the tick's own eligibility (power==='down', no STOP text, "too many failures", iter-log limit evidence, reset+2min passed).
2. Durable BOARD event - FIXED. `providerLimitAutoResumeOnAttempt` appends one append-only line (`appendVabesBoard`, appendFileSync) per attempt; the tick dedupes by resume identity (unit test: second poll returns 0, one start, one onAttempt).

## Checks
- npm test (clean worktree): 146/151 pass. The 5 failures are all in limit-wait-cli.test.mjs and need app/lib/fixtures/limit-wait/claude-weekly-refusal.fixture.log, which is matched by .gitignore `*.log` and is NOT tracked (git ls-files empty). They come from the older A3-2 commit 836b1be, not from this slice, but the READY claim "npm 151/151" is not reproducible from the committed branch.
- Focused (monitor-provider-limit-wait + provider-limit-integration): 15/15.
- Mutation: removed the guard call from the autoStop-disabled branch -> integration test failed (3 pass / 1 fail). Reverted.

## Weaknesses (non-blocking)
- The autoStop=false behaviour is covered by a source-regex test, not a behavioural test of guardTick; the BOARD append is only asserted by source regex.
- appendVabesBoard hardcodes the "+07:00" offset in the timestamp.
- Required follow-up for the K/C merge: force-add (git add -f) the fixture or rename it to a non-.log extension, otherwise npm test is red on any clean checkout.

## SEC checklist (starts a lane = process control)
- No secret read/printed/committed; BOARD line contains only the event text.
- No real network or provider calls in tests (fakes/temp dirs).
- No process killed by name; resume goes through the existing startLane, gated by power==='down', empty STOP text, evidence gates and one-shot identity. HOLD/STOP respected.
- CLAUDE.md hard floor untouched; no restart executed by S.

POST-REVIEW OPUS: confirm startLane is only reachable via the gated tick and that a BOARD append to the primary checkout BOARD.md is acceptable from the monitor process. Runtime unverified.
