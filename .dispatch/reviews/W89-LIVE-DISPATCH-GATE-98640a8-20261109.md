# W89-LIVE-DISPATCH-GATE — source review

- Reviewed: 2026-11-09T06:13:08Z (UTC); 2026-11-09T13:13:09+07:00 (Asia/Bangkok)
- Candidate: `cursor/W89-LIVE-LIFECYCLE-r4`
- Verified HEAD: `98640a870b9a69c00d52955a891def28fc391659`
- Worktree: clean; `git show --check` passed.
- Scope: static source review only. No tests rerun, runtime/provider calls, restart, deploy, or main changes.

## Verdict

**NO-GO** for this exact READY SHA.

The change now carries an immutable `liveDispatchTurnId` from the live bridge through `submit()` to `speak()`, and the active-session path validates it before `stopSpeaking()`. That addresses the prior stale-reply side effect while the live session remains active.

A late response is still allowed to speak after the owner stops or the session is released. In `app/owl-chat.js`, `speak()` calls `validateLiveReplySpeak()` only inside `if (liveBridgeRef?.isLiveSession?.() && kind === 'reply')`. `releaseLiveSession()` transitions the controller off and `clearLiveUiSession()` clears the turn bookkeeping. When a delayed `submit()` resolves afterward, `speak()` skips the gate and proceeds to `stopSpeaking()` and the selected TTS path. This breaks the required stop/interrupt/teardown invalidation and can restart audible output after explicit Stop or page teardown.

## Evidence

- `app/lib/voice-live-owl-chat-bind.mjs`: `clearLiveUiSession()` clears pending/open/captured/latest dispatch state; `releaseLiveSession()` stops the controller; `validateLiveReplySpeak()` returns success immediately when the session is no longer live.
- `app/owl-chat.js`: `submit()` awaits the chat response and then calls `speak(..., { liveDispatchTurnId })`; `speak()` skips validation once `isLiveSession()` is false, then performs `stopSpeaking()` and starts TTS.
- `app/voice-live-runtime.js` contains the matching generated bridge logic.
- READY reports 30/30 focused voice-live bind/parity checks and a pre-existing site/multipage failure; those results were not independently rerun. No live/runtime behavior was tested.

## Bounded next task for K

Keep a terminal cancelled outcome for each dispatched live turn through explicit Stop/release, permission error, hidden/pagehide teardown, and late response settlement. Reject a cancelled live reply before any `stopSpeaking()` or TTS side effect, even after the controller is off; do not turn a cancelled reply into an ordinary audible reply when clearing active-session state. Add fake production-order regressions for pending dispatch → Stop and pending dispatch → teardown → late reply, asserting that no player/TTS starts and the session remains off. Preserve the active-session stale interleavings, regenerate and parity-check the runtime, then submit a clean READY at the exact HEAD. No provider/runtime/restart/deploy/main.
