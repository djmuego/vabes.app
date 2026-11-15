# INTEGRATE rc-aud-0 — build one candidate from four task branches, then apply it in two stages

Executor: one chat only (the integrator). Global rules: `00-README.en.md`. Apply mechanics: section "Apply" of `REVIEWER.en.md`. Sign BOARD lines with your own actor name.

## Situation (2026-11-14)

Four task branches are source-ready and all start from the same old baseline `bb91064e7fc049f3a7dc2c160baad167c2cacc8b` (`baseline/primary-20261111-1532`); nothing is applied to the live board yet:

| Task | Branch | Implemented by | Touches |
|---|---|---|---|
| AUD-17A | `cursor/AUD-17A` | chat 2 | new files only |
| AUD-01 | `cursor/AUD-01` | chat 1 | architect CLI, `owl-brain.mjs`, `owl-chat.js`, `app/index.html`, new modules |
| AUD-02 | `cursor/AUD-02` | chat 1 | executor, provider health, `owl-brain.mjs` |
| AUD-04A | `cursor/AUD-04A` | chat 2 | `app/monitor.mjs`, `launch/*.ps1`, `package.json`, account runtime |

They were tested one by one, never together. This task builds the combination, tests it, and applies it in two stages so that a failure can be traced: stage A is the chat path on the present runtime, stage B is the switch to Node 24.

## Round 2 (after the reworks of 2026-11-14 evening)

Round 1 built `release/rc-aud-0-cand` with A = `6ff36b6c` and B = `84588ef6`: no merge conflicts, focused tests green, but the app suite had 41 failures at both points. The 21 new ones come from one defect of AUD-02 (the brain does not construct; `AUD-02-review-1.en.md`). Verdicts at that time: AUD-01 GO, AUD-17A GO with notes, AUD-04A GO with notes (FIX 1 of `AUD-04A-review-1.en.md`, the fallback of `restart-server.ps1`, is required before the apply), AUD-02 NO-GO.

Do round 2 when the three reworked branches have new heads on BOARD:

1. Re-review the AUD-02 rework first if you are not its implementer (`AUD-02-review-1.en.md` and `AUD-02-review-1a.en.md` are the checklist) and write `AUD-02-review-2.en.md`. A NO-GO stops round 2.
2. In the existing worktree `.worktrees\rc-aud-0` start a fresh candidate branch from the same base: `git checkout -b release/rc-aud-0-cand-r2 bb91064e7fc049f3a7dc2c160baad167c2cacc8b`. The first candidate branch stays as it is. Then follow part 2 (same merge order, record the new A and B) and part 3. The READY line names the branch `release/rc-aud-0-cand-r2`.
3. Acceptance of round 2: at A and at B the app suite fails only on the 20 names of the control list.

## Part 1 — facts from BOARD (read-only)

For each of the four tasks find the last `READY` line (head SHA) and the last `VERDICT` line. Write the table into the report: task, head, verdict, who reviewed. A verdict written inside the implementer's own chat does not count (AUD-01 review 2 is such a case). Building the candidate (parts 2 and 3) does not need the verdicts; **applying (part 4) needs a cross-review GO for every included head.**

## Part 2 — build the candidate

1. `git worktree add .worktrees\rc-aud-0 -b release/rc-aud-0-cand bb91064e7fc049f3a7dc2c160baad167c2cacc8b`
2. Inside that worktree merge without squash, in this order, each as its own merge commit (`git merge --no-ff <branch>`): `cursor/AUD-17A`, `cursor/AUD-01`, `cursor/AUD-02`. Record the resulting SHA as **A**.
3. Merge `cursor/AUD-04A`. Record the resulting SHA as **B**.
4. A merge conflict: do not resolve by guessing. `git merge --abort`, report the files; the author of the later branch rebases it onto the earlier one. A conflict limited to a test file that both sides only appended to may be resolved by keeping both additions.
5. No commit of yours changes product code: this branch contains merges only.

## Part 3 — check the combination (Node 24, inside the candidate worktree)

At **A** and again at **B**:

