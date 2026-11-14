# W89-LIVE-TTS-CANCEL-AFTER-AWAIT

Status: NEEDS BUILD. Bounded Cursor follow-up from the read-only review of READY SHA d331b5f0716f3913c35d2ca886dfbc7b12a06549.

## Trigger and result

The current speak() gate rejects a reply cancelled before speech starts, but the ElevenLabs path has asynchronous boundaries after that gate. If Stop, permission-error release, hidden/pagehide/freeze teardown, or session release occurs while api({op:'tts'}) or AudioContext.resume() is pending, a late continuation can still start Audio.play() or browser speech. Keep every cancelled live dispatch silent after cancellation.

## Owned scope

- D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4\app\owl-chat.js: speak() reply continuation and cancellation checks only.
- Add a focused fake-playback test that exercises the production speech continuation with deferred TTS/AudioContext promises. Use an existing suitable focused test harness or add one under app/lib/; do not use a real provider or microphone.
- Keep the existing dispatch identity and bridge terminal-cancellation behavior. If bridge/runtime source changes become necessary, update its source, generated runtime, embedded artifact, and parity checks together.

Before editing, verify the exact current branch HEAD and active file claims. Do not overwrite another writer's changes.

## Required behavior

- Carry liveDispatchTurnId through every asynchronous continuation for a live reply.
- Revalidate that same ID after the TTS promise settles and after AudioContext.resume() settles, before constructing/starting playback. A cancelled or stale reply must not create/restart audio.
- Revalidate before taking the browser-speech fallback after a TTS error or a failed Audio.play() continuation. Preserve existing non-live sample behavior and normal uncancelled live replies.
- Use validateLiveReplySpeak(id) as the authority, including its terminal off-session cancellation result. Do not rely only on isLiveSession().

## Acceptance scenarios

1. Live dispatch accepted; TTS promise pending; Stop/release; TTS resolves with a blob: no new Audio, no play(), no browser speech, session stays off.
2. Live dispatch accepted; TTS promise pending; teardown or permission-error release; TTS resolves with an error: no browser fallback speech.
3. TTS resolves with a blob and AudioContext.resume() is pending; Stop/release; resume resolves: no play() call.
4. A valid uncancelled live reply still plays exactly once and completes its own turn.
5. Existing session A/Stop/session B identity regression remains: late A reply cannot affect B.

Run the focused fake tests and generated-runtime/parity checks required by any touched bridge source. Report the exact full HEAD and test results. Source-only result; no real provider, runtime activation, restart, deploy, or main changes.

## Addendum 2026-11-10 — W89-LIVE-STALE-AUDIO-OWNERSHIP

Trigger: follow-up to the read-only NO-GO at READY SHA 38002b205fe40c4338a2b28e35dec9def376e166. The prior async-cancel acceptance did not cover shared audio ownership: a late session-A continuation can clear state.audio, close B's mouth animation, invoke the bridge's unscoped assistantPlaybackFinished(), or take browser fallback after B has become current. The existing deferred test mirrors the intended flow instead of executing production speak().

### Bounded implementation

- In app/owl-chat.js, bind every asynchronous cleanup, ended callback, playback-completion callback, and fallback decision to the immutable liveDispatchTurnId and the specific Audio instance created by that continuation.
- Always revoke that continuation's own object URL when it is done. Only clear shared state.audio or stop shared talking animation when the same audio instance and dispatch still own playback.
- Make assistant playback completion dispatch-scoped. A stale A callback must be rejected before it can resolve or clear B's captured playback turn. If this requires changing the bridge contract, update the source, generated runtime/embed, and parity checks together as required above.
- Replace the mirrored-only regression with a fake harness that executes the production speech continuation (or a small production helper called by it). Keep fake TTS, Audio, AudioContext, browser speech, and bridge dependencies; no provider call or microphone permission.

### Acceptance

1. Defer A's AudioContext.resume(). Stop A, start B, capture B's audio and turn, then settle A. B's state.audio remains intact and stoppable; A causes no playback, browser fallback, shared animation stop, or completion of B.
2. Defer A's audio.play(), Stop A, start B, then reject A's play promise. B remains active and stoppable; the stale A completion cannot finish B.
3. Deliver A's delayed ended callback after B owns playback. It cannot clear B's audio, stop B's talking animation, or complete B.
4. A current, uncancelled reply still plays and completes its own turn once. Preserve the existing Stop/teardown cancellation checks and ordinary non-live sample behavior.
5. The focused regression reaches the production continuation; a separate simulated continuation alone does not satisfy this acceptance. Run the focused voice-live bundle and generated-runtime/parity checks if bridge/runtime/embed files change. Report the exact clean READY SHA and focused results.

Stop at source-only READY. No real provider, microphone permission, runtime activation, restart, deploy, or main changes.