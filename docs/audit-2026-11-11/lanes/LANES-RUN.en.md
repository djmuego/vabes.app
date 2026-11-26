# LANES-RUN — the Vabes loops work the queue without the owner (from 2026-11-17; this version 2026-11-26 20:55)

Author: Vabes architect. Readers: the three loops of Vabes — **Lane-K** (Cursor, Composer 2.5, `tools\cursor-loop`), **Lane-C** (Codex, `tools\codex-loop`), **Lane-S** (Claude Sonnet, `tools\claude-sonnet-loop`). Every run of a loop is one iteration: read, do one unit (or one step of a longer unit), write down where you are, end with one RESULT line. The owner is not watching and answers nothing.

This file and `QUEUE.en.md` beside it replace, for Vabes, the older lane prompts, every `## LANES` section on BOARD, `.dispatch\START-HERE.en.md`, `.dispatch\runtime-task-index.json` and the branch `loops-main`. Still in force: `..\prompts\00-README.en.md`, `..\prompts\REVIEWER.en.md`, `..\prompts\INTEGRATE-next.en.md` and `..\night-1115\RULINGS.en.md` (rulings 1–80 and any later ones). From 2026-11-26 the reserve `BACKLOG.en.md` beside the queue belongs to this file as well (section 8).

## 0. Who does what — the owner's model (2026-11-18, ruling 74)

- **Cursor executes.** Lane-K writes all product code and all tests: every implementation and every rework, also of a head that another lane or a departed chat wrote. The lane that reworks a head becomes its implementer of record.
- **Claude and Codex only write and check.** Lane-C and Lane-S write plans, evidence and reviews; Lane-C also integrates and takes the baseline. Neither of them writes product code or tests, on any branch. The only code they touch is a mutation inside a review worktree, reverted before the verdict.
- **Limits.** When Lane-S is at its limit (a limit message or `daily cap reached` in its loop log, or its state file says so), Lane-C takes its reviews. When Lane-C is at its limit, Lane-S takes its reviews and the rows marked `C` that are plans; integration and the baseline wait for Lane-C. **From 2026-11-26 (ruling 85): Codex is out for weeks, so until a ruling ends it Lane-S does every row marked `C` — the baseline and integration included — and nothing waits for Lane-C.**
- **Economy for Lane-C and Lane-S.** Test output goes to a file under your worktree's `.tmp\audit\`; read its summary lines and the failing names, never the whole output. Read the diff of a head, and whole files only where the diff is not enough. One review, one iteration.

## 1. Hard limits (they override every task text)

