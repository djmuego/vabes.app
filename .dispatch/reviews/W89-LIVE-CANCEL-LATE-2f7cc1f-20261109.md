# W89-LIVE-CANCEL-LATE review

Reviewed: 2026-11-09T13:28:07+07:00 (2026-11-09T06:28:07Z)
Candidate: `cursor/W89-LIVE-LIFECYCLE-r4`
Verified READY SHA and branch HEAD: `2f7cc1faee0225ca0c1faeb53c270208ada31478`
Worktree: `D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4` (clean)
Verdict: **NO-GO**

## Evidence

- `git rev-parse HEAD` matched the full READY SHA; `git status --porcelain=v1` was empty; `git show --check` passed.
- The commit changes only `app/lib/voice-live-owl-chat-bind.mjs`, its focused test, `app/owl-chat.js`, and generated `app/voice-live-runtime.js`.
- READY reports 33/33 focused voice-live bind/controller/parity checks; not independently rerun. This was a static source review only. No runtime, provider, restart, deploy, or main actions.

## Finding

A late reply from a cancelled live session can be accepted after the owner starts a new live session and begins its first turn. `clearLiveUiSession()` marks the old turn cancelled, then clears `supersededReplyTurns` and resets its live-turn references (`app/lib/voice-live-owl-chat-bind.mjs:59-74`). `startLiveConversation()` clears `cancelledDispatchTurns` (`:202-205`), while `createVoiceLiveController.startConversation()` resets `turnSeq` to zero and `beginOwnerTurn()` generates `turn-1` again (`app/lib/voice-live-controller.mjs:65-94`). If the old request was also `turn-1`, its delayed reply arrives after the new session's first turn, `validateLiveReplySpeak()` sees an active `turn-1` not in either rejection set and returns `{ ok: true }` (`app/lib/voice-live-owl-chat-bind.mjs:121-137`). `speak()` then reaches `stopSpeaking()` and TTS (`app/owl-chat.js:180-190`). This defeats the terminal cancellation added by this candidate and can interrupt the new session's valid playback.

## Next bounded task for K

Keep dispatch identity unique across live-session restarts, or otherwise retain terminal cancellation for every unresolved request until it settles. Add a fake interleaving regression: session A dispatches turn 1; Stop/release; session B starts and dispatches its turn 1; settle A while B is active/speaking. A must be rejected before `stopSpeaking` or TTS and must leave B's playback/session state intact; B's own reply must still pass. Retain the existing off-after-Stop and teardown regressions, regenerate the runtime artifact and parity-check it, then submit a clean READY with exact full HEAD. Fake sessions only; no provider/runtime/restart/deploy/main.
