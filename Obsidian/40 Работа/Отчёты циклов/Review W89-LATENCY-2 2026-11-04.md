VERDICT: GO cursor/W89-LATENCY 341bbdba38ae357adc7df49ee0e4d546c415cf1e

- Scope: app/lib/voice-live-latency-bind.mjs (+test), pure hook->stage bridge, 129 lines on top of LATENCY-1. No audio/network/secrets.
- npm test 112/112 green in worktree sonnet-review-W89-LATENCY-2.
- Mutation: mapped firstAudiblePlayback -> firstModelChunk; speech-to-audible test failed (null vs 980); reverted.
- Nits: markHook before beginTurn goes to a null-turn recorder (behaviour depends on recorder); no test for finishTurn followed by markHook.
- Not verified: runtime wiring (that is LATENCY-3+).
