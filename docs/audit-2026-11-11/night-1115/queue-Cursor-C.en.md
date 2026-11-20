# Night queue — Cursor-C (chat 3)

Work by `NIGHT-RUN.en.md` in this folder. Your work worktree: `.worktrees\cursor-AUD-17C`. Your review worktree: `.worktrees\_review-C`. You are also the integrator of the night: section 5 of `NIGHT-RUN.en.md`, candidate worktree `.worktrees\rc-aud-2`.

**Yours (you never review these):** CYCLE-TERMINALS-AUTO-1, AUD-17C, and everything you produce tonight. Building a candidate is not a review: you merge only heads that another chat has given a GO.

Review duty (step c) comes before each item below. Expect to review: FIX-AUD-05 (if chat 1 has not taken it), ANNOTATE-ELEMENT-1-r2, AUD-18B-r2, AUD-17D, AUD-04B, AUD-06, AUD-21-P1, AUD-18C, AUD-11A.

1. **REWORK AUD-17C** — exactly as `..\reviews\AUD-17C-review-1.en.md` says (BLOCKER 1, FIX 1 and FIX 2), on the same branch `cursor/AUD-17C`. Then READY.
2. **First integration pass** — create `release/rc-aud-3-cand` and merge what has a GO by then.
3. **AUD-03** — `..\prompts\AUD-03-unblock-event-loop.en.md`; branch `cursor/AUD-03`; ruling 4.
4. **AUD-12** — `..\prompts\AUD-12-connector-status-mcp-registration.en.md`, source parts only (ruling 2); branch `cursor/AUD-12`, **stack** on the head of `cursor/AUD-03` (same files).
5. **AUD-16** — `..\prompts\AUD-16-diagnostics-panel.en.md`; branch `cursor/AUD-16`, **stack** on the head of `cursor/AUD-12`. Sections whose data is not there yet (gate result, restart ledger entries) show «нет данных», never an invented value.
6. **Last integration pass and `morning-checklist.ru.md`** — section 5, item 6.

## Added by the architect on 2026-11-15 at 19:30 (rulings 15–21)

A. **Whole suite on the candidate** (ruling 16) — in `.worktrees\rc-aud-2`, branch `release/rc-aud-3-cand`, head `2f84826312c2d91c3297b0af3cb978151236e51d` (check with `git rev-parse HEAD`), Node 24, no new merge. Compare with `D:\project\vabes.app\.tmp\audit\probe-app-0004-fail.txt`; with AUD-18B-r2 inside, the expected result is no failure at all. Then `READY rc-aud-3 release/rc-aud-3-cand <sha> includes FIX-AUD-05 03701fc, AUD-17C 2fa93c37, ANNOTATE-ELEMENT-1-r2 4ad1aab, AUD-18B-r2 43d155a; tests <counts>`. Stop and report to the owner.
B. **Apply, only after the owner writes `GO apply rc-aud-3`** — part 4 of `..\prompts\INTEGRATE-next.en.md` with `--base 9c0c85b78777c49f41fcda56b0e6c5d43396412d`. The candidate changes `launch\*` (AUD-17C): two stages, as that file says. The smoke list for the owner is `owner-test-list-rc-aud-3.ru.md` in this folder: go through it with him step by step and write down each answer. Step 5 of it is yours: show him the two status codes. A step that fails: roll back from the backup, restart, report.
C. After a passed smoke: `baseline.mjs --push`, the BOARD lines BASELINE and APPLIED, the control list of the new baseline.
D. Then the next candidate (`rc-aud-4`, from the new baseline, by `..\prompts\INTEGRATE-next.en.md` with the explicit merge base of each branch): only heads that hold a `GO (deep)` (ruling 17) or, for the other tasks, a GO whose review file has the table of ruling 18.

## Added by the architect on 2026-11-15 at 20:16 (rulings 27–30)

