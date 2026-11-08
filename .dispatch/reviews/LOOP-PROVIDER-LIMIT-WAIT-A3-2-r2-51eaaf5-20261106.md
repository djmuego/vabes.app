# Review: LOOP-PROVIDER-LIMIT-WAIT A3-2 r2

Review time: 2026-11-06 04:22:18 +07:00 (2026-11-05 21:22:18 UTC)

Candidate: `cursor/LOOP-PROVIDER-LIMIT-WAIT-A3-2-LOOPS-MAIN`

READY SHA: `51eaaf5ebe0dd5b364e7031bfb7101309a852cf7`

## Decision

SCOPED GO for the stacked A3-1 reset parsing/classification and the Codex-loop duration handling at this exact source SHA. This does not complete A3-2: the required Claude-loop integration is absent from this candidate tree. Keep runtime, monitor integration, provider calls, and restart unverified/not performed.

## Evidence

- The verified worktree HEAD equals the READY SHA. Its only untracked item is unrelated `.tmp-mutate.ps1`; no tracked post-READY changes were present.
- The cumulative candidate diff from A1-2 base `7066d9a6522ac65316294fcdae9b0d51709fe82f` includes the bounded A3-1 parser/classifier, the fixture-backed limit-wait CLI, and `tools/codex-loop/cursor-loop.ps1`. It does not include `tools/claude-sonnet-loop/cursor-loop.ps1`, although the canonical workspace tracks that runner at root HEAD `cb13f11e65e66aa91d551de7ed1d977d7ab0ac1d` and the A3 spec requires wiring both runners.
- Independent `npm test` in the candidate worktree: 147/147 passed.
- `git diff --check 7066d9a..51eaaf5` reports an extra blank line at EOF in `app/lib/fixtures/limit-wait/claude-weekly-refusal.fixture.log`.
- No runner was launched; no provider was called; no runtime/server action or restart occurred.

## Follow-up for K

After checking exact file claims, take one bounded `A3-2-CLAUDE-RUNNER` slice: wire the existing limit-wait decision, invariant fractional duration, and STOP-aware waits into the current tracked Claude runner using an isolated branch/worktree based on a source revision that contains that runner. Add offline regressions for 179.5s versus 180s, refusal handling without incrementing failures, RESULT clearing the record, and STOP aborting the wait. Remove the fixture's trailing blank line. Preserve default-off behavior for non-Claude commands and the existing STOP/HOLD rules. Submit a newer READY SHA; do not launch a runner or provider.