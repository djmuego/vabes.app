# OWNER-CMD-1 - review 7 (Lane-S, STRONG, short form vs review 6)

Head: `cursor/OWNER-CMD-1` `4036466471185400bd5266e9b4c0121e1495e7e5`; previous reviewed head `45c09b6`; base `5f97c9c01271607285f67fd26a45d0251ef41116`. Worktree `.worktrees/_review-B`, detached at the exact head (`git rev-parse HEAD` checked).

Delta over `45c09b6`: five files - `app/index.html` (generated `resolvePlanningVoiceTurn` + a page copy of `peekPlanningVoiceTurn`), `app/lib/planning-owl-chat-request.mjs` (+ test), `tools/build-planning-owl-request.mjs`, `app/lib/owner-command-planning-via-index.test.mjs`.

## Scope table

| Scope item | Result |
|---|---|
| 1-4, 6 (router, current message only, answers, confirmation, off switch) | Unchanged since review 6; router + owl-brain tests pass. |
| 5 voice journal source | Met: the resolver no longer calls `captureChatsVoiceTurn`; it reads `CHATS_VOICE_TURN` (`app/index.html:25383-25390`, generator `tools/build-planning-owl-request.mjs:27-34`), so the ticket taken at `:25429` still equals `CHATS_VOICE_TURN` for `speakChatsVoiceTurn` (`:24041-24045`). |
| B1 of review 6 (ticket overwritten) | **Closed in product.** Mutation M1 (resolver back to `captureChatsVoiceTurn`) is caught by tests 4 and 5. |
| B2 of review 6 / B5 of review 5 (file scope) | **Still open**: `app/index.html` is modified; `prompts/OWNER-CMD-1.en.md` says "No `app/index.html`"; no BOARD line, ruling or queue edit authorizes it (BOARD read to 08:28). |

## Tests run (own worktree, exact head, Node 24.20.0)

- Focused owner-command-planning-via-index + planning-owl-chat-request + owner-command-router + owl-brain: 51 / 51.
- Whole app suite in the machine slot (slot released): 1597 tests, 1593 pass, 0 fail, 4 skip = 0 net-new vs `probe-app-2200-fail.txt` (empty). Output `.tmp/audit/suite-ocmd7.txt` in the review worktree.
- Mutations in `app/index.html` (restored after each; worktree clean):
  - M1 resolver calls `captureChatsVoiceTurn` again: caught (tests 4, 5).
  - M2 drop `CHATS_VOICE_TURN.chat!==chat` (a ticket of another chat still marks `via:'voice'`): **survives** 5/5.
  - M3 drop `voiceRequestCall!==CHATS_VOICE_CALL` (a request outside the current call counts as voice): **survives** 5/5.

## Remaining defects (all of them)

**B1 - the two origin guards have no negative test.** The vm test (`owner-command-planning-via-index.test.mjs`, "preserves the voice ticket") only covers the matching chat and the matching call, and `peekPlanningVoiceTurn` has only the positive case (`planning-owl-chat-request.test.mjs:17`). Fix, test only: in the vm test add two probes - `CHATS_VOICE_TURN.chat` for another chat, and `voiceRequestCall` different from `CHATS_VOICE_CALL` - and assert `via === 'chat'`, `voice === false`; add the same two negatives to the `peekPlanningVoiceTurn` test. M2 and M3 must then fail. Note: the vm helper stubs `captureChatsVoiceTurn`/`speakChatsVoiceTurn` as copies (they match the page code at `:24032-24045`); acceptable, but a source assertion that the copies still match would be stronger - optional.

**B2 (open since review 5) - `app/index.html` is outside the authorized scope.** Needs the architect's explicit authorization in the task file and queue row O1, or the voice-origin attribution split off. The architect decides; the loop does not.

Minor, not blocking: `peekPlanningVoiceTurn` is unused in the page (the generated resolver inlines the same logic) - dead code in both the page block and the module; either use it from the resolver or drop it.

VERDICT: NO-GO at `4036466471185400bd5266e9b4c0121e1495e7e5` - product B1 of review 6 closed; B1 guards untested (M2, M3 survive); B2 index.html scope still unauthorized.
