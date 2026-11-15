# Night queue — Cursor-A (chat 1)

Work by `NIGHT-RUN.en.md` in this folder. Your work worktree: `.worktrees\cursor-ANNOTATE-ELEMENT-1`. Your review worktree: `.worktrees\_review-A`.

**Yours (you never review these):** AUD-01, AUD-02, FIX-rc-aud-0 (`cursor/FIX-rc0`), ANNOTATE-ELEMENT-1 in every version, and everything you produce tonight.

Review duty (step c) comes before each item below. Expect to review: FIX-AUD-05, AUD-18B-r2, the AUD-17C rework, AUD-17D (it deletes folders: review it as strictly as AUD-05), AUD-03, AUD-06, AUD-12.

1. **REVIEW FIX-AUD-05** — branch `cursor/AUD-05-FIX`, head `03701fc22e5fd95a8bf0f0dd8a6e5a04ddcbad05`, base `ff8976100ec1bb81c3879d4d173e62aa750765bc`; task file `..\prompts\FIX-AUD-05-followups.en.md`. The point to check first: no route changed who may call it; the matrix in the evidence file agrees with the code.
2. **TRANSPLANT ANNOTATE-ELEMENT-1** — by `..\prompts\TRANSPLANT.en.md`: old base `461b97df63211fe8caa3cc7ba59d222c5df10354`, old head `2a54ced8ab1042e468d0b5c0b8c8652ba923cc05`, new base the night base, new branch `cursor/ANNOTATE-ELEMENT-1-r2`. Turn on the foreign-Host route test that waited for AUD-05 (review 1a, item 5). The review of this branch is the full review of your rework (`..\reviews\ANNOTATE-ELEMENT-1-review-1.en.md` and `-1a`), done by chat 2 or chat 3.
3. **AUD-04B** — `..\prompts\AUD-04B-runtime-page-side.en.md`; branch `cursor/AUD-04B`.
4. **AUD-21, part 1** — `..\prompts\AUD-21-interface-defects-adaptive-layout.en.md`, scope items 1–4 (ruling 5); branch `cursor/AUD-21-P1`.
5. **AUD-11A** — `..\prompts\AUD-11-workspace-panel-hardening.en.md` without item 7 (ruling 6); branch `cursor/AUD-11A`.

## Added by the architect on 2026-11-15 at 19:30 (rulings 15–21)

Your night queue is done. Your own branches AUD-04B, AUD-21-P1 and AUD-11A are with chat 2 for review. Now:

6. **DEEP-CHECK AUD-17D** — by `DEEP-CHECK.en.md` in this folder. It deletes folders: this one first. Result file `..\reviews\AUD-17D-review-deep.en.md` and one VERDICT line.
7. **DEEP-CHECK AUD-03**, then **AUD-12**, then **AUD-16** — same file, one result file and one VERDICT line each.
8. Then the loop of `NIGHT-RUN.en.md` again: a NO-GO on one of your branches first, then review duty (AUD-06 and AUD-18C of chat 2 when they are READY).

## Added by the architect on 2026-11-15 at 19:41 (rulings 22–23)

9. **FIX-PPL-HEADER** — `..\prompts\FIX-PPL-HEADER.en.md` (W201); branch `cursor/FIX-PPL-HEADER`; base by ruling 22.
9a. **AUD-11A, FIX 1–3** (ruling 24) — `..\reviews\AUD-11A-review-1.en.md`, same branch `cursor/AUD-11A`; READY again.
10. **PPL-RECONCILE** — slice 0 of `D:\project\vabes.app\plans\project-page-simple-sections-for-cursor.en.md` (W202); branch `cursor/PPL-RECONCILE`; base by ruling 22. READY, then its review.
11. **PPL-NAV-1** — slice 1 of the same file, only after PPL-RECONCILE has a GO; branch `cursor/PPL-NAV-1`, **stack** on the head of `cursor/PPL-RECONCILE`.

## Added by the architect on 2026-11-15 at 20:16 (rulings 27–30)

Your deep checks of AUD-17D, AUD-03 and AUD-12 are good work and they changed two verdicts. Three things are still open, and they come before item 11:

