# VOICE-1 review 5 (Lane-S)

Head: cursor/VOICE-1 d7b57bdf7077f498527b1e6d57a6accc7d736dcf
Base: 1edbbd3c58e3c13dd2262ca319577e9cd488f671
Short rework review against review 4 (Lane-C, blockers B1-B2). Reviewed in .worktrees/_review-B at the named head (rev-parse checked).

## Range-diff

Only d7b57bd is new over 6b93644; it touches two test files (app/lib/chats-call-lobby.test.mjs, app/lib/chats-voice-barge-setting.test.mjs). No product file changed.

## Blockers of review 4

| Blocker | Evidence | Result |
|---|---|---|
| B1 settings test bypassed the real listener | app/lib/chats-voice-barge-setting.test.mjs:13-20,47-113 extracts the production listener text from app/index.html:29028 and runs it in a vm, then dispatches a change event; asserts persisted value and controller tap mode | Closed. Mutation: listener event `change` -> `input` in index.html: test 2 fails (1 fail). |
| B2 drag test did not prove the widget moves | app/lib/chats-call-lobby.test.mjs:92-170: the fixture rect now follows applied style; asserts left/top after pointermove (180/230) and after layout restore | Closed. Mutation: pointermove style update (chats-call-lobby.mjs:181) removed: lobby test 6 fails (1 fail). |

## Checks

- Focused (barge setting, lobby, controller, recognition, both embed parity, main-script parse): 44/44 pass.
- Both mutations reverted; worktree clean at the named head.
- Whole app suite on Node 24 in the machine slot (released): 1625 tests, 1621 pass, 0 fail, 4 skip; control list of the base is empty, 0 net-new.
- Scope items 1-4 and 7 of review 4 were Done and untouched by this commit.

## Blockers

None.

## VERDICT

VERDICT: GO at d7b57bdf7077f498527b1e6d57a6accc7d736dcf. Owner-present: live voice interruption and lobby drag in a real call.
