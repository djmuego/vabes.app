# W204 — on a narrow screen the chat and the workspace window are stacked, with a divider that moves up and down

Priority: P1 · Owner's wish of 2026-11-16, built by him with chat 4 directly in the live folder at 01:26 and overwritten at the apply of `rc-aud-4` (rulings 69 and 70 of `..\night-1115\RULINGS.en.md`) · Global rules: `00-README.en.md`

## Where the owner's version is

The only copy: `D:\project\vabes.app\.tmp\audit\pre-rc-aud-4-index-drift.html`. Its difference from the base it was made on:

```
git -C <your worktree> show c256383e295113b6a5f86ca2c055bd56c14e1866:app/index.html > .tmp\w204-base-index.html
git diff --no-index --ignore-cr-at-eol .tmp\w204-base-index.html D:\project\vabes.app\.tmp\audit\pre-rc-aud-4-index-drift.html
```

68 lines added and 19 removed, in two places, both outside the generated blocks:

- `<style id="vabes-chats-owner-ux-1109">`: below 980 px the split becomes a column — the dialogue on top (`flex: 1 1 0; min-height: 96px`), the workspace below at `var(--workspace-pane-height)`; the divider, hidden there until now (`display: none`), is shown with `cursor: row-resize`.
- The script right after `<!-- VABES_CHATS_HUB_END -->`: `chatsSplitStacked`, `syncChatsWorkspaceDividerAria`, `setChatsWorkspaceHeight` (18–92 %, stored as `chats.workspace.height`), `beginChatsWorkspacePaneDrag` (drag the divider, or the top 16 px of the workspace tab strip), arrow keys up and down when stacked, Home and End to the limits, the height restored on load.

The `.shell` rule in the same diff is W203 and is already live with `rc-aud-4`: leave it out.

## Scope

1. Port the owner's version onto your base: the same behaviour, storage key and limits. Where a task of `rc-aud-4` changed the same lines (AUD-11A, AUD-21-P1, W203), keep both meanings and name each place in the report.
2. `app/index.html` by exact replacement only; no generator is run.
3. Tests:
   - a guard test on the stylesheet text: below 980 px the chats split is a column and its divider is shown with `row-resize`;
   - a test that loads the new functions from the inline script into a `vm` context, the way the existing tests of that script do: height clamped to 18–92; the stored key; `aria-orientation` horizontal when stacked and vertical side by side; ArrowUp and ArrowDown change the height by 4; Home and End go to 18 and 92;
   - `app/lib/index-main-script-parse.test.mjs`, both parity tests, the whole suite inside `app\` against the control list of your base.

## Base, branch, mode

IMPLEMENT. Base: the head that runs live, `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`, as long as the BASELINE after the smoke of `rc-aud-4` does not exist; after that, that baseline. Branch `cursor/W204-STACKED-SPLIT`, in a worktree of your own — never in `D:\project\vabes.app`. READY by the command of ruling 54; reviewer Cursor-A or Cursor-B.

## Acceptance (owner-present after apply)

At phone width or in a narrow window: the workspace window sits under the chat; dragging the divider, or the top edge of the workspace tabs, changes its height; the height stays after a reload; dragged to the top, the workspace takes the whole pane; with the focus on the divider, the arrow keys up and down move it. On a wide screen nothing has changed, and the black band under the chat (W203) stays gone.

## Stop conditions

A task on your base changed the same functions so much that the port would need a rewrite: report the places and stop.
