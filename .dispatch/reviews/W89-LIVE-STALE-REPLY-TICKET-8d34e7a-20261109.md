# Review: W89-LIVE-STALE-REPLY-TICKET

- Reviewed: 2026-11-09T05:36:10Z / 2026-11-09T12:36:10+07:00
- Candidate: cursor/W89-LIVE-LIFECYCLE-r4
- READY SHA: 8d34e7a5240b0dff44b99667eb6a223b990ce39c
- Verified worktree: D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4
- Verdict: NO-GO, source-only
- Runtime, browser, microphone, and provider behavior remain unverified.

## Evidence

The exact worktree HEAD is 8d34e7a5240b0dff44b99667eb6a223b990ce39c, the branch is cursor/W89-LIVE-LIFECYCLE-r4, and git status --short was empty. git show --check --oneline HEAD passed. READY reports 25/25 focused voice-live bind/controller/parity checks and a stale-capture mutation; those checks were not rerun during this read-only review.

## Reproducible defect

The live bridge opens the ticket at app/lib/voice-live-owl-chat-bind.mjs:133 and immediately calls deps.submit(finalText) at line 134. The actual submit() in app/owl-chat.js:145-150 calls stopSpeaking() synchronously before it reaches the awaited chat request. During an active live session, stopSpeaking() at line 176 calls abortAssistantPlayback(). The reviewed bridge's abortAssistantPlayback() at app/lib/voice-live-owl-chat-bind.mjs:240-248 clears both openReplyTicket and capturedPlaybackTurnId.

When the chat response later reaches speak(), captureReplyTurnForPlayback() at line 196 has no ticket to capture. assistantPlaybackStarted() and assistantPlaybackFinished() then reject the reply as no-pending-turn; the controller remains in thinking, so shouldAcceptUserTranscript() rejects the next turn. The changed fake submit callbacks call capture/playback directly and do not exercise the real submit() -> stopSpeaking() -> await api() path.

This blocks the claimed live reply-ticket behavior at the production call site. It is a source finding; no runtime or provider behavior is claimed.

## Next bounded task for K

Keep the existing W89 writer/claim and make the ticket belong to the specific dispatched request and its eventual reply. Ensure the request's initial stop of prior audio does not consume its newly created ticket; preserve invalidation on actual stop, interrupt, teardown, and stale response. Add a fake regression that follows the production order (onresult -> submit -> stopSpeaking -> delayed chat reply -> speak -> playback finish), proves the controller returns to listening, accepts the next turn, and rejects a reply made stale by a later turn/stop. Regenerate the embedded runtime from the source module and retain focused parity/order checks. Submit a clean READY with the full SHA matching HEAD. No provider call, live microphone test, runtime activation, restart, deploy, or main operation.