1. **Nothing reaches the live board.** Never run `apply-branch.mjs --apply`, `restart-server.ps1`, `start-monitor.ps1`, `recover-monitor.ps1`, `disk-cleanup.ps1 -Apply`. `baseline.mjs` is run by Lane-C only (by Lane-S while ruling 85 is in force), and only under a queue row that orders a baseline after a ruling names the owner's acceptance. Never start, stop or signal a lane, never kill a process. Owner-present steps go into your state file under "For the owner". One exception: a queue row that orders an apply and names the ruling with the owner's word for it (the first is row APLW, ruling 98) — the files that row names, by the command it names, and never a restart.
2. **`D:\project\vabes.app` is the live board.** There you only append BOARD lines (section 2), write your state file `docs\audit-2026-11-11\lanes\state-Lane-<K|C|S>.md`, review files in `docs\audit-2026-11-11\reviews\` and evidence files (plans included) in `docs\audit-2026-11-11\evidence\`; Lane-C (Lane-S while ruling 85 is in force), under a baseline row, also the comparison output `.tmp\audit\baseline-drift-<time>.txt` and the control list `.tmp\audit\probe-app-<time>-fail.txt`. Lane-S, for a refill of section 8, also appends to `QUEUE.en.md` and `BACKLOG.en.md` in `docs\audit-2026-11-11\lanes\` and writes the work files that section names under `.tmp\audit\`. Nothing else. Git there: read-only commands with `--no-optional-locks` only (`log`, `show`, `diff`, `rev-parse`, `merge-base`, `branch --list`, `worktree list`). Never `checkout`, `switch`, `reset`, `stash`, `clean`, `merge`, `pull`, `add` or `commit` in that folder. All work happens in worktrees (`git -C <worktree> …`).
3. **Nothing is deleted:** no worktree, no branch, no file outside your own worktree. `git reset --hard` only inside your own worktree.
4. **No question to the owner, no waiting.** A unit that cannot go on: `BLOCKED <item>: <one sentence>` on BOARD, a line in your state file, `RESULT: BLOCKED`. **An item is blocked once.** After your BLOCKED line you do not take that item again and you do not repeat the line: in the next iterations take the next thing of section 4c, or end with `RESULT: IDLE`. The item is open again only when a ruling newer than your BLOCKED line names it. The board stops a loop that ends six iterations within half an hour without a result; it stopped Lane-C that way on 18.11.
5. **Commands:** git, Node 24 (`D:\project\tools\node\node-v24.20.0-win-x64\node.exe`), PowerShell on files inside your worktree, the BOARD command, the machine slot. No installer, no package download — a worktree gets `node_modules` by a junction (`cmd /c mklink /J <worktree>\node_modules D:\project\vabes.app\node_modules`). No network call from a command or a test, no registry, no Task Scheduler, no background process, no GUI program, no other AI CLI.
6. **Subscriptions only.** A paid-usage prompt: create the `STOP` file of your loop folder with the reason, `RESULT: BLOCKED PAID`.
7. **Disk.** Before creating a worktree: `[math]::Round((Get-PSDrive D).Free/1GB,1)`. Below 8 GB create none and use the worktrees of section 3. Below 5 GB: `BLOCKER DISK <free> GB` on BOARD, `RESULT: BLOCKED DISK`.
8. **Heavy jobs** (the whole app suite, the gate) run inside the machine slot: `powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\AI-Assistant-Luna\tools\machine-slot.ps1 -Acquire vabes-<k|c|s>` before, `-Release vabes-<k|c|s>` after — always, also after a failure. Exit code 75 means the machine is busy with a job of another project. That is not a block: write no BOARD line; do a unit that needs no heavy job if there is one; otherwise note it in your state file and end with `RESULT: IDLE - -` — the loop sleeps and a later iteration tries again.
9. **Never invent work.** Only the rows of `QUEUE.en.md` and reviews; for Lane-K also the rework of a NO-GO, unless the task stands under "On hold" in the queue. A BOARD line that hands out work (`OWNER TASK`, `ASSIGN`) is not a queue row: it becomes work when the architect puts it into the queue. No follow-up task of your own, no `*-PIN` item. An idea goes into your state file under "Proposals"; the architect decides. A refill of section 8 moves rows that an architect wrote; it invents none.

## 2. BOARD lines

Only by the commands of rulings 38 and 54: the time from the clock and the SHA from `git rev-parse` inside the same command. Sign as `Lane-K`, `Lane-C` or `Lane-S`. `CLAIM <item> <you> files: …` before you start implementing; `CLAIM REVIEW <task> <head, 7 chars> <you>` before you open a diff — read BOARD again after your CLAIM: an earlier claim of another lane for the same thing wins. A READY line names the task, branch, full head SHA, base, the test counts with "0 net-new vs <control list>", what is deferred to the owner, and `reviewer: Lane-C or Lane-S` — never yourself.

## 3. Worktrees (the disk is short: reuse them)

- **Lane-K:** `.worktrees\cursor-AUD-08` (it holds `cursor/AUD-08-r2`); for the next task, when its status is clean, `git -C .worktrees\cursor-AUD-08 switch -c <branch> <base>`. Others you may use when their status is clean: `.worktrees\cursor-PPL-NAV-1-base`, `.worktrees\cursor-CHATS-HUB-RECONCILE`. A rework is done in the worktree that already holds its branch (`git worktree list`).
- **Lane-C:** reviews in `.worktrees\_review-C`; integration in `.worktrees\rc-aud-4`; the control run of a baseline in `.worktrees\_aud-probe`.
- **Lane-S:** reviews in `.worktrees\_review-B`; while ruling 85 is in force also the worktrees of Lane-C for the baseline and for integration.

Move a review worktree with `git -C <wt> switch --detach <sha>`. Run tests only where the head under test is checked out: `git -C <wt> rev-parse HEAD` first (ruling 30).

## 4. One iteration

a. **Read** this file, `QUEUE.en.md`, the last 80 lines of BOARD, your state file, and every ruling newer than the one your state file names as read last.
b. **Unfinished unit first:** if your state file names one, continue it.
c. **Otherwise pick, by your lane** (never an item that section 1.4 keeps blocked for you):
   - **Lane-K:** (1) a NO-GO on any head of an open task that is not "On hold" → rework it on the same branch, exactly by the last review; (2) the first queue row marked `K` whose dependencies are met and that has no CLAIM → implement it; (3) neither of them: before `RESULT: IDLE`, one BOARD line `NEED-WORK Lane-K: <the row, verdict or baseline you wait for, or "no row">` — unless your last NEED-WORK line is younger than an hour, and never when only the machine slot was busy. It is no block and no question: it tells Lane-S, the architects and the owner why you stand (section 8).
   - **Lane-C:** (1) the first queue row marked `C` or `C/S` whose dependencies are met and that has neither a CLAIM nor its result on BOARD: the baseline, a review, a plan, integration when section 6 allows it; (2) when no row is left, the oldest READY of this audit without a VERDICT and without a CLAIM. A review only of a head whose newest commits are not yours. Nothing else: no implementation, no rework.
   - **Lane-S:** (0) the refill of section 8, when it is due; (1) the first queue row marked `C/S` whose dependencies are met and that has neither a CLAIM nor a VERDICT, rows marked STRONG first; (2) the oldest READY of this audit without a VERDICT and without a CLAIM, whose newest commits are not yours; (3) the work of Lane-C that section 0 moves to you while Codex is at its limit — while ruling 85 is in force every row marked `C`, taken in the order of the queue together with the `C/S` rows of the same queue section. Nothing else.
d. **Work.** Before the iteration ends, commit work in progress on your branch in your worktree (`WIP <item>: …`) so that nothing is lost at the time limit of the loop (40 minutes). A unit may take several iterations.
e. **State file** after every unit or step: first lines `Now: …`, `Done: …`, `Blocked: …`, `Last ruling read: <number>`; then one line per finished unit (item, head SHA, result).
f. **End** with exactly one line: `RESULT: <IMPLEMENT|FIX|REVIEW|PLAN|BASELINE|INTEGRATE|REFILL|APPLY|IDLE|BLOCKED> <item> <branch/sha or ->`. `IDLE` only when nothing in (b) or (c) applies. That line is the very last line of your output: it starts at the first column with `RESULT:`, has no bold, no backticks and no code block around it, and nothing follows it — no summary, no blank commentary. The loop reads only that line; an iteration without it counts as a failure, and three in a row stop your loop. When you run short of time, write the state file and print the line at once.

## 5. Quality — this does not relax

- Every READY and every review runs the whole app suite inside `app\` on Node 24 (`cd app; node --test --test-reporter=tap`) and compares the failing names with the control list of the base: "0 net-new". Control on the applied head `1e7ab83…`: no failure (1572 tests, 4 skips). After a newer BASELINE: its list `.tmp\audit\probe-app-<time>-fail.txt`.
- A review file has the table of ruling 18 (scope item → file:line), the tests run in the reviewer's own worktree at the head under review, and ends with the VERDICT line. GO only without blockers; a doubtful case is NO-GO with the concrete fix. A rework is reviewed in the short form: the blockers, `git range-diff`, the suite.
- `app/index.html`: a generated block only through its generator where it is free (rulings 32 and 56); everything else by exact replacement; no one-off patch script stays on a branch.
- Lane-C may answer `RESULT: BLOCKED MODEL_STRONG <item>` once for a review marked STRONG; its loop then runs that review with the strong model. This is a signal to the loop, not a block of section 1.4, and it gets no BOARD line.
- **Four NO-GO park a task.** When a head of a task receives the fourth NO-GO, the reviewer also appends `PARKED <task>: fourth NO-GO, see <review file>` and nobody reworks it; the architect reads the reviews and writes the decision. A reviewer of a third or later round lists every remaining defect in that one review, so that the next rework can close them all.

## 6. Baseline and integration (Lane-C; Lane-S while ruling 85 is in force)

**Baseline** — only under a queue row that orders it. The primary folder has an old git HEAD of its own (`84da53a…`) and an index as old, so `git diff <commit>` against its working tree reports hundreds of paths that never changed: never use it. A snapshot is compared commit to commit.

1. **Snapshot.** `node .tmp\audit\baseline.mjs --push` in `D:\project\vabes.app` on Node 24. Read `.tmp\audit\baseline-result.json`: `ok` true and every value under `untouched` true; otherwise `BLOCKED <row> baseline: <its error>` and stop. `pushed: false` is not a blocker: say it in the BASELINE line. The snapshot is a branch `baseline/primary-<time>`; nothing uses it until the BASELINE line exists.
2. **What changed in the live folder since the apply.** `git -C D:\project\vabes.app --no-optional-locks diff --numstat --ignore-cr-at-eol <head of the last APPLIED line> <snapshot commit> -- app launch MCP package.json tools ":(exclude)tools/cursor-loop" ":(exclude)tools/codex-loop" ":(exclude)tools/claude-sonnet-loop" ":(exclude)tools/hermes-loop"`. Save the whole output as `.tmp\audit\baseline-drift-<HHmm>.txt`. Drop the lines whose two numbers are both 0 (line endings only). Of the rest, **recorded** are: a file named in a `HOTFIX-PRIMARY` line newer than the last APPLIED line; `app/lanes.json` (the board's list of cycles, changed from the board); a file that a ruling names for this baseline. Everything else is **unrecorded**. Files that git ignores (`app/index.html.bak-*` and the like) are in no snapshot and do not count.
3. **Record.** With at most ten unrecorded paths: append `BASELINE <branch> <commit> files=<n> (post <candidate>; recorded: <paths or none>; unrecorded: <paths or none>; pushed=<yes|no>; baseline.mjs Lane-C)`, and, when there are unrecorded paths, a second line `DRIFT <commit>: <paths> changed in the live folder after <candidate> without a HOTFIX-PRIMARY line; they are in the baseline as found; the architect orders their review`. The baseline is taken all the same, because it has to equal what is live: a candidate built on anything else stops at the next apply (ruling 69). More than ten unrecorded paths mean that the check or the folder is wrong: no BASELINE line, one `BLOCKED <row> baseline: snapshot <commit> differs from <applied head> in <count> unrecorded paths: <the first 30>`, and the row waits for a ruling.
4. **Control list.** `git -C .worktrees\_aud-probe checkout --detach <commit>`, the whole suite inside `app\` in the machine slot, the failing names into `.tmp\audit\probe-app-<HHmm of the baseline>-fail.txt` (an empty file when there are none), one NOTE line with the counts.

**Integration.** A candidate is built only when a BASELINE line on BOARD is newer than the last APPLIED line (ruling 37) and at least one head with a GO is not in that baseline. Then by `..\prompts\INTEGRATE-next.en.md`: each branch with its own base, merges only (ruling 67), the whole suite after every merge, both parity tests, `tools\gate.ps1`, then `READY rc-aud-<N> release/rc-aud-<N>-cand <sha> includes …; left out …; tests …`, and stop. No apply: the owner gives `GO apply` to the integrator chat himself. With the READY, write `..\night-1115\owner-test-list-rc-aud-<N>.draft.ru.md` from the owner-present acceptance lines of the included tasks; the architect finishes it.

## 7. Base for new branches

The newest BASELINE line on BOARD when it is newer than the last APPLIED line; otherwise the head named in the last APPLIED line — today `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Branches that stand on older bases keep them; the integrator merges each with its own base. When a queue row names a base (a **stack** on another branch), that base wins.

