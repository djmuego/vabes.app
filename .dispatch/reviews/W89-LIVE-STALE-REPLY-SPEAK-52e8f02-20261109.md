# W89-LIVE-STALE-REPLY-SPEAK review

Reviewed at: 2026-11-09 12:58:13 Asia/Bangkok / 2026-11-09 05:58:13 UTC

## Candidate

- READY task: `W89-LIVE-STALE-REPLY-SPEAK`
- Branch: `cursor/W89-LIVE-LIFECYCLE-r4`
- Verified HEAD: `52e8f028720af754a40de1109bfe9d7fec636f02`
- Worktree: exact HEAD; one post-READY whitespace-only edit in `app/index.html` was present and is outside this candidate's changed files.
- Scope: source review only. No tests were rerun; K reports 28/28 focused voice-live bind/parity checks. Runtime/provider behavior remains unverified.

## Verdict: NO-GO

In `app/owl-chat.js:179-187`, `speak()` calls `stopSpeaking()` at line 182 before it obtains the live bridge and calls `validateLiveReplySpeak()` at line 185. A stale reply therefore stops current audio before the guard rejects the reply. If a newer valid response is already speaking, an older delayed response can interrupt it and then return `false`.

The dispatch gate also reads a shared mutable `completingSubmitTurnId` (`app/lib/voice-live-owl-chat-bind.mjs:102-124`). With overlapping async submissions, an older response can reach the gate while that variable contains the newer turn's ID, causing the older response to be evaluated as the active turn. The added delayed-reply fixture resumes the old request after the newer `submit()` has returned; it does not cover the overlap where the newer submission remains pending.

These are production-path gaps: the focused tests call the bridge gate from the fake submit function and do not assert that a rejected `speak()` leaves a newer active player untouched or that each response carries its own immutable dispatch ID.

## Bounded next task for K

After an exact claim check, bind gate and playback capture to the immutable dispatch turn for that response. Reject stale replies before `stopSpeaking()` or other playback/wake side effects. Add offline interleaving regressions for (1) the stale response arriving while a newer submit remains pending, and (2) the stale response arriving while the newer answer is playing; rejection must not stop that valid playback. Preserve cancellation on stop, interrupt, and teardown, regenerate the runtime artifact and parity checks, then submit a clean newer READY at the exact HEAD.

No provider calls, runtime application, restart, deploy, or main integration was performed.