# INTEGRATE-next — build the next candidate from every reviewed branch, test it, apply it

Executor: one chat only (the integrator). Global rules: `00-README.en.md`. Apply mechanics and limits: section "Apply" of `REVIEWER.en.md`. Sign BOARD lines with your own actor name. This file is reusable: run it once per wave.

## Part 1 — facts from BOARD (read-only)

1. The newest `BASELINE` line: branch and SHA. This is the base of the candidate. **Check first:** when an `APPLIED` line on BOARD is newer than the newest `BASELINE` line, the live board is ahead of every baseline, and a candidate built from that baseline would take the applied work back off the board. Stop: no candidate until the smoke of the applied candidate has passed and you have run `baseline.mjs --push` and written the `BASELINE` line (ruling 37 of `..\night-1115\RULINGS.en.md`).
2. Every task that is ready and not yet on the live board: take the last `READY` line of each task (it may be older than the newest BASELINE line) and drop the tasks whose head is named in an `APPLIED` line, directly or through an applied `rc-aud-*` candidate. For each remaining task: branch, head, and **its own base** — the base SHA named in its READY line.
3. For each of them the last `VERDICT` line for that head. A branch is **eligible** when its current head has a GO written by a chat that did not implement it. A verdict from the implementer's own chat or its sub-agent does not count.
4. Write the table into the report: task, branch, head, own base, verdict, reviewer, eligible or not and why.

## Part 2 — build the candidate

1. Name: `release/rc-aud-<N>-cand`, where N is one more than the highest `rc-aud-*` number on BOARD. Worktree `.worktrees\rc-aud-<N>`, created from the baseline SHA.
2. **Merge base — read this before the first merge.** Every `baseline/primary-*` commit is a snapshot whose parent is the old `HEAD` of the primary. Baselines are siblings, not a chain. A plain `git merge` of a branch that was created from an older baseline therefore takes that old `HEAD` as the merge base and reports a conflict in every file the live code has changed since then (`CONFLICT (add/add)`, `CONFLICT (content)`), although nothing conflicts. Such conflicts are false. Never resolve them by hand: abort and use the explicit base.
   For each eligible branch its base `B` is: the own base from part 1; or, when an earlier head of the same branch is already on the live board, that earlier head.
   `<branch head>` below is always the full SHA from the table of part 1, never the branch name: a branch may have moved since its review, and only the reviewed commit may enter the candidate.
   - `B` equals the candidate's baseline → plain merge: `git merge --no-ff -m "Merge <branch> (<task>) into rc-aud-<N>" <branch head>`.
   - `B` is anything else → merge with the explicit base (PowerShell, inside the candidate worktree; needs git 2.40 or newer — check `git --version`; on an older git stop and report):
     ```
     $out  = @(git merge-tree --write-tree --name-only --merge-base=<B> HEAD <branch head>)
     $code = $LASTEXITCODE     # 0 = clean. 1 = real conflict: the lines after the first one name the files.
     $tree = $out[0]
     $c    = git commit-tree $tree -p HEAD -p <branch head> -m "Merge <branch> (<task>, base <B, 7 chars>) into rc-aud-<N>"
     git merge --ff-only $c
     ```
     Run the last three lines only when `$code` is 0. The result is an ordinary merge commit with two parents; nothing is squashed.
   - After every merge, of either kind: `git status --porcelain` is empty, and `git diff --name-only HEAD~1 HEAD` shows no file that is missing from `git diff --name-only <B> <branch head>`. An extra file means the wrong base was used: stop and report.
3. One merge commit per branch, in this order: branches that only add files; branches that change server modules; branches that change files served to the page (`app/index.html`, `app/*.js`); branches that change `launch\*` or the Node requirement in `package.json`. Write down the SHA after each merge.
4. A real conflict (a plain merge with the right base, or exit code 1 of the explicit merge): `git merge --abort` if a merge is open, leave that branch out, report the files. Its author transplants the branch onto the candidate's baseline (`00-README.en.md`, rule 18) and it is reviewed again. A conflict limited to a test file that both sides only appended to may be resolved by keeping both additions; with the explicit merge that means: leave the branch out and report, the author does it.
5. The candidate holds merges only: no commit of yours changes product code.

## Part 3 — check the combination (Node 24, inside the candidate worktree, at the final point)

- the focused tests of every included task;
- `app/lib/index-main-script-parse.test.mjs`;
- the whole app suite once (`cd app; node --test --test-reporter=tap`) against the control list of the baseline (`D:\project\vabes.app\.tmp\audit\probe-app-<baseline time>-fail.txt`; when it is missing, make it first as in `REVIEWER.en.md`, step 6). A failing test outside the list is a blocker: name it and the task it comes from. This includes a test that an already applied task added and the merged task now breaks: the merged task was tested on an older baseline, so this is where such a break shows. Do not repair it on the candidate;
- `node --check app/monitor.mjs`;
- `git diff -U0 <baseline> <final> -- app/index.html`: every hunk belongs to an included task.

Append to BOARD: `READY rc-aud-<N> <branch> <final sha> includes <task> <head>, …; tests <counts>` and stop. Report to the owner in Russian: the table of part 1, what is included and what is left out, test counts, and **the numbered smoke checklist** for part 4, built from the "Acceptance" lines marked owner-present in every included task: each step is the exact action or phrase and the expected result.

## Part 4 — apply, only after the owner writes `GO apply rc-aud-<N>`

1. Preconditions: every included head is eligible; the owner is present; the owner has the smoke checklist. **A dirty primary is not a stop condition**: the live folder always has modified and untracked files in git terms. Only the dry run decides, file by file.
   Part of the candidate may already be on the live board (a branch applied on its own earlier): the dry run then shows `SAME already` for those files, which is fine. If a file is refused because the live copy carries an already applied branch, use the candidate commit right after that branch's merge as `--base`.
2. Dry run, then apply: `apply-branch.mjs --base <baseline sha> --head <final sha>`. A candidate that changes `launch\*` or the Node requirement is applied in two stages (everything else first, that branch second), with a restart and the smoke after each.
3. Restart through `launch\restart-server.ps1` (it uses the gate) when a server module or a page file changed. New, unwired files need no restart.
4. Smoke: go through the checklist with the owner item by item and write down each answer. You check the server log (no new `uncaught` or `unhandled`), `.tmp\architect-channel.log` and `.tmp\board-restarts.jsonl`.
5. A failed item → roll back from `.tmp\audit\apply-<time>\before\` (and remove the files the manifest lists as `ADD`), restart, report, stop.
6. After a passed smoke: `baseline.mjs --push`; BOARD lines `BASELINE <branch> <sha> files=<n>` and `APPLIED <actor> rc-aud-<N> <final sha> -> runtime; smoke: <result per item>`; refresh the control list for the new baseline.

## Not in this task

Fixing product code on the candidate or on live files; resolving a conflict by hand; removing worktrees or branches (only on a separate word of the owner); starting or stopping lanes.

## Stop conditions

A real conflict; a false conflict you cannot avoid with the explicit base; a new failing test; a `!!` line in a dry run; a missing GO at apply time; a smoke item the owner calls wrong.
