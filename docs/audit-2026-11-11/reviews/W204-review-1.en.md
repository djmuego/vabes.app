# W204 review 1 — Lane-S

Head: `3e0374033ed8ce6e194595b62cb60a4187faaa0b` (`cursor/W204-STACKED-SPLIT`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Reviewer worktree `.worktrees\_review-B`, HEAD verified with `git rev-parse` before the tests.

## Scope table (ruling 18)

| Scope item | Where | Result |
|---|---|---|
| 1. Port of the owner's version: same behaviour, storage key `chats.workspace.height`, limits 18–92 | `app/index.html` CSS L1886, L2016; script L24486–24570, L24757 | OK. JS hunks are line-for-line identical to `.tmp\audit\pre-rc-aud-4-index-drift.html` (checked with `git diff --no-index` of c256383 vs the drift file). The `.shell` W203 line is not touched. |
| 2. `app/index.html` by exact replacement, no generator | diff touches only the owner-ux style block and the inline script after `VABES_CHATS_HUB_END`; both parity tests green | OK |
| 3a. Stylesheet guard | `chats-workspace-stacked-split.test.mjs:21` | OK |
| 3b. `vm` test: clamp 18–92, key, aria orientation | test L77, L86 | OK |
| 3b. `vm` test: **ArrowUp/ArrowDown by 4, Home/End to 18/92** | test L96 | **Not met** — source regex only (BLOCKER 1) |
| 3c. index-parse, both parity tests, whole suite | run | OK |

## Tests (own worktree, at the head above)

- Whole app suite, `cd app; node --test --test-reporter=tap`, Node 24.20.0: 1576 tests, 1572 pass, 0 fail, 4 skip. 0 net-new vs control (no failure). TAP: `.worktrees\_review-B\.tmp\w204-suite.tap`.
- Focused `chats-workspace-stacked-split.test.mjs`: 4/4.

## Mutation check (strong form for the keyboard rule)

In `app/index.html` the stacked ArrowUp step `current+(event.key==='ArrowUp'?4:-4)` was changed to `?9:-4`. The focused test still passed 4/4 (mutation survives; restored with `git checkout`). Reason: `/ArrowUp.*?4:-4/s` is satisfied by the later ArrowLeft expression, and nothing exercises the keydown handler or the sign for ArrowDown.

## BLOCKER 1 — keyboard behaviour is not tested

The task requires a `vm` test of: ArrowUp and ArrowDown change the height by 4, Home and End go to 18 and 92. The last test only greps the source. Fix: in the `vm` context provide `document = { addEventListener(type, fn){ handlers[type] = fn; } }`, extend the sliced source to include the `keydown` listener (slice to `function renderChatsContext(`), then call `handlers.keydown({target:{closest:()=>divider}, key, preventDefault(){}})` with the split stacked and assert: start 40 → ArrowUp 44, ArrowDown 36, Home 18, End 92; and side by side ArrowLeft/ArrowRight/Home/End still give 28/72 limits and ±4. Re-run the `?9:-4` mutation: the new test must fail.

## Notes (not blockers)

- Same cascade as in the owner's version: the new column-mode `flex:0 0 10px` and `::after{inset:4px 18%}` at L1886 are overridden by the later base divider rules (`flex:0 0 7px`, `inset:0 3px`, L2013–2014), so the stacked divider is a 7 px bar, not the thin line the author wrote. Behaviour is unchanged from what the owner saw; left as is, for the owner's smoke.
- Drag from the tab strip (top 16 px) and the `>=92` full-screen jump are not covered by a test; they are identical to the owner's code, so not required by the scope.
- `_review-B` holds an untracked `.tmp-annotate-suite.tap` from an earlier run; not part of the head.

VERDICT: NO-GO — BLOCKER 1 (write the keydown `vm` test above; the code itself is a faithful port and needs no change).
