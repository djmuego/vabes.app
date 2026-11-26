# Review N18 — CHAT-SOUNDS-ROUTE-AUDIT-1120 at 828b673 (Lane-S)

Head `828b673fabd54538f5cff287a99c70d0405c4772` on `codex/chat-sounds-1119`, base `b94a21a35458589a178262cd924cf6e8a9ca4b9b`. Reviewer worktree `.worktrees\_review-B`, Node 24.20.0.

| Scope item | Where | Result |
|---|---|---|
| Observer validates snapshot time/count | `app/lib/chat-release-sound-source.mjs:8-14` | OK |
| Stale packet refused | `chat-release-sound-source.mjs:16` | OK, mutation caught |
| First snapshot per day silent, high-water per day | `chat-release-sound-source.mjs:18-26` | OK, 2 mutations caught |
| Source defect reproduced, then guarded | `app/lib/chat-sound-route-proof.test.mjs` tests 7-8 | OK; test 7 records the unguarded false positive on purpose |
| Route/channel/dialog change, remount, retry, mute/zero/hidden, native handover | same file tests 1-6, 9 | OK |
| Fixture changes are test-only | `app/lib/fixtures/chat-sound-hook-proof.mjs` | OK |
| Production wiring | none: observer is isolated, not imported by `owl-dashboard.js` | Matches the evidence ("seam for the page owner") |

## Tests (own worktree, head checked out, `git rev-parse HEAD` = 828b673)
- New file: 11/11 pass.
- Whole app suite in the machine slot: 1608 tests, 1604 pass, 0 fail, 4 skip. Control list empty, so 0 net-new.

## Mutations (reverted)
1. Remove stale-snapshot guard: 1 fail. 2. Remove high-water check: 3 fail. 3. Remove silent baseline seed: 3 fail. 4. Remove count validation: 1 fail. All caught.

## Notes (not blockers)
- The guarantee holds only once the page owner wires the observer once per page, before mute/hidden/native branches; that is outside this head. The wiring and the owner's audio acceptance stay owner-present.
- A legitimate same-day counter reset stays silent until a source epoch exists (documented in the evidence).

VERDICT: GO at 828b673fabd54538f5cff287a99c70d0405c4772
