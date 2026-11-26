# OWNER-CMD-1 - review 8 (Lane-S, STRONG, short form vs review 7)

Head: `cursor/OWNER-CMD-1` `14d78ec499c363208e133a77c6a36423a5dbc212`; previous `4036466`; base `5f97c9c01271607285f67fd26a45d0251ef41116`. Worktree `.worktrees/_review-B`, detached at the exact head (`git rev-parse HEAD` checked). Node 24.20.0.

Delta over `4036466`: two test files only (`app/lib/owner-command-planning-via-index.test.mjs` +69, `app/lib/planning-owl-chat-request.test.mjs` +37). No product change.

## Scope table

| Item | Result |
|---|---|
| B1 of review 7: chat guard negative | Closed: `owner-command-planning-via-index.test.mjs` "does not treat another chat ticket as voice" (vm over the real generated block), and "peekPlanningVoiceTurn rejects ticket for another chat". |
| B1 of review 7: call guard negative | Closed: "does not treat voice outside the active call as voice" (vm) and "peekPlanningVoiceTurn rejects request outside the active call"; each asserts `via==='chat'`, `voice===false`. |
| Product (router, current message only, confirmation, off switch, passport) | Unchanged since review 7. |
| B2 (file scope `app/index.html`) | Still the architect's decision; not a defect of this head. |

## Tests (own worktree, exact head)

- Focused index + request + router + owl-brain: 55 / 55.
- Whole app suite in the machine slot (released): 1601 tests, 1597 pass, 0 fail, 4 skip = 0 net-new vs `probe-app-2200-fail.txt` (empty). Output `.tmp/audit/suite-ocmd8.txt`.
- Mutations in `app/index.html` (restored; worktree clean):
  - M2 drop `CHATS_VOICE_TURN.chat!==chat`: caught (1 fail).
  - M3 drop `voiceRequestCall!==CHATS_VOICE_CALL`: caught (1 fail).

## Remaining defects

None in the code or tests. Open for the architect only: B2, `app/index.html` is outside the task file's "No `app/index.html`" scope; authorize it in the task file and row O1 (the generated block, parity tests pass) before this head enters a candidate. Minor, not blocking: `peekPlanningVoiceTurn` is unused in the page (dead code in module and page block).

VERDICT: GO at `14d78ec499c363208e133a77c6a36423a5dbc212` - B1 closed, M2 and M3 caught, suite 0 net-new; entry into a candidate waits for the architect's ruling on the `app/index.html` scope.
