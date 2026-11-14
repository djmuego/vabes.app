# W89-LIVE-TTS-CANCEL-AFTER-AWAIT review

- Reviewed: 2026-11-10T06:38:50Z UTC / 2026-11-10T13:38:59.751+07:00 local (Asia/Bangkok)
- Candidate: `cursor/W89-LIVE-LIFECYCLE-r4`
- READY: 2026-11-10T13:23:02+07:00
- Verified branch HEAD: `38002b205fe40c4338a2b28e35dec9def376e166` (parent `d331b5f0716f3913c35d2ca886dfbc7b12a06549`)
- Worktree: `D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4` (clean at review)
- Verdict: **NO-GO for this exact READY SHA**; source-only, runtime unverified.
- Scope: read-only production call-path review. `git diff --check` passed. No tests rerun, provider/runtime calls, restart, deploy, or main changes.

## Finding

A late continuation from cancelled session A can mutate session B after A is stopped and B has begun.

In `app/owl-chat.js:198-199`, after awaiting `AudioContext.resume()`, the stale-dispatch branches revoke A's object URL and assign `state.audio = null` unconditionally. `state.audio` is shared by the drawer. If A is stopped while resume is pending, B starts and assigns its own audio element to `state.audio`, and then A's resume settles, A fails its dispatch gate but clears B's audio reference. `stopSpeaking()` at `app/owl-chat.js:177` can then no longer pause B through `state.audio?.pause()`.

There is a second unscoped completion path at `app/owl-chat.js:205`: if A's pending `audio.play()` rejects after B has captured its playback turn, the stale-A branch clears the shared audio reference and calls `finishAssistantSpeech()`. That calls the bridge's `assistantPlaybackFinished()` without A's dispatch ID; `app/voice-live-runtime.js:725-737` resolves and completes the currently captured turn, which may now belong to B. Thus a late A continuation can disrupt or prematurely complete B despite the earlier dispatch validity check.

The new deferred test does not execute the production `speak()` continuation. `app/lib/owl-chat-speak-deferred-cancel.test.mjs:42-79` contains a separate `simulateElevenReplyContinuation()` that mirrors the intended checks; the production source is only passed through a static assertion at line 82. The source assertion added in `app/lib/voice-live-owl-chat-bind.mjs:418-426` checks for the post-TTS guard, but does not pin cleanup ownership or `assistantPlaybackFinished()` to the captured dispatch. The reported 78/78 suite therefore does not exercise the A/Stop/B/late-A audio-ownership interleaving.

## Evidence limits

- Exact READY SHA matches branch HEAD; branch worktree was clean and `git diff --check` passed.
- BOARD records that K independently reran the focused bind/parity/deferred/clean suite at 78/78. I did not rerun it; this review is static.
- No real provider, microphone, runtime, restart, deploy, or main validation was performed.

## Bounded next task

K: after an exact claim check, bind late-audio cleanup and completion to the same audio element and immutable dispatch/turn that created them. A stale A continuation must not clear B's `state.audio`, call B's `assistantPlaybackFinished()`, or start browser fallback. Replace the mirrored helper-only coverage with a fake production-order test of A resume (and play rejection) pending -> Stop A -> start B and capture B playback -> settle A; assert B's audio reference and turn remain active and stoppable, and A produces no playback/fallback. Keep valid playback and existing session A/B cancellation checks. Submit clean READY at exact HEAD; no provider/runtime/restart/deploy/main.