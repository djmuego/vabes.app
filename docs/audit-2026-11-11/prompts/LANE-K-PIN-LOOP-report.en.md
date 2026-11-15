# LANE-K-PIN-LOOP — why lane K pins its own commits without end (report only)

Priority: P0 before lanes are started again · Read-only: no code, no runner, no coordination file is changed by this task · Global rules: `00-README.en.md`

## What was observed on 2026-11-14

Between 14:08 and 17:25 lane K (`tools\cursor-loop`, model composer-2.5) ran 44 iterations. More than thirty of them were tasks named `STATE-GUARD-JSON-BOARD-AUTH-<sha>-PIN` on branch `cursor/STATE-GUARD-LOOPS-MAIN` (worktree `.worktrees\loops-main`). Each one edits two test files (`app/lib/state-guard-json-board-auth-composite-review-gate.test.mjs`, `app/lib/state-guard-json-board-auth-clean-ready.test.mjs`) so that they "pin" the SHA of the previous commit, commits, writes READY and DONE to BOARD — and that new commit is then pinned by the next task. The iteration log of 17:07 says: "Следующий по manifest — отдельный pin текущего HEAD". The reviewer named in those READY lines is the Codex lane, which is down until 2026-11-17, so nothing ever closes the chain. Every iteration spends the Cursor subscription limit.

## Questions to answer, with file and line for each

1. Where does the rule come from that every READY on that branch needs a follow-up "pin" task: `tools\cursor-loop\lane-k-prompt.md`, `.dispatch\START-HERE.en.md`, `.dispatch\runtime-task-index.json`, another manifest under `.dispatch\`, or the tests themselves (do they assert that the branch head equals a SHA written in the test)?
2. What do the two test files actually check, and can the check be satisfied without naming the head of the same branch (for example by pinning the reviewed parent, or an ancestry rule)?
3. How many iterations and commits belong to this chain in total (BOARD and `tools\cursor-loop\logs\loop.log`), on which dates, and what is the first task of the chain?
4. Is there a second self-feeding pattern of the same kind for another lane or branch (search BOARD of the last ten days for task names that contain a SHA of the previous task)?
5. What is the smallest change that stops the chain without weakening the guard, and where exactly would it be made? Give it as a diff in the report. If it touches a lane runner, a lane prompt or a coordination file, say so: such a change is applied by the owner or the architect, not by you.
6. What should lane K do when its queue is empty and the only possible work is of this kind? Propose the rule in one paragraph.

## Deliverable

`D:\project\vabes.app\docs\audit-2026-11-11\evidence\LANE-K-PIN-LOOP.en.md`: the answers, the counts, the proposed diff, and a Russian summary of at most eight lines at the top for the owner. One BOARD line: `NOTE <actor> LANE-K-PIN-LOOP report ready: <one sentence>`.

## Limits

Do not start, stop or edit lane K; do not edit `tools\*-loop\*`, `.dispatch\*`, the two test files or any branch; do not create a worktree. Reading the worktree `.worktrees\loops-main` is fine.
