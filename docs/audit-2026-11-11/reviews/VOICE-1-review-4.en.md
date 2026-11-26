# VOICE-1 review 4 (Lane-C)

Head: cursor/VOICE-1 6b93644e9b5cfbad47acfd2324c88f2f305bae77
Base: 1edbbd3c58e3c13dd2262ca319577e9cd488f671
Short rework review against review 3.

## Range-diff

The six commits through aa8217e are unchanged. This head adds only 6b93644, which binds thinking-stop suppression to the request epoch and adds regression coverage.

## Scope table

| Scope item | Evidence | Result |
|---|---|---|
| 1. Voice barge-in, phrase matching, one synthesis cancel | app/lib/chats-voice-controller.mjs:39-48,262-313; app/lib/chats-voice-controller.test.mjs:223-254,323-343 | Done. Same recognition continues through interim then final input. Spoken-text and short-word guards work; all three required mutation checks were caught. |
| 2. Stop a wait without suppressing a later reply | app/lib/chats-voice-controller.mjs:213-249,281-288; app/lib/chats-voice-controller.test.mjs:255-321,345-377 | Done. Request A is silenced after stop while request B speaks when its reply resolves first; late A remains silent. |
| 3. Local recognizer partials and rate limit | app/lib/chats-local-recognition.mjs:124-152; app/lib/chats-local-recognition.test.mjs:92-166 | Done. Existing coverage passes for gated partial results and the 250 ms limit. |
| 4. Sphere touch, keyboard interruption, and hint | app/lib/chats-call-lobby.mjs:156-224; app/lib/chats-hub.mjs:578-595; app/index.html:24748-24776; app/lib/chats-call-lobby.test.mjs:195-281 | Done. Live voice acceptance remains owner-present. |
| 5. Voice/tap setting | app/index.html:29028; app/lib/chats-voice-barge-setting.test.mjs:38-107 | Partial. The product handler stores the value, but the new test installs a copied branch in a VM instead of dispatching through the page listener. Changing the real listener event from change to input still leaves this test green (2/2). |
| 6. Move, store, and restore the lobby | app/lib/chats-call-lobby.mjs:74-117,126-204; app/lib/chats-call-lobby.test.mjs:88-150,153-193 | Partial. The test stores bounded fractions, but its geometry is static and it does not assert applied placement. Removing the pointer-move style update still leaves the lobby tests green (12/12). |
| 7. Generated hub, exact page wiring, and parity | tools/build-chats-hub.mjs:43-75; app/index.html:1611-1614,21478-21512; app/lib/chats-hub-embed-parity.test.mjs; app/lib/chats-browser-embed-parity.test.mjs; app/lib/index-main-script-parse.test.mjs | Done. Both parity tests and the page parser pass. |

## Checks

- Focused controller, recognition, lobby, setting, integration, parity, and inline-script parser tests: 55/55 pass.
- Required task mutations: removing the spoken-text checks failed the echo checks; ending recognition before the final result failed the same-recognition test; accepting a single short word failed the helper test. All mutations were reverted.
- Rework regression for request epochs passes. The bargeIn off test remains unchanged in this rework commit.
- Whole app suite on Node 24: 1625 tests, 1621 pass, 0 fail, 4 skip. The base control list probe-app-2200-fail.txt is empty; 0 net-new failures. Machine slot released.
- Range-diff and scope diff checked. Review worktree is clean at the named head after restoring all mutations.

## Blockers

1. **The settings behavior test bypasses the real event listener.** The test checks that a copied string is present in app/index.html, then registers that copied branch itself on a mock change listener. It does not execute the page listener at app/index.html:29028. A change-to-input mutation of the real listener passes the test. Exercise the production handler through a real change dispatch (or a shared extracted handler), and assert persisted value plus the controller's tap mode.
2. **The drag test does not prove the widget moves.** Its getBoundingClientRect fixture never reflects style updates, and it checks only that stored fractions are within bounds and returned during refresh. Removing applyCallLobbyPositionStyle from pointermove passes all 12 lobby tests. Make the fixture reflect applied position and assert the expected position after drag and after layout restore.

## VERDICT

VERDICT: NO-GO at 6b93644e9b5cfbad47acfd2324c88f2f305bae77 — blockers 1-2 remain; request-epoch race is closed and the required task mutations are caught.