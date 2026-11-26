# State — Cursor-D (W204, 2026-11-17)

Now: W204 READY on branch `cursor/W204-STACKED-SPLIT`; await cross-review (Cursor-A or Cursor-B).
Done: port stacked workspace split from `.tmp/audit/pre-rc-aud-4-index-drift.html` onto base `1e7ab83…` in worktree `.worktrees/cursor-W204-STACKED-SPLIT`; guard tests added.

## W204 — STACKED-SPLIT
- HEAD `3e03740` (run `git -C .worktrees/cursor-W204-STACKED-SPLIT rev-parse HEAD` to confirm)
- Base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`
- Worktree: `.worktrees/cursor-W204-STACKED-SPLIT`
- Files: `app/index.html` (CSS in `vabes-chats-owner-ux-1109` + inline script after `VABES_CHATS_HUB_END`), `app/lib/chats-workspace-stacked-split.test.mjs`
- Left out of port: W203 `.shell` rule (already on base); all unrelated drift in backup vs `1e7ab83`

## Merge notes for rc-aud-5+
- CSS: `@media(max-width:980px)` column split, `--workspace-pane-height`, divider `row-resize`; removed mobile `display:none` on divider; added cursor override block.
- JS: `chatsSplitStacked`, `setChatsWorkspaceHeight` (18–92%, `chats.workspace.height`), `beginChatsWorkspacePaneDrag`, stacked ArrowUp/Down/Home/End; restore height on `renderChatsPage`.
- Overlap risk: same region as AUD-11A / AUD-21-P1 in `vabes-chats-owner-ux-1109` — none on this base at time of port.

## Tests (Node 24.20.0)
- Before (control): `probe-app-0118-fail.txt` empty @ `c256383` / rc-aud-4 suite 1568 pass
- After: app 1572 pass / 0 fail / 4 skip (+4 `chats-workspace-stacked-split.test.mjs`)
- Focused: stacked-split 4/4, chats-dock-reserve 2/2, index-main-script-parse 1/1, chats-hub + PPL embed parity 2/2

## For reviewer
- Diff scope: `git diff 1e7ab83..HEAD -- app/index.html app/lib/chats-workspace-stacked-split.test.mjs`
- No generators run; `VABES_CHATS_HUB` embed untouched.