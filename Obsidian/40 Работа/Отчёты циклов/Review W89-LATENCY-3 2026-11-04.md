VERDICT: GO cursor/W89-LATENCY 8582538851902f67626e2670e7e4c9a7fc12ae5d

# Review W89-LATENCY-3 (lane S)
- Scope: HEAD commit only (controller, owl-chat bridge, playback queue + tests; 897 lines); slices 1-2 already have verdicts. All new files under app/lib/**; no index.html/owl-chat.js wiring, no network, no secrets, no process control.
- npm test in exact-SHA worktree: 132/132 pass.
- Mutation: voice-live-controller.mjs stale-generation guard replaced by `if (false)` -> 4 tests failed (incl. the two deliberate-mutation tests); reverted, tree clean.
- Logic: single mic owner, turn ids, barge-in flushes queue + bumps generation, late chunks rejected; release is idempotent (stop/error/pagehide); permission errors set a recoverable blocked state and stop re-arming; latency hooks fire in order (interruptRequested -> playbackStopped; transcript -> providerDispatch; firstAudio/firstAudible).
- Nits: (1) user speech during assistant playback only interrupts and is dropped (not forwarded as the next turn) - intended per tests but worth owner awareness; (2) assistantPlaybackStarted marks firstAudioReceived and firstAudiblePlayback at the same instant, so those two stages cannot be told apart in medians; (3) assertOwlChatVoiceLiveSource expects ensureLiveBridge in owl-chat.js, which this slice does not add (wiring is later slices); (4) runtime/browser SpeechRecognition behaviour unverified.
