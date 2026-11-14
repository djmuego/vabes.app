# INTEGRATE-next — build the next candidate from every reviewed branch, test it, apply it

Executor: one chat only (the integrator). Global rules: `00-README.en.md`. Apply mechanics and limits: section "Apply" of `REVIEWER.en.md`. Sign BOARD lines with your own actor name. This file is reusable: run it once per wave.

## Part 1 — facts from BOARD (read-only)

1. The newest `BASELINE` line: branch and SHA. This is the base.
2. Every `READY` line written after that baseline: task, branch, head.
3. For each of them the last `VERDICT` line for that head. A branch is **eligible** when its current head has a GO written by a chat that did not implement it. A verdict from the implementer's own chat or its sub-agent does not count.
4. Write the table into the report: task, branch, head, verdict, reviewer, eligible or not and why.

## Part 2 — build the candidate

1. Name: `release/rc-aud-<N>-cand`, where N is one more than the highest `rc-aud-*` number on BOARD. Worktree `.worktrees\rc-aud-<N>`, created from the baseline SHA.
2. Merge the eligible branches without squash, one merge commit each (`git merge --no-ff <branch>`), in this order: branches that only add files; branches that change server modules; branches that change files served to the page (`app/index.html`, `app/*.js`); branches that change `launch\*` or the Node requirement in `package.json`. Write down the SHA after each merge.
3. A merge conflict: `git merge --abort`, leave that branch out, report the files; its author rebases it onto the previous point of the candidate. A conflict limited to a test file that both sides only appended to may be resolved by keeping both additions.
4. The candidate holds merges only: no commit of yours changes product code.

## Part 3 — check the combination (Node 24, inside the candidate worktree, at the final point)

- the focused tests of every included task;
- `app/lib/index-main-script-parse.test.mjs`;
- the whole app suite once (`cd app; node --test --test-reporter=tap`) against the control list of the baseline (`D:\project\vabes.app\.tmp\audit\probe-app-<baseline time>-fail.txt`; when it is missing, make it first as in `REVIEWER.en.md`, step 6). A failing test outside the list is a blocker: name it and the task it comes from;
- `node --check app/monitor.mjs`;
- `git diff -U0 <baseline> <final> -- app/index.html`: every hunk belongs to an included task.

Append to BOARD: `READY rc-aud-<N> <branch> <final sha> includes <task> <head>, …; tests <counts>` and stop. Report to the owner in Russian: the table of part 1, what is included and what is left out, test counts, and **the numbered smoke checklist** for part 4, built from the "Acceptance" lines marked owner-present in every included task.

## Part 4 — apply, only after the owner writes `GO apply rc-aud-<N>`

1. Preconditions: every included head is eligible; the owner is present; the owner has the smoke checklist. **A dirty primary is not a stop condition**: the live folder always has modified and untracked files in git terms. Only the dry run decides, file by file.
   Part of the candidate may already be on the live board (a branch applied on its own earlier): the dry run then shows `SAME already` for those files, which is fine. If a file is refused because the live copy carries an already applied branch, use the candidate commit right after that branch's merge as `--base`.
2. Dry run, then apply: `apply-branch.mjs --base <baseline sha> --head <final sha>`. A candidate that changes `launch\*` or the Node requirement is applied in two stages (everything else first, that branch second), with a restart and the smoke after each.
3. Restart through `launch\restart-server.ps1` (it uses the gate) when a server module or a page file changed. New, unwired files need no restart.
4. Smoke: go through the checklist with the owner item by item and write down each answer. You check the server log (no new `uncaught` or `unhandled`), `.tmp\architect-channel.log` and `.tmp\board-restarts.jsonl`.
5. A failed item → roll back from `.tmp\audit\apply-<time>\before\` (and remove the files the manifest lists as `ADD`), restart, report, stop.
6. After a passed smoke: `baseline.mjs --push`; BOARD lines `BASELINE <branch> <sha> files=<n>` and `APPLIED <actor> rc-aud-<N> <final sha> -> runtime; smoke: <result per item>`; refresh the control list for the new baseline.

## Not in this task

Fixing product code on the candidate or on live files; removing worktrees or branches (only on a separate word of the owner); starting or stopping lanes.

## Stop conditions

A conflict outside the exception of part 2; a new failing test; a `!!` line in a dry run; a missing GO at apply time; a smoke item the owner calls wrong.
