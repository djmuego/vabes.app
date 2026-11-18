# W89-LIVE-DEFERRED-CANCEL-TEST-FIX — review

- Reviewed: 2026-11-10T14:31:24+07:00 (2026-11-10T07:31:24Z)
- Candidate: cb893ca8f9138eabc8a835eb7fa0ae797f779037
- Branch: cursor/W89-LIVE-LIFECYCLE-r4
- Worktree: D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4
- Verdict: NO-GO
- Runtime status: source-only; runtime/served UI unverified.

## Evidence

The exact READY HEAD matches the branch tip, the worktree is clean, and git diff --check passes. The reviewed task is the newest W89 READY recorded on BOARD. The 81 focused tests pass, but the current acceptance still fails in production call paths:

1. app/lib/owl-chat-speak-ownership.mjs:108-120: a delayed ended callback releases A resources, then calls shared talk(0) even when liveReplyStillValid() says A is stale. app/owl-chat.js:178 maps this to the shared owl animation, so late A can close B's mouth.
2. app/lib/owl-chat-speak-ownership.mjs:130-155: after await a.play() succeeds, the continuation enters talkLoop() without revalidating the dispatch or confirming that A still owns state.audio. talkLoop() cancels the shared state.talkRaf; its stale callback can then call talk(0). A late success can therefore cancel B's animation even though B owns playback.
3. The new A/Stop/B test waits for the dispatch ID and the focused bundle passes 81/81. However, the suite does not exercise a delayed A ended callback or a successful A play() settling after B takes ownership.

These paths violate the existing addendum's acceptance that delayed A callbacks cannot stop B animation or disturb B playback/turn ownership. No source was changed during this review.

## Next bounded task for K

K: after exact source-file claim checks, continue W89 using D:\project\vabes.app\plans\w89-live-tts-cancel-after-await-for-cursor.en.md. Scope shared mouth/RAF mutations to the current dispatch and captured Audio owner: stale A ended/play callbacks may release only A resources, never call talk(0), cancel B RAF, clear B audio, or complete B. Add production-helper fakes for A ended after B starts and A play resolves after Stop/B; assert B audio/animation/turn remain owned by B and A URL is released. Preserve current reply completion; regenerate runtime/embed and parity checks if needed; submit clean full-SHA READY. No provider, microphone, runtime, restart, deploy or main.

## Verification boundary

The review used static source inspection and existing offline fake tests only. It did not activate the runtime, use a provider or microphone, restart a process, deploy, or modify main.
