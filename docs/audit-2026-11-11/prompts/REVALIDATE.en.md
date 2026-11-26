# REVALIDATE — check an old task file against the code of today before anyone implements it

Executor: Lane-S, under a reserve row `V-<task>` marked `C` (rulings 85 and 97). A plan: no code, no test is written, nothing reaches the live board. One task file per run. Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`.

## Why

The AUD task files were written on 2026-11-11 for the code of that day. Since then four candidates were applied, the page was rebuilt by the cutover of 21.11, and about twenty reviewed heads wait for `rc-aud-6`. An old task file may name lines that moved, ask for something that exists, or collide with a head that waits. Lane-K must not find that out in the middle of an implementation, and a reviewer must not find it out in the fourth round.

## Steps

1. **Facts.** The newest BASELINE line on BOARD (its commit is B). The task file. `..\evidence\RC-AUD-6-plan.en.md` — the heads that wait. `..\evidence\MANUAL-TRACK-INVENTORY-1126.en.md`, if it exists. The files the reserve row names.
2. **Every scope item.** In your review worktree at B (`git -C .worktrees\_review-B switch --detach <B>`; `rev-parse HEAD` first, ruling 30), find what each numbered scope item of the task file speaks of. One table row per item:
   - the number and the first words of the item;
   - **today:** `file:line` of the code it would change, or "not found";
   - **state:** `open` — still to do as written; `open, moved` — still to do, the place is another one (name it); `done` — the behaviour exists (name the test or the lines that show it); `superseded` — a later task changed the design (name the task); `unclear` — you cannot tell (say what is missing);
   - **collides with:** a waiting head that changes the same lines or the same function (branch and full SHA), or `—`.
3. **Every test the task file asks for:** exists (file) or missing.
4. **Files** the open items would touch today, one per line. Say in words whether `app/index.html`, `app/monitor.mjs` or `app/owl-brain.mjs` is among them.
5. **Write** `..\evidence\<TASK>-revalidation.en.md`: the facts of step 1, the two tables, the list of step 4, and as its last three lines:

   ```
   IMPLEMENTABLE: yes | partly | no
   ITEMS: <the numbers of the items that are open or open, moved>
   SHARED-FILES: yes | no
   ```

   `partly` — at least one item is open and at least one is done, superseded or unclear. `no` — none is open.
6. **BOARD:** `PLAN V-<TASK> docs/audit-2026-11-11/evidence/<TASK>-revalidation.en.md implementable=<yes|partly|no> items=<numbers> shared-files=<yes|no>`. End with `RESULT: PLAN V-<TASK> -`.

## Rules

- You judge what exists, not what would be good: no new scope item, no redesign, no opinion on the task.
- An item you are not sure about is `unclear`, never `open`.
- Read the code, not documents about the code. A BOARD line that says "done" is a hint where to look, not a state.
- A test is run only to tell `done` from `open`: that one test file, its output into a file under your worktree's `.tmp\audit\`.
- One iteration is enough for a task file of ten items. A longer one: write the table as far as you are, say so in your state file, and continue in the next iteration.

## How Lane-K uses the result

The `K` row of the task names both files. Lane-K implements the items of the `ITEMS` line and no other. Where the two files name different places in the code, the revalidation file is right. An item marked `unclear` or `superseded` is out and stands in the READY line under "deferred". A collision named in the table is not resolved by Lane-K: when its item cannot be done without touching the colliding lines, that item is deferred too.
