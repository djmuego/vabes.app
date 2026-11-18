# QUEUE — Vabes work for the loops (this version 2026-11-18 21:09)

Read with `LANES-RUN.en.md`. Marks: **K** — Lane-K implements (all product code and tests are Lane-K's, section 0 of `LANES-RUN.en.md`); **C** — Lane-C: baseline, integration, plans; **C/S** — a review: Lane-C or Lane-S, whoever claims first, never the lane that wrote the head; **STRONG** — the review is the strong form (mutation checks of every must rule; `MODEL_STRONG` is allowed for Lane-C). A row is done when its READY, VERDICT or BASELINE line is on BOARD. Only an architect session adds, removes or reorders rows. The order of the rows is the priority, for every lane.

Heads and bases are full SHAs; check each with `git rev-parse` before you use it. A task that regenerates a generated block of `app/index.html` starts from the base named in its row.

## Open

| # | Item | Mark | Depends on | Task and notes |
|---|---|---|---|---|
| B1 | **Baseline after `rc-aud-4`** | C | — | Open again by ruling 78: the five BLOCKED lines of 18.11 came from a wrong check, the architect's mistake. Section 6 of `LANES-RUN.en.md` as rewritten at 21:09: the snapshot first, then the comparison commit to commit. Applied head `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Recorded for this baseline (ruling 78): `app/lib/architect-cli-mode.mjs` (HOTFIX-PRIMARY ARCH-MCP-ALLOW), `app/lanes.json`, `app/index.html` and `app/lib/chats-dock-reserve.test.mjs` (direct edit of 16.11, row D1). |
| R17 | **Review ARCH-MCP-ALLOW-1** at `11cfa3b37b8eca86b003b06251923377026e6d24`, base `1e7ab83…` | C/S, STRONG | — | `..\prompts\ARCH-MCP-ALLOW-1.en.md`; READY of Lane-K, 18.11 18:40. Points: `app/lib/architect-cli-mode.mjs` on the branch equals the file of the live folder (line endings aside); advice mode allows exactly the eight read tools, each with the prefix, and nothing that writes or runs; work mode allows the Vabes server and no more than before; a mutation that adds a bare name or drops the prefix fails a test. |
| R13 | **Review AUD-09A** at `5dc9ab5413d7d7098c971e4aa965b1d7f70250bd`, base `9656e3b0d1d6b4a1076dff0792d9c5568ed99b30` | C/S, STRONG | — | `..\prompts\AUD-09A-open-in-claude-code.en.md`; READY of Lane-K, 18.11 18:31. Points: the route starts a process — every value of the command is validated on the server, the page sends no path and no command text; no forbidden flag in any output of the builder; the single-writer guard holds both ways under mutation; no real `claude` call in a test. |
| 22 | **ARCH-SCOPE-1 — the architect chat reads every project and cycle** | K | — | `..\prompts\ARCH-SCOPE-1.en.md` (W206; the owner showed the failure on 18.11). Branch `cursor/ARCH-SCOPE-1`; base by section 7. Small; no `app/index.html`. |
| R22 | **Review ARCH-SCOPE-1** | C/S, STRONG | 22 | Points: the status scope can reach neither files nor notes (mutation); no path, launcher, log text or configuration in any new field; outputs bounded; with the new variable not set, the three tools answer as before apart from the added `cycles`. |
| 18 | **PROJ-EDIT-1 — plan** | C | — | `..\prompts\PROJ-EDIT-1.en.md`, step 1: `..\evidence\PROJ-EDIT-1-plan.en.md`. No code. |
| 20 | **PROJ-PROVIDER-1 — plan** | C | — | `..\prompts\PROJ-PROVIDER-1.en.md`, step 1: `..\evidence\PROJ-PROVIDER-1-plan.en.md`. No code. |
| 19 | **PROJ-EDIT-1 — implementation** | K | 18 | Step 2 of its task file; branch `cursor/PROJ-EDIT-1`, **stack** on `cursor/PPL-NAV-1-r2` `ffbc3e85d6b050b999e7491585de00624febcd49`. |
| 21 | **PROJ-PROVIDER-1 — implementation** | K | 19, 20 | Step 2 of its task file; branch `cursor/PROJ-PROVIDER-1`, **stack** on the READY head of `cursor/PROJ-EDIT-1`. |
| R | **Reviews** of the READY heads of rows 19 and 21 | C/S | 19, 21 | STRONG for 21 (it creates cycle folders and launchers). Points to check are in each task file. |
| D1 | **Review of the direct edit of 16.11** (`app/index.html`, `app/lib/chats-dock-reserve.test.mjs`) | C/S | B1 | `..\prompts\REVIEW-DRIFT-1116.en.md`. Short form, at the BASELINE commit of row B1. No code. |
| 15 | **`rc-aud-5`** | C | B1 | Section 6, "Integration". With a GO today: AUD-08 part 2 (`9656e3b0d1d6b4a1076dff0792d9c5568ed99b30`), PPL-NAV-1-r2 (`ffbc3e85d6b050b999e7491585de00624febcd49`), W204 (`d1e3faaf3d213bcbe6e11eca2db4486e401c7aa4`), each with base `1e7ab83…`; plus every head above that holds a GO when the build starts. A stacked branch is merged after the branch it stands on, with that head as its base. Start when rows R17, R13 and R22 hold a GO — the owner waits for all three; if one of them is parked or blocked, build without it and say so in the READY line. Until then take the rows above. |

## On hold — nobody works on these until rows 22, 19 and 21 are READY

| Task | State | What comes next |
|---|---|---|
| AUD-23B | PARKED after the fourth NO-GO at `ee08f68ff8f167a1d37fc9cbdeac43af443b73d8` | Ruling 76: one more rework by Lane-K, strictly by "Remaining defects" 1–3 of `..\reviews\AUD-23B-review-4.en.md` — that list is the plan. A fifth NO-GO: the architect takes the `monitor.mjs` call sites out of the task. |
| AUD-15 | second NO-GO at `a61a50957e06dd02f440eca561faab70cdcdeabe` | Rework by Lane-K by BLOCKER 1–2 of `..\reviews\AUD-15-review-2.en.md`: per-section builders with their own caches, real asynchronous refreshers, stable fingerprints. |

## Waiting for the owner's word to the architect (not claimable)

**WIDGET-EXIT-1** («Перезапустить Vabes» and «Выйти из Vabes полностью» in the tray menu and on the board page) — a BOARD entry of 2026-11-18 written in the owner's name by another chat; the architect has asked him. The BOARD line "ASSIGN owner queue" is not a queue: this file is.

## Done (for the record)

| Item | Result |
|---|---|
| AUD-08 part 2 | READY `9656e3b…` (rework Lane-C) → GO (Lane-S, STRONG) |
| PPL-NAV-1-r2 | NO-GO → READY `ffbc3e8…` (rework Lane-C) → GO (Lane-S) |
| W204 | READY `3e03740…` (Cursor-D) → NO-GO → READY `d1e3faa…` (rework Lane-K) → GO (Lane-S) |
| ARCH-MCP-ALLOW-1 (row 17) | READY `11cfa3b…` (Lane-K) — review is row R17 |
| AUD-09A (row 13) | READY `5dc9ab5…` (Lane-K) — review is row R13 |

Not for the loops (owner-present or waiting for his decision): every apply and the check after it; AUD-09 part A and AUD-09B (the way back from Claude Code into the Vabes feed — after AUD-08 is live); AUD-07 items 4 and 8; AUD-12 items 5 and 7; PPL-NAV-2 (after the owner has looked at the five sections); AUD-19 (touches lane discovery while the lanes run).
