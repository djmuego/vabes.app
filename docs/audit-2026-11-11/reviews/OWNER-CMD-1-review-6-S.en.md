# OWNER-CMD-1 - review 6 (Lane-S, STRONG, short form vs review 5)

Head: `cursor/OWNER-CMD-1` `45c09b60c9a2632a0e1db79337c99e90bd96400b`; previous reviewed head `6999a7b`; base `5f97c9c01271607285f67fd26a45d0251ef41116`. Worktree `.worktrees/_review-B`, detached at the exact head.

The delta over `6999a7b` is five files: the page edit in `app/index.html` (generated block plus one line in `submitProjectPlanningMessage`), `app/lib/planning-owl-chat-request.mjs` (new `applyPlanningOwlChatCallOrigin`), the generator `tools/build-planning-owl-request.mjs`, and two tests.

## Scope table

| Scope item | Result |
|---|---|
| 1-4, 6 (router, current message only, answers, confirmation, off switch) | Unchanged since review 5 (router + owl-brain tests pass). |
| 5 voice journal source | **Not met safely**: B1 below. Page edit at `app/index.html:25298-25312`, `25369-25376`, `25378-25382`, `25464`. |
| B5 of review 5 (file scope) | **Still open**: `app/index.html` is still modified; `prompts/OWNER-CMD-1.en.md` says "No `app/index.html`" and no BOARD line or queue edit authorizes it (BOARD checked to the end). Moving the edit into the generated block does not change the scope rule. |

## Tests run (own worktree, exact head, Node 24.20.0)

- Focused owner-command-planning-via-index + planning-owl-chat-request + owner-command-router + owl-brain: 48 / 48.
- Whole app suite in the machine slot: 1594 tests, 1590 pass, 0 fail, 4 skip = 0 net-new vs `probe-app-2200-fail.txt` (empty). Slot released.

## Blockers

**B1 - the second `captureChatsVoiceTurn` call invalidates the voice ticket, so the spoken answer is lost in a call.** `captureChatsVoiceTurn` (`app/index.html:24033-24039`) assigns a new frozen object to `CHATS_VOICE_TURN` on every call. `submitProjectPlanningMessage` takes its ticket first (`:25429`, `voiceTurn`) and later passes it to `speakChatsVoiceTurn(voiceTurn, text)` (`:25473`, `:25490`), which returns false unless `ticket === CHATS_VOICE_TURN` (`:24041-24045`). The new `resolvePlanningVoiceTurn` (`:25369-25376`), run inside `requestPlanningOwlChat`, calls `captureChatsVoiceTurn` again, replaces `CHATS_VOICE_TURN` with a different object, and the first ticket no longer matches. In a call every architect and local reply would then be shown but not spoken - the opposite of the task's goal ("answer starts within two seconds", acceptance 1). The one-line page edit of `6999a7b` did not have this defect (it reused the existing `voiceTurn`).

Why the tests did not see it: `owner-command-planning-via-index.test.mjs` only string-matches the generated block and runs `applyPlanningOwlChatCallOrigin` with a stub resolver; nothing executes the page functions, so the 48/48 and the suite are green with the defect present.

Fix: the resolver must not create a ticket. Either (a) read-only - derive `via/voice` from the existing state without assigning `CHATS_VOICE_TURN` (for example `voiceRequestCall&&voiceRequestCall===CHATS_VOICE_CALL&&CHATS_VOICE_TURN` truthy and its `chat` matching `chatsVoiceChatIdentity(key,threadId)`), or (b) go back to passing `voiceTurn` from the single call site. Add a test that executes the real `captureChatsVoiceTurn` + `speakChatsVoiceTurn` + the request path (vm, as in the VOICE-1 listener test) and asserts `speak` is called once with the reply after the request.

**B2 (B5 of review 5, open) - `app/index.html` is outside the authorized scope.** Needs the architect's explicit authorization in the task file and queue row O1 (then re-review the exact diff, with B1 closed), or the voice-origin attribution split off from this task. The architect decides; the loop does not.

VERDICT: NO-GO at `45c09b60c9a2632a0e1db79337c99e90bd96400b` - B1 spoken reply lost in a call (ticket overwritten by a second capture); B2 index.html scope still unauthorized.
