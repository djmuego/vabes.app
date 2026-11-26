# TRANSPLANT — move your finished branch onto the newest baseline

Executor: the chat that implemented the task. Global rules: `00-README.en.md`; its rule 18 explains why a plain merge or rebase must not be used here. One task per run. Sign BOARD lines with your own actor name.

## When

The newest `BASELINE` line on BOARD is not the base of your branch, and one of these holds: the architect or the owner asks for it; the integrator left your branch out because of a conflict or a broken test; a review asks for it.

## Steps

1. Facts from BOARD: your last READY line (branch, old head, old base), the newest BASELINE line (new base), and the last review file of your task under `..\reviews\`.
2. In your task worktree (`git status --porcelain` is empty): `git switch -c cursor/<ID>-r<n> <new base sha>`, where n is 2 for the first transplant, then 3 and so on. Then `git cherry-pick <old base sha>..<old head sha>`.
3. A stop during the cherry-pick is a real overlap with work applied since your old base. Resolve it so that both changes keep their meaning; when you are not sure what the other side intends, read the task file of the applied work under `prompts\` or `plans\`. Then `git add` the files and `git cherry-pick --continue`. A commit that became empty: `git cherry-pick --skip`. Never take one side for a whole commit (`-X theirs`, `-X ours`). Write every resolved file into the report with one line on what you kept from each side.
4. If the last review of your task lists BLOCKER or FIX items that are still open, carry them out now, as separate commits on the new branch.
5. Tests on Node 24: the focused tests of the task; `app/lib/index-main-script-parse.test.mjs` when `app/index.html` is in your diff; the whole app suite once against the control list of the new baseline (`D:\project\vabes.app\.tmp\audit\probe-app-<time>-fail.txt`; `REVIEWER.en.md`, step 6, says how to make it when it is missing). No failing test outside the list. A task whose goal is a green suite (AUD-18B) must reach that goal on the new base as well.
6. Put the output of `git range-diff <old base>..<old head> <new base>..HEAD` into the report: the reviewer reads only what is not marked `=`.
7. BOARD: `READY <ID> cursor/<ID>-r<n> <new head> reviewer: cross-review. Base <new baseline branch> <sha>; replaces <old branch> <old head>; transplant: <k> commits, <m> with resolved overlaps; tests <counts>`. Report to the owner in Russian, at most eight lines.

## Not in this task

New scope; changes no review asked for; deleting or force-pushing the old branch; applying to the live board.

## Stop conditions

An overlap you cannot resolve without changing the behaviour of the other task: `git cherry-pick --abort`, report the files and both intentions. A test of the applied work fails because of your change and the fix is not obvious: report it, do not weaken the test.
