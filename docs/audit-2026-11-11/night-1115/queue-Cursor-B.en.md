# Night queue — Cursor-B (chat 2)

Work by `NIGHT-RUN.en.md` in this folder. Your work worktree: `.worktrees\cursor-AUD-18B` (the rework of FIX-AUD-05, if it is asked for, happens in `.worktrees\cursor-AUD-05`). Your review worktree: `.worktrees\_review-B`.

**Yours (you never review these):** AUD-17A, AUD-04A, AUD-05, FIX-AUD-05, AUD-18B in every version, and everything you produce tonight.

Review duty (step c) comes before each item below. Expect to review: ANNOTATE-ELEMENT-1-r2 (you wrote review 1: check every BLOCKER and FIX of it and of addendum 1a on the new head), the AUD-17C rework, AUD-04B, AUD-03, AUD-21-P1, AUD-12, AUD-11A.

1. **TRANSPLANT AUD-18B** — by `..\prompts\TRANSPLANT.en.md`: old base `9c0c85b78777c49f41fcda56b0e6c5d43396412d`, old head `ba5d4b76b01be7c3aa6564e70365a4ea1b145991`, new base the night base, new branch `cursor/AUD-18B-r2`. AUD-05 changed some of the same test files and added the Host check: where a repaired test now gets 403, give its requests the loopback headers of `app/lib/loopback-test-headers.mjs`; do not relax the check. PASS: ruling 9.
2. **AUD-17D** — `..\prompts\AUD-17D-project-cleanup-button.en.md` (the owner's wish W200); branch `cursor/AUD-17D`; ruling 1.
3. **AUD-06** — `..\prompts\AUD-06-conversation-service.en.md`; branch `cursor/AUD-06`; ruling 3. This is the long one: commit per scope item, keep the tests of each item green before the next.
4. **AUD-18C** — items 3–6 of `..\prompts\AUD-18-green-baseline-local-gate.en.md` (ruling 7); branch `cursor/AUD-18C`, **stack** on the head of `cursor/AUD-18B-r2`.

## Added by the architect on 2026-11-15 at 19:30 (rulings 15–21)

Three branches of chat 1 have waited for a reviewer since the night. They come before your own work. Take each full SHA with `git --no-optional-locks rev-parse <branch>` and check that it starts as written here; review by `..\prompts\REVIEWER.en.md` with the table of ruling 18.

A. **REVIEW AUD-04B** — `cursor/AUD-04B`, head `297a650…`, base `11065ac`; task `..\prompts\AUD-04B-runtime-page-side.en.md`. Look first at: the wrapper never repeats a request whose body cannot be replayed and never loops; the renewal is single-flight; every place where the token leaves the request header is listed; `app/index.html` hunks only where the task says.
B. **REVIEW AUD-21-P1** — `cursor/AUD-21-P1`, head `58a2b97…`, base `11065ac`; task `..\prompts\AUD-21-interface-defects-adaptive-layout.en.md`, items 1–4. It went from CLAIM to READY in three minutes: check completeness first. No voice-live runtime file may be in the diff; the CSS changes must not reach the frozen Home, map and sphere.
C. **REVIEW AUD-11A** — `cursor/AUD-11A`, head `7deb659…`, base `11065ac`; task `..\prompts\AUD-11-workspace-panel-hardening.en.md` without item 7. Also three and a half minutes: completeness first. The ledger holds no terminal content; closing a session still ends its process tree.
D. Then your night queue from where it stopped: **AUD-06** (continue on `cursor/AUD-06` after `caa9e2f`), then **AUD-18C**.

## Added by the architect on 2026-11-15 at 19:45 (rulings 24–26)

Your three reviews are accepted as written. Now, in this order; review duty (step c of `NIGHT-RUN.en.md`) comes before each item, and the next things to review are FIX-PPL-HEADER and the AUD-11A fixes of chat 1:

E. **AUD-18C to READY on the right base** (ruling 25) — move the work onto `cursor/AUD-18B-r2`, finish items 3–6, acceptance `GATE PASS`.
F. **AUD-06 to READY** — continue on `cursor/AUD-06` after `59be55f`: HTTP routes, executor, legacy import, the switch (ruling 3). Commit per scope item.

## Added by the architect on 2026-11-15 at 20:16 (rulings 27–30)

G. **Review duty first: PPL-RECONCILE** (`cursor/PPL-RECONCILE`, head by `git rev-parse`, base `11065ac`; task: slice 0 of `D:\project\vabes.app\plans\project-page-simple-sections-for-cursor.en.md`). Check: the parity test really builds the bundle against a temporary copy and compares it with the embedded block byte for byte (break one character of the source: the test must fail); `app/index.html` is not in the diff; the review lists every function that was taken from the embedded copy; the suite runs inside `app\` (ruling 29).
H. **REWORK AUD-17D** — `..\reviews\AUD-17D-review-deep.en.md` (ruling 27), same branch `cursor/AUD-17D`: the missing tests of BLOCKER 1–2 and FIX 1–4. If a new test shows that a safety rule does not hold, fix the rule; never bend the test. READY again.
I. **AUD-06** — ruling 28: make its tests deterministic, five green runs, READY again.

## Added by the architect on 2026-11-15 at 21:40 (rulings 31–35)

J. **Review duty first: AUD-11A recheck** — `cursor/AUD-11A`, head `294320b…` (take it with `git rev-parse`), base `11065ac`: only FIX 1–3 of `..\reviews\AUD-11A-review-1.en.md` (ruling 24), then the whole suite inside `app\`. Review file `..\reviews\AUD-11A-review-2.en.md`, then the VERDICT line.
K. Then H (AUD-17D rework) and I (AUD-06) as written above.
L. When FIX-CHATS-MOBILE-GAP of Cursor-A is READY and nobody has claimed it, review it before your next own item: the guard test fails when `- 44px` comes back; `app/index.html` changes only in the rules the task names; the gaps are measured, not assumed. Later: PPL-NAV-1.

## Added by the architect on 2026-11-15 at 22:15 (rulings 36–40)

M. **J first** (AUD-11A recheck), if not done yet.
N. **AUD-06 evidence** (ruling 39): five runs of the conversation tests without `--test-concurrency=1`; `pdf-report.test.mjs` alone three times at the head and three times at `11065ac`; fix in AUD-06 or a new READY line with the six results. No edit of a control list.
O. **FIX-PDF-REPORT-AUTH** only if the test fails at `11065ac` too: the cause, the fix, its own branch from `11065ac`, READY.
P. L (review of W203 when READY). Every BOARD line by the command of ruling 38; `reviewer:` is never you on your own task.

## Added by the architect on 2026-11-15 at 22:50 (rulings 41–44)

Q. **AUD-07** by ruling 43 — stack on `a80bba2…`; no real CLI call; synthetic fixtures named as such; commit per scope item.
R. **Review duty:** PPL-NAV-1 of Cursor-A when READY — with the switch off the page and its ids are exactly as today; with it on, five tabs, no «Заглушка» anywhere, every old id opens the right place; the generated block equals a fresh run of `tools/build-project-plan-launch.mjs` (parity test); table of ruling 18. If AUD-06 gets a FIX from the re-review of Cursor-C, that FIX comes before Q.

## Added by the architect on 2026-11-15 at 23:55 (rulings 45–49)

S. **Review duty first:** the PPL-NAV-1 rework of Cursor-A when READY (ruling 46) — CLAIM line before you open the diff (ruling 49).
T. **CHATS-HUB-RECONCILE** — `..\prompts\CHATS-HUB-RECONCILE.en.md` (ruling 48); branch `cursor/CHATS-HUB-RECONCILE` from `2f84826…`; READY with the list of moved regions and the mutation result.

## Added by the architect on 2026-11-16 at 01:20 (rulings 50–54)

U. **AUD-07-FIX** by ruling 51 — FIX 1 and FIX 2 of `..\reviews\AUD-07-review-1.en.md`, same branch `cursor/AUD-07`, with their tests; READY with the SHA by the command of ruling 54.
V. **AUD-08 inventory** by ruling 53 — PLAN_ONLY, READ_ONLY, one file in `..\evidence\`; no code, no branch.