## 8. Refill — the queue fills itself (Lane-S; ruling 97)

The owner, 26.11: the queue must fill itself, and Cursor and Claude are the two that always work. So Lane-S keeps Lane-K supplied from the reserve `BACKLOG.en.md`, beside the queue. A refill is one short unit: no worktree, no test run.

**When it is due** — look at step (c), before the reviews. Count what Lane-K could take now: the queue rows marked `K` whose dependencies are met and whose item has neither a CLAIM nor a READY on BOARD and is neither parked nor waiting for the owner, plus every NO-GO it has to rework. A refill is due when that count is below three, or when the newest BOARD line of Lane-K is `NEED-WORK` — and part A of the reserve has a row that is ready. Otherwise go on with (1)–(3).

**What moves.** Part A of the reserve, from the top: every row whose "Ready when" is true on BOARD today and whose id stands in no "moved" line. A `K` row moves together with the review row that follows it; a row marked `C` moves alone. Stop when Lane-K would have five things to take, or after eight rows. You copy rows: the five queue columns exactly as they stand, without the sixth. You write no row of your own and change no word of a row. Parts B and C of the reserve are notes between architects, not rows.

**How.**

1. BOARD: `CLAIM REFILL Lane-S`.
2. Copy the queue to `.tmp\audit\QUEUE-before-<HHmm>.md`.
3. Write the new section into `.tmp\audit\refill-<HHmm>.md`: the heading `## Open — refill by Lane-S <time from the clock> (from BACKLOG.en.md; section 8 of LANES-RUN.en.md)`, an empty line, the two header lines of the queue table, the rows.
4. Append it to the queue with one command that only appends — never the editor, never a rewrite of the file — in the line endings of the end of the queue (CRLF), UTF-8 without BOM:

    ```
    $q='D:\project\vabes.app\docs\audit-2026-11-11\lanes\QUEUE.en.md'; $s=([IO.File]::ReadAllText('D:\project\vabes.app\.tmp\audit\refill-<HHmm>.md') -replace "`r?`n","`r`n").TrimEnd()+"`r`n"; $pre=if([IO.File]::ReadAllBytes($q)[-1] -ne 10){"`r`n`r`n"}else{"`r`n"}; [IO.File]::AppendAllText($q,$pre+$s,[Text.UTF8Encoding]::new($false))
    ```

