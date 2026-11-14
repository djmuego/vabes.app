# W89-LIVE-CANCEL-SESSION review

- Reviewed at: 2026-11-09T13:46:21+07:00 / 2026-11-09T06:46:21Z
- Candidate: `cursor/W89-LIVE-LIFECYCLE-r4`
- Verified READY SHA: `d924939dc8fad7e5fcf8879a33ac7ca0de16b73b`
- Worktree: clean at review time; `git show --check` passed.
- Scope: W89 dispatch identity across session restarts. Static review only; READY-reported 34/34 focused voice-live bind/parity checks were not rerun. No live microphone, provider, runtime, restart, deploy, or main operation.

## Finding

`app/lib/voice-live-owl-chat-bind.mjs:67-84` cancels `latestDispatchTurnId`, the current open ticket, and `pendingTurnId`, then `clearLiveUiSession()` clears `supersededReplyTurns`. It does not transfer every older outstanding dispatch in `supersededReplyTurns` (or `capturedDispatchTurnId`) into the terminal `cancelledDispatchTurns` set.

An offline interleaving follows from the current code:

1. Dispatch A1 is still awaiting a reply.
2. A later owner turn dispatches A2; A1 is placed in `supersededReplyTurns`.
3. Stop/release cancels A2, then clears `supersededReplyTurns`.
4. A1 settles after release. `validateLiveReplySpeak(A1)` no longer finds A1 in either cancellation set and returns `{ ok: true }` while the live session is off (`app/lib/voice-live-owl-chat-bind.mjs:132-150`). The production `speak()` path gates at `app/owl-chat.js:183-187`, then calls `stopSpeaking()` and proceeds to TTS.

The new monotonic `live-dispatch-*` identity fixes reuse of the latest dispatch ID across session restarts, but does not preserve terminal cancellation for this earlier in-flight dispatch. The added restart test covers only one pending session-A dispatch.

## Verdict

**NO-GO for W89-LIVE-CANCEL-SESSION at `d924939dc8fad7e5fcf8879a33ac7ca0de16b73b`.** This is source-only; runtime behavior remains unverified.

## Bounded next task for K

Keep the exact W89 file boundary. Before clearing session state, mark every still-unresolved dispatch ID terminally cancelled, including IDs in `supersededReplyTurns` and any captured playback dispatch. Add fake-session coverage for A1 pending -> A2 supersedes A1 -> Stop/release -> A1 late reply, both before and after session B starts. Assert rejection happens before `stopSpeaking`/player/TTS effects, and session B's current reply still succeeds. Regenerate and parity-check the runtime, then submit a clean READY for the full verified HEAD. No provider, live microphone, runtime, restart, deploy, or main operation.
