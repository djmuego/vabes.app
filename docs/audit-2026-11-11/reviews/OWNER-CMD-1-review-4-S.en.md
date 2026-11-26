# OWNER-CMD-1 — review 4 (Lane-S, STRONG, short form vs review 3)

Head `cursor/OWNER-CMD-1` `9b7251681d947a8d2bec3591414da153f44ad971`; base `5f97c9c01271607285f67fd26a45d0251ef41116`; reviewed in `.worktrees/_review-B` (HEAD verified). Diff vs `206b095`: `owl-brain.mjs` (+1 clear call), `owner-command-router.mjs` (`clearOwnerCommandPending`), `index.html` (one request line), `owl-brain.test.mjs` (+4 tests).

| Review-3 blocker | Result | Evidence |
|---|---|---|
| B1 stale pending after explicit forward | Closed | `app/owl-brain.mjs:762`, `app/lib/owner-command-router.mjs:241-244`; test `owl-brain.test.mjs` "explicit forward clears pending"; mutation removing the call -> 1 fail |
| B2 voice journaled as chat | Brain side closed, page side untested | `app/owl-brain.mjs:779`; `app/index.html:25445` (`via:voiceTurn?'voice':'chat',voice:!!voiceTurn`, `voiceTurn` defined at :25410 in the same function); brain test passes `via` by hand; mutation `source:'chat'` -> 1 fail |
| B3 off switch | Closed | test "off: cycle command offers no confirmation"; mutation dropping the gate at :767 -> 1 fail |
| B4 passport-only text | Closed (structurally) | passport is loaded at `owl-brain.mjs:849`, after the owner-command block (:767-780), so it cannot reach the router; test asserts no pending and no callback. A passport-parsing mutation could not be built meaningfully |

Tests (Node 24.20.0): focused owl-brain + router 41/41; whole app suite 1590 tests / 1586 pass / 0 fail / 4 skip, machine slot used; control list empty = 0 net-new.

## Mutation on the page (STRONG)

M4: remove `,via:voiceTurn?'voice':'chat',voice:!!voiceTurn` from the `/api/owl` body in `app/index.html`. Result: owl-brain, router, `chats-*` and `*index*` tests, 199/199 still pass. Restored; worktree clean.

## Blocker

**B1 — the page origin marker has no test.** Review 3 B2 asked to pass the call origin through the request and test it; only the server half is tested, with a hand-written `via`. Removing the marker from `index.html` returns to the old bug (voice journaled as chat) with every test green. Add one static/page test (as other `app/lib/*.test.mjs` read `index.html`) asserting that the planning chat request in `submitProjectPlanningMessage` carries `via` and `voice` from `voiceTurn`; the mutation above must fail it. Test-only; no product change.

VERDICT: NO-GO at `9b7251681d947a8d2bec3591414da153f44ad971` — one test-only blocker (B1); product code is right, suite 0 net-new.
