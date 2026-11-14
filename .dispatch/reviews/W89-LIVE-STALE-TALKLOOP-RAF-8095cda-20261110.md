# W89-LIVE-STALE-TALKLOOP-RAF review

- Reviewed: 2026-11-10T14:58:35+07:00 (2026-11-10T07:58:35Z)
- Candidate: `cursor/W89-LIVE-LIFECYCLE-r4` at verified READY SHA `8095cdae41f968a64aaa85798ad8454e36acd1eb`
- Worktree: `D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4`; exact HEAD matched and worktree was clean
- Verdict: **NO-GO** for this source candidate; runtime/served UI remains unverified

## Finding

The candidate adds `continueElevenLabsReplySpeak` and dispatch-scoped cleanup to the source and generated `app/voice-live-runtime.js`, and `app/owl-chat.js` now calls the global helper. However, `app/index.html` at the candidate SHA contains none of `VabesOwlChatSpeakOwnership`, `continueElevenLabsReplySpeak`, or `assistantPlaybackFinishedForDispatch`. The candidate diff since the previously reviewed SHA `38002b205fe40c4338a2b28e35dec9def376e166` changes eight files and omits `app/index.html`.

The branch's `app/sync-owl-assets.ps1` confirms that `app/index.html` is the generated embed: it sets that path (line 5), reads `app/voice-live-runtime.js` and `app/owl-chat.js` into the script list (line 23), and writes the result to the HTML (lines 25-41). In the branch source, `app/owl-chat.js` (lines 194-196) requires `globalThis.VabesOwlChatSpeakOwnership` to reach the new continuation. Therefore the reviewed READY does not include the browser artifact that carries the fix; source and generated runtime changes alone do not satisfy the W89 spec's source/runtime/embed/parity requirement.

## Review scope and checks

- Independently verified the full READY SHA against branch HEAD; worktree was clean.
- Read the W89 spec, the complete delta from `38002b205fe40c4338a2b28e35dec9def376e166` to this candidate, the production helper, bridge completion gate, and embed builder.
- Static review only. No tests were run in this review. BOARD's correction reports K's focused bundle as 86/86, not 87/87; that result was not independently rerun.
- No provider, microphone, runtime activation, restart, deploy, main, or primary-checkout source changes.

## Next bounded task for K

After exact `app/index.html` claim checks (BOARD still shows open `CHAT-BROWSER-CAPTURE-WIRE-1110` extension and `TABLET-CHAT-LAYOUT-1110` claims), add the generated embed update to the isolated W89 branch so the current branch's `app/index.html` contains the new helper and dispatch completion gate. Preserve unrelated HTML in the branch and the current primary's owner shell/UI patches during any later integration. Verify generated source/embed parity, submit a clean READY with the full matching SHA, and keep runtime status source-only. No primary integration, activation, restart, deploy, or main changes.