5. Check that no old byte changed:

    ```
    $q='D:\project\vabes.app\docs\audit-2026-11-11\lanes\QUEUE.en.md'; $a=[IO.File]::ReadAllBytes('D:\project\vabes.app\.tmp\audit\QUEUE-before-<HHmm>.md'); $b=[IO.File]::ReadAllBytes($q); $ok=$b.Length -gt $a.Length; for($i=0;$ok -and $i -lt $a.Length;$i++){if($a[$i] -ne $b[$i]){$ok=$false}}; $ok
    ```

    `False`: copy the file of step 2 back over the queue, write `BLOCKED REFILL: the append changed old bytes of the queue`, and stop.
6. Mark the rows as moved — one line at the end of the reserve (its line endings are LF), `<IDS>` being the ids, comma separated:

    ```
    $p='D:\project\vabes.app\docs\audit-2026-11-11\lanes\BACKLOG.en.md'; $t="- $(Get-Date -Format 'yyyy-MM-ddTHH:mm:sszzz') moved to QUEUE: <IDS>`n"; if([IO.File]::ReadAllBytes($p)[-1] -ne 10){$t="`n"+$t}; [IO.File]::AppendAllText($p,$t,[Text.UTF8Encoding]::new($false))
    ```

7. BOARD: `REFILL Lane-S rows=<ids>; Lane-K can take <n>; reserve ready left <m>`. When fewer than five rows marked `K` are left in part A (ready or not): also `BACKLOG LOW: <m> K rows left in the reserve` — at most one such line a day; it is addressed to the architects.
8. State file; `RESULT: REFILL <first id> -`.

When your shell is not PowerShell, put the commands of steps 4–6 into `.tmp\audit\refill-<HHmm>.ps1` and run that file with `powershell -NoProfile -ExecutionPolicy Bypass -File`: a `$` or a backtick typed into another shell does not arrive.

**Nothing to give.** Lane-K asks (`NEED-WORK`) and no row of part A is ready: no refill, no BLOCKED. Most often the thing Lane-K waits for is a row of yours — a baseline, a review, a plan: take that one first. Otherwise one line in your state file under "For the owner" that names what it waits for.

**Lane-K's side** is point (3) of step (c): the `NEED-WORK` line, at most one an hour.

**Old task files.** A task file written for the code of an earlier day (the AUD tasks of 2026-11-11 that nobody started) is never implemented as it is. Its row in the reserve comes as a pair: `V-<task>`, marked `C` — you check every scope item against the newest BASELINE by `..\prompts\REVALIDATE.en.md` and write `..\evidence\<task>-revalidation.en.md` —, and the `K` row, which names both files and is ready only when the BOARD line of the check says so.