E. **Finish the smoke of rc-aud-3 with the owner** (all eleven steps of `owner-test-list-rc-aud-3.ru.md`, his answer to each one written down), then the baseline and the control list (items B and C above).
F. **REWORK AUD-12** — `..\reviews\AUD-12-review-deep.en.md` (ruling 27), same branch `cursor/AUD-12`: the `innerHTML` rows first. READY again. AUD-16 stays on its base; its deep check is with chat 1.
G. **Next candidate `rc-aud-4`** from the new baseline (item D above). Eligible now: AUD-03 (`GO (deep)`), AUD-04B, AUD-21-P1, FIX-PPL-HEADER. Not eligible: AUD-17D, AUD-12, AUD-16, AUD-11A, AUD-06 (rulings 24, 27, 28); AUD-18C and PPL-RECONCILE wait for their reviews. Whole suite inside `app\` after every merge.

## Added by the architect on 2026-11-15 at 21:40 (rulings 31–35)

H. **Smoke of `rc-aud-3` with the owner** (ruling 35) — when he writes in chat 3: steps 2–4 and 6–11, his answer to each in `owner-smoke-results-rc-aud-3.ru.md`; then item C (baseline and control list).
I. **Until he comes:** F (AUD-12 rework), then **REWORK AUD-16** — `..\reviews\AUD-16-review-deep.en.md`, BLOCKER 1–2 and FIX 1–2, same branch `cursor/AUD-16`. Its base stays the old AUD-12 head `c721cb5…`; the integrator merges the new AUD-12 head first. READY again for each.
J. **`rc-aud-4` after the baseline:** AUD-03, AUD-04B, AUD-21-P1, FIX-PPL-HEADER, AUD-18C (base `43d155a…`), PPL-RECONCILE; AUD-11A only if the recheck of Cursor-B gives GO. Each with its own base (`..\prompts\INTEGRATE-next.en.md`, part 2); whole suite inside `app\` after every merge. `READY rc-aud-4`, then stop: the apply waits for `GO apply rc-aud-4`.

## Added by the architect on 2026-11-15 at 22:15 (rulings 36–40)

K. **Withdraw `rc-aud-4` at `b25d811`** (ruling 36): one NOTE at the end of BOARD by the command of ruling 38 — `NOTE Cursor-C rc-aud-4 b25d811 withdrawn: built from 9c0c85b without rc-aud-3 and AUD-05 (ruling 36)`. Do not delete the branch.
L. **REWORK AUD-16** (item I), then **REVIEW AUD-06** when its new READY line is there (ruling 39): with `chat.serviceV2` false no existing route behaves differently (`git diff` of the hooks in `app/monitor.mjs`); every new route goes through `authorizeLocalRequest` with the token and has a 403 test; no real timer or sleep in the tests; the store writes only where the task says and the tests only into temporary folders; the legacy import only reads the old files. Table of ruling 18.
M. **Smoke with the owner** when he writes «смоук» (item H), then the baseline, then `rc-aud-4` from it by `..\prompts\INTEGRATE-next.en.md` (part 1 has a new check, ruling 37). Until the BASELINE line exists, no candidate.

## Added by the architect on 2026-11-15 at 22:50 (rulings 41–44)

N. **Re-review AUD-06 at `a80bba2…`** by ruling 42, in `_review-C` only. Review file `..\reviews\AUD-06-review-2.en.md`, then the VERDICT.
O. **Smoke of `rc-aud-3`** with the owner when he writes «смоук» (item H), then the baseline and its control list.
P. **`rc-aud-4`** from that baseline with the list of ruling 41; whole suite inside `app\` after every merge, `npm run gate` at the end. `READY rc-aud-4`, then stop. After `GO apply rc-aud-4`: apply, restart, and go through `owner-test-list-rc-aud-4.ru.md` with the owner, his answers into `owner-smoke-results-rc-aud-4.ru.md`.

## Added by the architect on 2026-11-15 at 23:55 (rulings 45–49)

Q. **REVIEW AUD-07** at `3499c22…` by ruling 47, while the smoke waits. CLAIM line first.
R. **Smoke of `rc-aud-3`** when the owner writes «смоук», then the baseline (item O).
S. **`rc-aud-4`** with the twelve tasks of rulings 41 and 45 (item P); AUD-07 and CHATS-HUB-RECONCILE only if they hold a GO when the build starts.

## Added by the architect on 2026-11-16 at 01:20 (rulings 50–54)

T. The smoke first. Then the baseline, then **`rc-aud-4`** with the list of ruling 52 (fourteen tasks, fifteen with CHATS-HUB-RECONCILE). When AUD-07-FIX of Cursor-B is READY, re-check FIX 1–2 (short form) before the build if you can.

## Night 2 (2026-11-16; `NIGHT-RUN-2.en.md`, rulings 55–59) — before every older item

N1. **Control list of the new baseline:** `git -C .worktrees\_aud-probe checkout --detach c256383e295113b6a5f86ca2c055bd56c14e1866`; the whole suite inside `app\`; failing names into `D:\project\vabes.app\.tmp\audit\probe-app-0118-fail.txt` (an empty file when there are none); one NOTE line with the counts.
N2. **Re-check AUD-07-FIX** (FIX 1–2 only) when its READY is on BOARD — before you reach row 7 of the table if you can.
N3. **`rc-aud-4`** by ruling 57 and section 5 of `NIGHT-RUN-2.en.md`, in this order (merge with the explicit base unless the base equals `c256383…`):

| # | Task | Head | Its base |
|---|---|---|---|
| 1 | AUD-18C | `56b645f3f70ba3597e8f1d2fad6ffa3afac374a2` | `43d155a64e6f4a31c13a4f4c7cf6ba76eddac3ce` |
| 2 | PPL-RECONCILE | `91cc145fdf2a290360845334e7167db7e8707281` | `11065ac178de450ca51f930703f776f019dba076` |
| 3 | AUD-03 | `dd779a694fcd12d24998ecd2f4c795de5c08df00` | `11065ac178de450ca51f930703f776f019dba076` |
| 4 | AUD-12 | `6fea94e0ad52f6c3ef6369ef9e9d9956696fd287` | `dd779a694fcd12d24998ecd2f4c795de5c08df00` |
| 5 | AUD-16 | `2c3227d2fffac8112ad4e59727151c446918d9f4` | `c721cb52445ca19400038ec245c8dd3e16649c2c` |
| 6 | AUD-06 | `a80bba2612b3f50c5f9f5dbf54fd0e4022eecb4d` | `11065ac178de450ca51f930703f776f019dba076` |
| 7 | AUD-07 | the AUD-07-FIX head if it holds a GO when you get here, else `3499c2293f4eb1377a7f368f718573e9330514c2` | `a80bba2612b3f50c5f9f5dbf54fd0e4022eecb4d` |
| 8 | AUD-17D | `7434bc007d63d96b02bfbe35ca63784605763fe2` | `11065ac178de450ca51f930703f776f019dba076` |
| 9 | AUD-04B | `297a65025486b69553347c11eeda8bfe8b393b22` | `11065ac178de450ca51f930703f776f019dba076` |
| 10 | AUD-11A | `294320bd984df59a2d3c7ce95bffc66e7f556233` | `11065ac178de450ca51f930703f776f019dba076` |
| 11 | AUD-21-P1 | `58a2b9710374323c434ef076b8fa3a89d7ca7469` | `11065ac178de450ca51f930703f776f019dba076` |
| 12 | FIX-PPL-HEADER | `95d7f86dd72cb3292eec23f7db9d539a451baa1c` | `11065ac178de450ca51f930703f776f019dba076` |
| 13 | FIX-CHATS-MOBILE-GAP | `376a8959dc9638eb2ef21576dc9d19c91b29b21a` | `11065ac…` — its READY names no base: check `git merge-base --is-ancestor 11065ac178de450ca51f930703f776f019dba076 376a8959dc9638eb2ef21576dc9d19c91b29b21a` first |
| 14 | PPL-NAV-1 | `ffd5280080a071c074f873fd9a7274af32e2c2e2` | `91cc145fdf2a290360845334e7167db7e8707281` |
| 15 | CHATS-HUB-RECONCILE | `84775aab9cbc5f4b0fb294bcc607cbd0087f3701`, only with a GO on BOARD | `2f84826312c2d91c3297b0af3cb978151236e51d` |

N4. **Review duty** after `READY rc-aud-4`: AUD-23A (strong review, see queue-B N5 for the points) if Cursor-B has not claimed it; CHATS-HUB-RECONCILE if Cursor-A has not finished it.
N5. Stop rule of `NIGHT-RUN-2.en.md`.

## Night 2 — 02:25 (rulings 60–64) — before every older item

N6. **Review AUD-08 part 1** at `6e7958fef5da998c684a7c0e13677a0bd17a3689` while the two fixes are made: `renderChatMarkdown` never yields executable markup for the hostile fixtures; the store ignores duplicate and out-of-order `seq`; no network in the tests; no `app/index.html` in the diff.
N7. **Finish `rc-aud-4`** by ruling 63; READY, then stop.
N8. Stop rule of `NIGHT-RUN-2.en.md`.

## Day 2026-11-16 — 09:10 (rulings 65–68) — before every older item

D1. **Wait for the VERDICT of ruling 66** (Cursor-A). On GO, tell the owner in one line that `rc-aud-4` is ready to apply. On NO-GO, the fix is a branch of another chat (ruling 67); you merge it, run the whole suite twice, the parity tests and the gate, and write READY again.
D2. **After `GO apply rc-aud-4` from the owner:** part 4 of `..\prompts\INTEGRATE-next.en.md` with `--base c256383e295113b6a5f86ca2c055bd56c14e1866` and `--head 1e7ab83…` (or the new head); restart; then `owner-test-list-rc-aud-4.ru.md` with him step by step (step 16 is skipped), his answers into `owner-smoke-results-rc-aud-4.ru.md`; a failed step — roll back from the backup, restart, report. After a passed smoke: `baseline.mjs --push`, BASELINE and APPLIED lines, the control list of the new baseline.
D3. While you wait: **review AUD-08 part 2** of Cursor-B when READY, if Cursor-A has not claimed it.

## Day 2026-11-17 (ruling 69) — before every older item

E1. **Smoke of `rc-aud-4`** with the owner by `owner-test-list-rc-aud-4.ru.md` (step 16 skipped, steps 17–18 new), his answers into `owner-smoke-results-rc-aud-4.ru.md`.
E2. **Before `baseline.mjs --push`:** the drift check of ruling 69, rule (2). Empty → baseline, the BASELINE and APPLIED lines, the control list of the new baseline. Not empty → no baseline; the list to the owner.
E3. When the review of AUD-08 part 2 holds a GO: nothing to build yet — `rc-aud-5` waits for PPL-NAV-1-r2 as well, and starts from the new BASELINE (ruling 37).

## Day 2026-11-17 - 14:20 (ruling 71) - before every older item

F1. You stay the owner's integrator chat: the smoke of `rc-aud-4` (E1), then the drift check and the baseline (E2) - the check leaves out the loop folders (ruling 71). Building `rc-aud-5` is Lane-C's work now; you apply it only after the owner writes `GO apply rc-aud-5`.
