# AUD-08 part 2 — review 2 (Lane-S, STRONG, short form of a rework)

**Branch:** `cursor/AUD-08-r2` **Head:** `9656e3b0d1d6b4a1076dff0792d9c5568ed99b30` (rework by Lane-C)
**Base:** `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8` **Reviewed in:** `.worktrees\_review-B`, HEAD checked out and verified. **Reviewer:** Lane-S

## Review-1 blockers and fixes (ruling 18 table)

| Item | Result | file:line |
|---|---|---|
| BLOCKER 1 — no one-off patch/fix scripts on the branch | closed | `git diff 2ad990c..9656e3b --stat`: `tools/patch-aud-08-part2-index.mjs` and four `tools/fix-aud08-*.mjs` deleted; `git ls-files tools` shows none left |
| BLOCKER 2 — `opts` ReferenceError at the v2 call | closed | `app/index.html:25708` now `submitProjectPlanningMessageConv(key,bundle,{projectOnly})`; `outbound`/`display`/`key`/`threadId` are defined above it (L25703–25707) |
| FIX 1 — remove helpers | closed | as BLOCKER 1 |
| FIX 2 — test of the v2 call | closed | `app/lib/chats-aud08-rework.test.mjs` L22–46: evaluates the real `submitProjectPlanningMessage` extracted from `index.html` in `vm` with `serviceV2: true`, asserts one call with `(key, bundle, {"projectOnly":true})` |
| Legacy-markup equality (queue item 1) | closed | same file L48–102: renders 3 fixture messages (user/assistant with warning+forward+feedback+via/system) through `renderPlanningMessageBlockHTML` from the current `project-plan-launch.mjs` and from `git show 1e7ab83:…`, compares strings |

Every changed line of the send path read: `submitProjectPlanningMessage` changes are exactly one guard line (L25708) and one `hashchange` line (L25825); with the switch off the guard is false and the `/api/owl` flow is untouched. `renderChatsPage` (L24921): `messages` is `loadProjectPlanningMessages` as before when off; `bootChatsConvThread` returns at once when off (L-first line `if(!chatServiceV2Enabled())return`). The legacy block renderer `renderPlanningMessageBlockHTML` (`app/index.html:19829`, from `project-plan-launch.mjs`) is not in the diff; the new template lives only in the chats-hub embed and is used only by the conv path. Intended on-mode difference (named in READY): Markdown-rendered shared V2 rows.

## Tests (own worktree, head verified, Node 24.20.0, in the machine slot)

- Whole app suite `cd app; node --test --test-reporter=tap`: 1586 tests, **1582 pass / 0 fail / 4 skip** = control of `1e7ab83` (0 fail, 4 skips) → **0 net-new**. Embed parity, index-parse included.
- New file `chats-aud08-rework.test.mjs` 2/2.

## Mutation checks (own worktree, restored with `git checkout`)

| Mutation | Result |
|---|---|
| `{projectOnly}` → `opts` at L25708 | v2 test FAILS (caught) |
| v2 guard replaced by `if(false)` | v2 test FAILS (caught) |
| `{projectOnly}` → `{}` | v2 test FAILS (caught) |
| one class name changed in legacy `renderPlanningMessageBlockHTML` | legacy-markup test FAILS (caught) |

## Non-blocking notes

1. `submitProjectPlanningMessageConv(key,bundle,opts)` ignores `opts.projectOnly`, and the v2 branch runs before the `PLANNING_BUSY` check — fine while v2 is off by default; check in the owner's v2-on smoke (double send, project-only).
2. The legacy-markup test calls `git show 1e7ab83:…`; it needs the commit in the local repo (fine in the audit repo, would fail on a checkout without that history).
3. The head's subject is `WIP AUD-08 part 2 rework: …`; the integrator may want to merge, not squash, per ruling 67.
4. Owner-present smoke with `chat.serviceV2` on stays deferred, as in the READY line.

VERDICT: GO — `cursor/AUD-08-r2` `9656e3b0d1d6b4a1076dff0792d9c5568ed99b30`