12. **Append the three deep VERDICT lines to BOARD** (ruling 27) and do **DEEP-CHECK AUD-16** by `DEEP-CHECK.en.md`.
13. **Item 9a** — AUD-11A, FIX 1–3 (ruling 24), if it is not done yet.
14. **Review duty:** AUD-18C (`cursor/AUD-18C`, base `cursor/AUD-18B-r2`): `tools/check-embeds.mjs` never writes `app/index.html`; every allowlist entry has a reason; the gate fails on any failing test (ruling 25); the CI file is not enabled. Later: the reworks of AUD-17D and AUD-06 when they are READY.
15. Item 11 (PPL-NAV-1) stays behind the GO of PPL-RECONCILE.

## Added by the architect on 2026-11-15 at 21:40 (rulings 31–35)

Items 9 to 14 are done. Next, in this order, review duty first as always. Every BOARD line takes its time from the clock (ruling 33).

16. **FIX-CHATS-MOBILE-GAP** — `..\prompts\FIX-CHATS-MOBILE-GAP.en.md` (W203); branch `cursor/FIX-CHATS-MOBILE-GAP`; base by ruling 22. READY with the evidence the task asks for.
17. **PPL-NAV-1** — item 11, now free (ruling 32): slice 1 of `D:\project\vabes.app\plans\project-page-simple-sections-for-cursor.en.md`; branch `cursor/PPL-NAV-1` from `91cc145fdf2a290360845334e7167db7e8707281`; behind `ui.projectNavV2`, default off. The generated block of `app/index.html` comes from `tools/build-project-plan-launch.mjs`, never from a hand edit; the parity test passes at READY.
18. **Deep checks again** when a rework is READY: AUD-17D (Cursor-B), AUD-12 and AUD-16 (Cursor-C) — only the checks that failed (ruling 27); one result file and one VERDICT line each.

## Added by the architect on 2026-11-15 at 22:15 (rulings 36–40)

Item 18 now, before item 16: the two reworks are READY. Every BOARD line by the command of ruling 38.

19. **Deep re-check AUD-17D** — `cursor/AUD-17D`, head `7434bc0…` (by `git rev-parse`): only the checks that failed in `..\reviews\AUD-17D-review-deep.en.md`, mutation for each must rule; result file `..\reviews\AUD-17D-review-deep-2.en.md` and one VERDICT line.
20. **Deep re-check AUD-12** — `cursor/AUD-12`, head `6fea94e0…`: the checks that failed in `..\reviews\AUD-12-review-deep.en.md` plus the hunk of `app/index.html` outside the Settings panel (explained or gone); result file `..\reviews\AUD-12-review-deep-2.en.md` and one VERDICT line.
21. Then item 16 (W203), then item 17 (PPL-NAV-1).

## Added by the architect on 2026-11-15 at 22:50 (rulings 41–44)

22. **Deep re-check AUD-16** — `cursor/AUD-16`, head `2c3227d2…` (by `git rev-parse`): only BLOCKER 1–2 of `..\reviews\AUD-16-review-deep.en.md`, with a mutation for each; result file `..\reviews\AUD-16-review-deep-2.en.md` and one VERDICT line.
23. **PPL-NAV-1** (item 17) by ruling 44: three parts, three commits, READY.

## Added by the architect on 2026-11-15 at 23:55 (rulings 45–49)

24. **PPL-NAV-1 rework** by ruling 46 — your own NO-GO comes first. READY with "0 net-new" against the 19 names of `91cc145`.
25. **Review duty:** CHATS-HUB-RECONCILE of Cursor-B when READY and not claimed by Cursor-C — the parity test builds into a temporary copy and compiles the block; a broken source character makes it fail; `app/index.html` is not in the diff; every moved region is listed with `file:line`.

## Added by the architect on 2026-11-16 at 01:20 (rulings 50–54)

26. Item 25 (review of CHATS-HUB-RECONCILE at `84775aa…`) is the open one. Every line that names a head by the command of ruling 54.
27. In the morning, after the owner has looked at the new project page: slice 2 (PPL-NAV-2) gets its own ruling. Nothing to start before that.
