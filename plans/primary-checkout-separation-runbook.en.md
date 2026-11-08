# PRIMARY-CHECKOUT-SEPARATION - runbook (P0, needs the owner's GO, executor is NOT K)

Written 2026-11-02 23:3x +07 by the chief architect. Executor: the owner's Codex desktop app or lane C with explicit owner GO. K must not run this.

## Problem
`D:\project\vabes.app` is at once (a) the live runtime root (the running app and the board are served from it), (b) the holder of live coordination state (BOARD.md, .dispatch/**, lane configs, Obsidian notes) and (c) a git working tree that lane K switches between branches (ROOT-INTEG tasks). Every `git stash` or `checkout` there silently reverts tracked state files. Evidence: reflog 2026-11-02 shows K checkouts at 05:41, 05:44, 22:31, 22:38, 22:44, 22:51, 23:00, 23:20; six stashes (below), none popped.

## Pinned evidence (do not drop)
199273b936a7288455a811318539649548946f42 k-sphere-trial-unclaimed (05:21)
72f35e843a9ffed8f473d950af6b4f90c255c821 k-temp-embed-format (05:52)
fa869a305e18b1e893763b5f75f9d812c717eb79 k-temp-card-ports-wip (06:38)
9bd0cbfd834bd40423dba82db222747c42075e25 unclaimed sphere WIP (06:47)
0de17c04105181de144bb13cdd791ed7f66a9020 revert-incident-wip (23:08)
e74919aff9cd224c299d4ae3af8f77db692035bb k-dispatch (23:19:57) - contains the 2026-11-02 BOARD tail and the Obsidian/.dispatch edits (already restored byte-exact by the architect; rescue copies in `.tmp\stash-e74919af-rescue\`).

## Steps (PowerShell, in D:\project\vabes.app)
0. Preconditions: lane K stopped from the board (STOP file) and its process gone; `git status` shows no merge/cherry-pick in progress (MERGE_MSG / AUTO_MERGE present now: let K finish or abort that operation in its own worktree first); save `git stash list > .tmp\stash-list-20261102.txt`.
1. Pin the evidence so `stash drop`/gc cannot remove it:
   `git branch backup/stash-k-dispatch-20261102 e74919aff9cd224c299d4ae3af8f77db692035bb` and the same for the other five (names backup/stash-1 ... backup/stash-5).
2. Put the primary on the runtime branch: `git switch loops-main` (after step 0). From now on the primary never changes branch.
3. Take runtime state out of git: `git rm --cached BOARD.md .dispatch/OWNER-ANSWERS.md .dispatch/QUESTIONS.md .dispatch/review-queue.json .dispatch/status.json .dispatch/runtime-task-index.json .dispatch/heartbeat-vabes-state.json tools/codex-loop/config.json tools/cursor-loop/config.json tools/codex-loop/.tmp-config.bak tools/cursor-loop/.tmp-config.bak` (add the sonnet/hermes lane configs if tracked). Append the same paths to `.gitignore` under `# Runtime state - live, never branch-specific`. Commit: `Separate live runtime state from source`. Files stay on disk.
4. Keep history without git switching: add a scheduled copy (hourly, 48 kept) of those files into `D:\project\vabes.app\.tmp\state-snapshots\` (and to the Z: backup if reachable). STATE-GUARD (separate task) heals append-only files on top of that.
5. K workflow from now on: `git worktree add .worktrees\cursor-<ID> -b cursor/<ID> loops-main`; ROOT-INTEG in `.worktrees\root-integ`; reviewed GO branches reach loops-main through the release step (`git merge --ff-only`) executed by C or the architect when `git status --porcelain` shows nothing that the merge touches. No stash.
6. Verify: `git status --short` lists none of the runtime files; create a throwaway worktree, switch branches there, confirm the primary files are untouched; the board shows no STATE-GUARD alert for 30 minutes.
7. Rollback: `git add -f <paths>` and remove the `.gitignore` block; evidence branches stay.

## Owner decision needed
One word: GO / NO. Effect: changes where state lives and how K integrates; no data is deleted; reversible by step 7.