- the focused tests of every included task (names are in each task's READY line or report);
- `app/lib/index-main-script-parse.test.mjs`;
- the whole app suite once (`cd app; node --test --test-reporter=tap`); compare the failing names with `D:\project\vabes.app\.tmp\audit\probe-app-1114-fail.txt` (control for `bb91064`: 20 failures). Every failing test outside that list is a blocker; name it and the task it comes from.

At **B** only: `git diff -U0 bb91064 B -- app/index.html` must contain nothing but the AUD-01 hunks (two constants, `planningContextRows`, the `requestPlanningOwlChat` block, the provider line); `node --check app/monitor.mjs`; the native-module load check of AUD-04A item 8.

Then append to BOARD: `READY rc-aud-0 release/rc-aud-0-cand A=<sha> B=<sha> includes AUD-17A <sha>, AUD-01 <sha>, AUD-02 <sha>, AUD-04A <sha>; tests <counts>` and stop. Report to the owner in Russian: the table of part 1, the two SHAs, test counts, anything missing for the apply.

## Part 4 — apply, only after the owner writes `GO apply rc-aud-0`

Preconditions: every included head has a cross-review GO; the owner is present.

**Stage A — chat path, present runtime (Node 22, old restart script).**

1. Dry run, then apply: `apply-branch.mjs --base bb91064e7fc049f3a7dc2c160baad167c2cacc8b --head <A>`.
2. Restart with the restart script as it is now (stage A does not change `launch\`).
3. Owner's smoke in the Vabes chat, three short questions (corrected on 2026-11-14: with fail-over an explicit Codex route no longer ends in an error):
   - route "Claude CLI" — Claude answers and the answer keeps its paragraphs;
   - route "Codex CLI" — Codex is tried first, fails on its usage limit, and **Claude answers instead**; if the page shows the note of the reply, it names Codex as skipped with its reset time. An error message instead of an answer is a failed smoke;
   - route "Авто" — Claude answers directly (Codex is not called: it comes later in the order and is blocked now).
   You check after these three: `.tmp\architect-channel.log` has one line per attempt (a Codex line with class `limit`, Claude lines with `ok: true`); `<owl dir>\architect-provider-health.json` shows `blockedUntil` for Codex; a second question on route "Codex CLI" does not start Codex again; the server log has no new `uncaught` or `unhandled` lines. Tell the owner whether the note about the skipped provider is visible on the page; if it is not, record it as a finding for AUD-12, not as a failed smoke.
4. Smoke fails → roll back from `.tmp\audit\apply-<time>\before\`, restart, report, stop. Stage B does not start.

**Stage B — Node 24 and the restart gate.**

1. Read the new `launch\restart-server.ps1` first. The board that is running at this moment is the previous build and has no gate route. If the new script does not fall back to stopping the process when the gate call fails, do not use it for this first restart: stop this product's board process by the exact path of its `monitor.mjs` in the command line and start it with the new `start-monitor.ps1`.
2. Dry run, then apply: `apply-branch.mjs --base <A> --head <B>`.
3. Restart as decided in step 1.
4. You check: status shows Node 24.x, `version` and `clientBuild`; `.tmp\board-restarts.jsonl` has the entry; a second start exits with `already running`; a restart through the new script now goes through the gate. Owner's smoke: the page opens; a chat answers; the terminal in the chat opens and accepts a command; the MCP list is shown; `http://127.0.0.1:7090/account/` no longer answers 503. The page still reloads on a restart until AUD-04B: expected.
5. Smoke fails → roll back stage B only (restore `before\`, remove the files the manifest lists as `ADD`), restart with the restored old script, report. Stage A stays.

**After both stages:** `baseline.mjs --push`; BOARD lines `BASELINE <branch> <sha> files=<n>` and `APPLIED <actor> rc-aud-0 A=<sha> B=<sha> -> runtime; smoke: <result>`. Report in Russian what was applied and what the owner saw.

## Not in this task

Fixing product code on the candidate or on the live files; AUD-04B and later tasks; removing worktrees or branches (only on a separate word from the owner; `git worktree remove` keeps the branch); touching lanes.

## Stop conditions

A merge conflict outside the exception in part 2; a new failing test; a `!!` line in a dry run; a missing cross-review GO at apply time; anything in the smoke that the owner calls wrong.
