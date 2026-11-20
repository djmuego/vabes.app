# N09 VABES-BROWSER-VERIFY-1119 — review of 97669ae (Lane-S, short form)

Head `97669ae9a9e3d8efa3a55dd016d6a180078a50c1` (checked out in `.worktrees/_review-B`, `git rev-parse HEAD` confirmed), parent `dfd4890` (Lane-C GO). Scope: the two P2 findings of the Codex browser acceptance (`.tmp/browser-acceptance-1120/report.en.md`).

| Scope item | Where | Result |
|---|---|---|
| P2-1 Back after HTTP redirect reopens the redirect target | `app/chats-browser-ui.js` navigate sets `awaitingFrameUrl = !fromHistory`; `observeFrame` replaces `history[index]` instead of pushing when the flag is set and the entry is last; flag cleared when observed URL equals the entry | closed in code; test "redirect final URL replaces the submitted history entry" (Back goes to `/first`) |
| P2-2 unsent draft labelled current page after blur | `updateStatus` has a draft branch (aria-label "Draft address…", notice "Current page: <url>"); `input` and `blur` call it; draft text is kept | closed; test "unsent address draft is not labelled current page after blur" |
| History navigation not affected | `fromHistory` path sets the flag to false | ok |

Residual (not blocking): the flag stays true after a submit to an opaque (cross-origin) page; a later observed readable URL on that tab replaces the entry instead of pushing. Harmless (entry is the unreadable one). The real-browser fixture rerun (Edge) is not run here (no GUI program); it stays owner/Codex-present.

## Tests (own worktree, Node 24.20.0, head 97669ae)

- Focused `lib/annotate-browser-ui.test.mjs`: 12 / 12 pass.
- App suite (machine slot): 1580 tests, 1576 pass, 0 fail, 4 skip = 0 net-new vs the empty control list.
- M1 (`awaitingFrameUrl = false` in navigate): caught by the redirect test (11 pass, 1 fail).
- M2 (draft branch disabled in `updateStatus`): caught by the draft test (11 pass, 1 fail).
- Mutations reverted (`git checkout`), worktree clean at 97669ae.

VERDICT: GO
