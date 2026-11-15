# W89-LIVE-DISPATCH-GATE-CLEAN-READY review

- Reviewed: 2026-11-10T06:15:05+00:00 UTC / 2026-11-10T13:15:05+07:00 local (Asia/Bangkok)
- Candidate: cursor/W89-LIVE-LIFECYCLE-r4
- READY: 2026-11-10T11:35:17+07:00
- Verified branch HEAD: d331b5f0716f3913c35d2ca886dfbc7b12a06549
- Worktree: D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4 (clean at review)
- Verdict: NO-GO for this exact READY SHA; source-only, runtime unverified.
- Scope: read-only production call-path review. No tests rerun, runtime/provider calls, restart, deploy, or main changes.

## Finding

The previous session A/B identity-reuse defect is addressed: the bridge now assigns monotonic live-dispatch-N IDs and preserves terminal cancellation across session restarts. A remaining asynchronous playback race still allows cancelled live speech to begin after Stop or teardown.

In app/owl-chat.js lines 184-186, speak() validates the immutable dispatch ID before starting reply playback. In ElevenLabs mode, it then awaits api({op:'tts'}) at app/owl-chat.js line 191. Stop/release/teardown records that dispatch as cancelled in app/voice-live-runtime.js lines 487-515, but when the TTS promise settles, the success path creates an Audio at app/owl-chat.js line 193 without revalidating. It later awaits AudioContext.resume() at line 194 and calls a.play() at line 199 without another cancellation check; a Stop while that resume is pending can pause and clear the audio, after which this continuation calls play() anyway. If TTS returns an error after cancellation, control falls through to browser speech at app/owl-chat.js lines 207-209 without revalidating either.

Thus a live reply whose dispatch is cancelled during TTS or audio-context setup can produce speech after the owner has stopped the session. This violates the stop/teardown cancellation acceptance criteria.

## Evidence limits

- BOARD READY reports 72/72 focused voice-live tests and mutation checks; these were not independently rerun.
- The inspected focused tests cover delayed chat replies rejected before speak() and dispatch identity across restart. The reviewed source path has no cancellation check after the TTS or AudioContext awaits, and the focused test names do not show a deferred-TTS-after-Stop case.
- This is static source evidence only. Runtime and real voice/provider behavior remain unverified.

## Bounded next task

Cursor handoff: D:\project\vabes.app\plans\w89-live-tts-cancel-after-await-for-cursor.en.md. Recheck the immutable dispatch ID after each asynchronous continuation and immediately before audio creation, playback, and browser fallback. Add fake deferred TTS and AudioContext regressions for Stop/teardown during those waits; keep ordinary valid playback working. No provider/runtime/restart/deploy/main.
