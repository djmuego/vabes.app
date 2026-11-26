# AUD-00 — Runtime and workbench separation, baseline, git guard

Priority: P0 · Block 0 · Findings: O-02, O-07, C-02 · Needs: owner GO for each step · Executor: Vabes architect or the owner's desktop agent. **Lane K must not run this task.**

## Status

Step 1 is **done** (2026-11-11 15:32 +07, owner GO): `baseline/primary-20261111-1532` = `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`, 4668 files, pushed to `origin`; HEAD, index and `git status` of the primary identical before and after; a probe worktree from it ran the focused tests green. The script used is `.tmp/audit/baseline.mjs` (reusable for a later baseline). Steps 2 and 3 are open.

## Context

`D:\project\vabes.app` is at once the live runtime root of the board, the home of coordination state (`BOARD.md`, `.dispatch/**`, Obsidian notes, lane configs) and a git working tree. HARD RULE 1 of `.dispatch/START-HERE.en.md` forbids branch operations there, and `plans/primary-checkout-separation-runbook.en.md` (2026-11-02) describes the separation, but it was not carried out. Evidence of 2026-11-11: the reflog of the primary shows three `checkout` operations, one `reset` and four commits between 12:00 and 12:26 +07; HEAD moved from `cursor/W89-LIVE-LIFECYCLE-r3` to `cursor/shell-chrome-unify-1111`; the count of dirty entries dropped from 2186 to 675, which means feature-branch commits swept in unrelated uncommitted work. The server reads `app/index.html` from disk on every request while its modules stay loaded from start-up, so a branch switch produces a page and a server from different versions. `main` and `loops-main` are stale since 2026-11-01 (HEAD is 95 commits ahead of `loops-main`).

## Goal

The code that the live board runs changes only by a deliberate, recorded promotion step, and every agent task has a known base commit that contains the live state.

## Scope

**Step 1 — Baseline (do first, safe, reversible).**
Create a snapshot commit of the complete current working tree of the primary without touching `HEAD`, the real index or any file: use a temporary index (`GIT_INDEX_FILE` under `.tmp\`), `git read-tree HEAD`, `git add -A` into that index, `git write-tree`, `git commit-tree -p HEAD`, then `git update-ref refs/heads/baseline/primary-<YYYYMMDD-HHMM> <commit>` and push that branch to `origin`. Exclude nothing that `.gitignore` does not already exclude. Record branch and SHA on BOARD: `BASELINE <branch> <sha> files=<n>`. This branch is the base for all AUD worktrees.

**Step 2 — Detect and prevent branch operations in the primary.**
1. Detection: extend the existing state guard so that the board raises one P0 alert (`PRIMARY-BRANCH-CHANGED`, with old and new branch) when the symbolic `HEAD` of the primary differs from the pinned runtime branch, and when `refs/stash` gains an entry. One alert per change, no repeats.
2. Prevention, per tool, each verified on the installed version:
   - Claude Code: a PreToolUse hook (project settings) that refuses `git stash|checkout|switch|reset|restore|clean|cherry-pick|merge|rebase|pull|am` when the command's working directory resolves to the primary root, and allows them inside `.worktrees\`.
   - Cursor Agent CLI and Codex CLI: the equivalent deny rule if the installed version supports command rules; otherwise a `.cursor/rules` entry and an `AGENTS.md` paragraph quoting HARD RULE 1, plus the detection alert as the safety net.
   - A git `reference-transaction` hook that rejects a change of the symbolic `HEAD` of the primary unless `VABES_ALLOW_PRIMARY_SWITCH=1` is set for that one command. Linked worktrees must be unaffected.
3. The owner works in Cursor too. Give the owner a one-click way to open a fresh worktree in Cursor instead of the primary (a small script under `launch\` that creates `.worktrees\owner-<name>` from the baseline and opens it).

**Step 3 — Decide where the live runtime runs (owner decision, then a separate slice).**
- Option A (runbook of 2026-11-02): the primary stays the runtime root, is pinned to one runtime branch and never switches; all work, including the owner's, happens in worktrees.
- Option B (recommended): the board runs from a dedicated runtime worktree `.runtime\live`, pinned at a reviewed commit. The primary becomes an ordinary workbench. Coordination state stays at its absolute paths in the primary but is taken out of git tracking (runbook step 3), so a branch switch cannot revert it. Promotion = fast-forward `.runtime\live` to a reviewed commit and restart through the restart gate; rollback = move it back one commit.

  Option B requires that the server separates "code root" (where `monitor.mjs` and the page live) from "state root" (`.dispatch`, `.tmp`, `BOARD.md`, lane folders). Introduce `VABES_STATE_ROOT`, default = today's behaviour, and list every place where state paths are derived from the code location. Implement only after AUD-04 (build id and restart gate) and after owner GO.

## Out of scope

Merging old branches; deleting worktrees, branches or stashes (the five stashes are evidence); updating `main`; changing lane runners; any change to another project.

## Mode

Step 1: IMPLEMENT after owner GO. Step 2: IMPLEMENT in a worktree, apply in an owner-present window. Step 3: PLAN_ONLY until the owner chooses A or B.

## Constraints

- Step 1 must leave `git status`, `HEAD`, the index and every file of the primary byte-identical. Verify with `git --no-optional-locks status --porcelain` before and after (same output) and with the mtime of `.git\index`.
- No stash, no checkout, no reset anywhere in this task.
- The hook must fail open for linked worktrees and must print a clear message naming HARD RULE 1.

## Acceptance (PASS)

1. A `baseline/primary-*` branch exists locally and on `origin`; `git ls-tree -r --name-only <branch> | measure` is at least the count of tracked plus untracked non-ignored files; BOARD has the BASELINE line.
2. `git worktree add .worktrees\_probe -b cursor/_probe <baseline>` yields a tree in which the focused tests of AUD-01 run; the probe worktree and branch are then removed.
3. A test switch of branch in the primary is refused by the hook; the same command in a worktree succeeds; with `VABES_ALLOW_PRIMARY_SWITCH=1` it is allowed.
4. Simulated HEAD change (in a throwaway clone used as fixture) raises exactly one `PRIMARY-BRANCH-CHANGED` alert.
5. Step 3: a written comparison of A and B with the list of state-path call sites, and the owner's decision recorded in `.business/Журнал решений (бизнес).md`.

## Evidence

Before/after `status --porcelain` hashes; baseline SHA and file count; hook test transcript; alert screenshot or log line.

## Deliverables

Baseline branch; hook and guard code with tests; `launch\open-worktree.ps1`; decision note for step 3; BOARD lines.

## Stop conditions

A merge, rebase or cherry-pick is in progress in the primary (`MERGE_HEAD`, `rebase-merge` present): stop and report. `git add -A` into the temporary index reports files larger than 50 MB that are not ignored: stop and list them instead of committing them.
