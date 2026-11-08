# PROJECT-PLAN-PAGE (W143) — plan for Cursor K, MVP slices PLAN-1…PLAN-3

Owner decision 2026-11-04. Owner-facing spec (Russian, binding for behaviour and numbers): `D:\project\vabes.app\Obsidian\40 Работа\План проекта — модули, готовность и рост плана (W143).md`. Author: chief architect. Reviewer: C, fallback S.

## Data contract v0 (per project, next to its status.json)
- `.dispatch/modules.json`: `groups[]`, `modules[]` (`id`, `title`, `group`, `weight` S|M|L, `slices[]` code prefixes, `docs[]`, `phase` uphill|downhill, `hidden`, `estimate{pct, written, note}`), `baseline{at, by, note}`, `target{date, label}`.
- `.dispatch/modules-changes.jsonl`: one JSON per line, `{at, by, kind: baseline|add|remove|reweight, module, slices, units, reason, ref}`.
- `.dispatch/modules-history.jsonl`: daily snapshots, written ONLY by the board.
- Live example: `D:\project\AI-Assistant-Luna\.dispatch\modules.json` (40 modules, CRM hidden).

## Numbers (never written by agents)
- Slice level: plan 0 · claimed 10 · READY 25 · DONE RELEASE in main 50 · post-release probe PASS 75 · owner accepted 100.
- Module = Σ(weight × level) / Σ weights (S1 M2 L3). Two numbers: `written` = share of slices in main; `verified` = the level scale.
- No matched slices → `estimate` drawn dashed with the label «оценка»; no estimate either → «нет данных».
- Fix / rebase / re-review lines are rework, not scope.

## Slices (one per claim, worktree only, pure module + node:test first)
- **PLAN-1** `app/lib/plan-model.mjs` + test.
  - Read and validate the three files; a broken file → `{state: 'no-data', reason}`, never a crash.
  - Compute group and project totals from `estimate` when no evidence exists.
  - `GET /api/plan?project=<key>` (read-only) behind the existing token.
  - Fixtures: the Luna file, a broken JSON, an empty modules list.
- **PLAN-2** `app/lib/plan-evidence.mjs` + test.
  - Slice level from the project BOARD lines (CLAIM / READY / DONE RELEASE / BLOCKED), release reports, post-rc probe lines and OWNER-ANSWERS «принято».
  - Map slice codes by prefix; a scope event when PLAN READY lists new slices or `modules.json` differs from the last snapshot (no reason → flag `no-reason`).
  - Daily snapshot.
  - Cache by mtime; the 835 KB Luna board parses in < 200 ms (measured in the test).
- **PLAN-3** Page «Проекты → ‹проект› → План», MVP. GO + VISUAL at 1280 / 1440 / 1920, light style as the owner's slide of 04.11.
  - Groups collapse.
  - Two-layer bars: light = written, solid = verified; number always shown.
  - Colour blue ≥ 50 · gold 25–49 · red < 25, and the meaning stated in text too.
  - «Сколько заложено»: modules, slices, docs, baseline +/−.
  - «Где буксуем» v0: no level change 3 days with active slices; ≥ 3 rework lines per slice.
  - Hidden modules are excluded in show mode.

Later slices (separate plan after the MVP is accepted): PLAN-4 burn-up with the scope line, forecast and target line · PLAN-5 module card and CFD · PLAN-6 show / export / Telegram / owner «Принял» / scope-budget card.
## Addendum 2026-11-05 — tasks on the plan, assignment and launch (Vabes architect)

Owner direction, 2026-11-05. Owner-facing canon: the same-day addendum at the end of the W143 document. This is a design. Do not change code or start cycles from this text. The W143 level scale is unchanged. The project documentation is an embedded, Obsidian-compatible Markdown vault; customers never need the Obsidian app. Galaxy v1 stays read-only and does not wait for these slices.

### Facts (BOARD and worktrees, 2026-11-05)
| Slice | Documented | Implemented (READY) | Reviewed | Live in the primary |
|---|---|---|---|---|
| PLAN-1 | yes | `e3150e8` (FIX-r3) | SCOPED GO at `e3150e8` (05.11 03:00); two NO-GO rounds before it | no — `app/lib/plan-model.mjs` exists only in `.worktrees/cursor-PROJECT-PLAN-PAGE` |
| PLAN-2 | yes | `17878c1` | GO (04.11 02:34) | no |
| PLAN-2-WIRE | yes | `6bff5f8` | GO-SEC (04.11 02:37) | no |
| PLAN-3..6 | yes | no | — | no |
| Vabes `.dispatch/modules.json` | — | missing | — | Vabes plan = `no-data` |

All of PLAN-1/2/WIRE sit stacked on `cursor/PROJECT-PLAN-PAGE` (head `e3150e8`). The integration window must confirm that every delta has a GO at its own SHA.

### Evidence tiers on top of the unchanged W143 levels
- plan 0 → CLAIM 10 → READY with tests 25.
- Reviewed: VERDICT GO, GO-SEC or ARCHITECT (SCOPED) GO at the exact READY SHA. This is a `reviewed` flag on 25, not a new level. NO-GO sets `reviewed: "no-go"`.
- Live 50: DONE RELEASE. For Vabes, also `ENGINE-INTEG … live <manifest>` and `HOTFIX-INTEG` with a manifest.
- Probe 75: post-rc probe PASS. For Vabes, also canary or post-restart smoke PASS.
- Owner accepted 100: OWNER-ANSWERS «принято».
- No evidence → `no-data`.

### Data contracts (additive)
- **Queue task entry:** optional `module` (module id in `modules.json`), `pass` (acceptance text or a spec anchor) and `files[]` (declared write set). A task without a spec, PASS or files is not assignable.
- **`.dispatch/assignments.jsonl`:** append-only; the board is the only writer. One line per event:
  `{at, by:"owner", project, task, lane, vendor, model, reviewerLane, specPath, files[], briefHash, status:"assigned"|"cancelled", reason?}`.
- **Lane pickup marker:** the lane's CLAIM line carries `assignment:<briefHash first 8>`.

### Eligibility (pure, explains every rule)
- Same project; for architect tasks, the "Все проекты" architect lane.
- Role match through a mapping table from the free-text lane role («код», «ревью + код», «выпуск + код», «архитектор») to the roles `build` / `review` / `release` / `architect`. The default recommendation is the task's `implementer` lane when eligible.
- Not eligible when any of these holds: STOPPED by guard, HOLD, waiting for a provider limit, owner-wait park (LOOP-GUARD-V2), no daily iterations left, stale heartbeat.
- No active, unreleased CLAIM by another lane on any file in `files[]`.
- The reviewer lane is never the implementer.
- Model tier is advisory, per the methodology: strong model for specs and plans, mid model for implementation, light model for smoke.

### Slices (≤ 400 lines each; pure module and node:test first; lanes untouched until A4; UI behind a flag, default off)
- **PLAN-0** (Vabes architect, after the owner says yes to this design): seed the Vabes `modules.json` from the vNext map and add a baseline line to `modules-changes.jsonl`.
- **PLAN-INTEG:** integrate the reviewed chain (head `e3150e8`) through the ENGINE-INTEGRATION v2 window, with the DRIFT guard on `app/monitor.mjs`. `GET /api/plan` goes live, read-only.
- **PLAN-2b:** extend `plan-evidence.mjs` with VERDICT, ENGINE-INTEG, HOTFIX-INTEG and canary parsing, using fixtures from the real Vabes BOARD. This becomes the single shared BOARD parser; TEAM-QUALITY-FEED reuses it.
- **PLAN-3:** as specified above, plus the tiers and «Задачи сейчас» per module. GO + VISUAL.
- **PLAN-T1:** join queue tasks to modules (by `module` or by slice prefix); show stage and lane from CLAIM. Read-only.
- **PLAN-A1:** `app/lib/plan-assign-eligibility.mjs` — eligible lanes, reasons, one recommendation. No writes. Fixtures: HOLD, limit, file conflict, reviewer equals author, missing PASS.
- **PLAN-A2:** brief builder — what the lane receives (task, spec, PASS, FREEZE limits, reviewer, remaining cap) and what it may change (`files[]`). Deterministic `briefHash`.
- **PLAN-A3:** `POST /api/control` actions `plan-assign` and `plan-assign-cancel`, behind token, Origin and loopback. Re-check eligibility at write time; idempotent per brief hash; append to `assignments.jsonl`. Never starts a lane. GO-SEC.
- **PLAN-A4:** lane pickup rule in the canonical lane instructions: at iteration start, an open assignment for this lane is taken first, as a CLAIM with the marker. Only through the integration window, with a canary on one lane. GO-SEC.
- **PLAN-A5:** «Запустить» calls the existing lane start action used by the batch dialog. No new start path; caps, guard, HOLD and limit waits apply unchanged.
- **PLAN-A6:** assignment lifecycle derived from facts: assigned → claimed → READY → reviewed → live → accepted, plus «не взято» after N hours with the lane-state reason.

Order: PLAN-0 and PLAN-INTEG → PLAN-2b → PLAN-3 and PLAN-T1 → A1 → A2 → A3 → A4 → A5 → A6 → PLAN-4..6.

### Acceptance
1. Every slice shows exactly one tier; missing evidence shows «нет данных», never 0. Estimates are dashed and labelled.
2. Numbers match the W143 formula on fixtures. Agent-written percentages are ignored.
3. A Vabes plan without `modules.json` shows «нет данных: нет файла modules.json».
4. Tasks without a spec, PASS or `files[]` cannot be assigned, and the reason is shown.
5. Ineligible lanes are listed with their reason. The reviewer never receives its own implementation.
6. The recommendation shows at least two reasons and never assigns by itself. Assign is one owner click and start is a second one. Page load and hover send no request to `/api/control` (tested).
7. `assignments.jsonl` is append-only, has one record per click, survives a restart, and cancel works.
8. Start goes only through the existing lane start; a cap, guard or HOLD blocks it exactly as in the batch dialog (regression test).
9. Assigning neither stops nor restarts running lanes. A running lane takes the assignment on its next iteration (canary on one lane).
10. Galaxy v1 has no assign or start controls.
11. No coordination file shrinks (STATE-GUARD).

### Out of scope
- Automatic retrieval of vault pages into agent prompts: a separate, gated integration.
- Grok or other new connectors.
- Writing to the queue from the UI.
- Any automatic start.

## Addendum 2026-11-05 (2) — launch session: the owner assembles parallel work and merges it (Vabes architect)

Owner direction, 2026-11-05. Owner-facing canon: the second 2026-11-05 addendum at the end of the W143 document. This extends the first addendum (one task → one lane) to a set of operations across modules and projects. Design only: do not change code or start cycles from this text. Unchanged: W143 levels, eligibility, briefs, "no silent start", Galaxy v1 read-only.

### Owner flow
Sort modules («Ждёт меня» / «Все модули» / «★ Сегодня») → tick ready operations (spec + PASS + `files[]`) with «+ в запуск» → one lane per operation (A1 recommendation, editable) → conflict check (S2) → capacity check (S3) → «Подготовить»: one click writes N assignments with one `sessionId`, nothing starts → «Запустить»: a second click starts the stopped lanes of the session through the existing batch start; running lanes take their assignment on the next iteration → normal CLAIM / READY / verdict → «Слить в main» (S1).

### Data contracts (additive)
- `assignments.jsonl` lines gain optional `sessionId` (string) and `order` (integer, per lane). A lane with several open assignments takes the lowest `order` first; this extends the A4 pickup rule. Cancel stays per assignment.
- `hotFiles[]` at the top level of the project's `modules.json`, maintained by the project architect. Vabes seed: `app/index.html`, `app/monitor.mjs`.
- The session draft lives only in the page (an owner convenience; losing it on reload is acceptable). The record of truth is `assignments.jsonl`.
- `.dispatch/session-proposals.jsonl` (S6): append-only, written only by the project architect lane: `{at, by, project, items:[{task, lane}], note}`. The board only reads it.
- READY lines, or the READY report they link, list the changed files: `files: a, b`. Without a list the merge preview shows «нет данных о файлах» for that branch.
- Merge window request (S1): control action `integ-window-open` appends one BOARD line `OWNER WINDOW OPEN <project> by owner <ISO> items <task>@<sha>[, …]` — exactly the GO list shown in the preview. The integrator lane (Vabes: C) treats it like the chief architect's `OWNER WINDOW OPEN` in DAILY MODE: the v2 steps, only the listed SHAs.

### Conflict rules (S2, pure; every block carries a reason)
1. Two selected operations of one project with overlapping `files[]` → the later one is blocked: `overlaps <task> on <file>`.
2. Overlap with an active, unreleased CLAIM of any lane → blocked until that work is merged or cancelled.
3. A `hotFiles` entry belongs to at most one active or selected operation per project.
4. Different projects never conflict on files; they compete only in S3.
5. One lane may hold several operations; they are shown as that lane's queue (sequential), never as parallel work.
6. One assignment ↔ one branch `<vendor>/<task>` in one worktree from `loops-main`; two open assignments never map to the same branch.
7. If every eligible reviewer of the project is also selected as an implementer: warning `review will queue` (not a block).
8. Scope rule for reviewers: the READY diff (`git diff --name-only <base>..<sha>`, run by the reviewer in its own worktree) must be a subset of `files[]` plus test files; otherwise NO-GO `out of declared files` until the architect widens `files[]`.

### Capacity (S3, pure)
Inputs already in `/api/status`: `machine.ramFreeGB`, `ramTotalGB`, `cpu`, `disk.freeGB`, heavy `slots`, `release`, `heavyOk`; lane states, caps (`capUsed` / `cap`), provider-limit waits; MEMHOLD files (LUNA-FIRST-MEMORY); per-lane memory from LANE-MEMORY A6 once it is live.
Output: `{canStartMore: number|null, reasons[], warnings[], suggestions[]}`.
- `canStartMore` uses the median per-lane memory from A6. Without A6 data it is `null` with «нет данных о памяти цикла»; free RAM is still shown.
- No start suggestions while `machine.release` is set, any MEMHOLD is active, or free RAM is below 4 GB (the DAILY MODE threshold).
- Provider windows are shared across projects: a Cursor lane started for WebMoon consumes the same window as Vabes K.
- `suggestions[]`: idle lanes in any project that have ready operations («Ещё можно запустить»).

### Slices (≤ 400 lines each; pure module and node:test first; UI behind the same flag, default off)
- **PLAN-S1 «Слить в main».** Preview read model: the GO-at-exact-SHA list from the shared BOARD parser (PLAN-2b); NO-GO and unreviewed listed apart; file overlaps between branches from READY file lists; UI files that need the owner (PRIMARY-DRIFT rule 2); restart preconditions (v2 rule 5); rollback point. Plus the `integ-window-open` action behind token, Origin and loopback. The board never runs git. A project without a described release procedure shows «окно слияния не описано». GO-SEC; first use with the owner present.
- **PLAN-S2:** `app/lib/plan-session-conflicts.mjs` + node:test. Fixtures: overlap, active CLAIM, hot file, same lane twice, reviewers busy, out of declared files.
- **PLAN-S3:** `app/lib/plan-capacity.mjs` + node:test. Fixtures: the 2026-11-03 night (1.8 GB free with 11 lanes, Luna release), no A6 data, a provider limit until HH:MM.
- **PLAN-S4:** the tray UI — «+ в запуск», a lane per operation, four operation groups (done / in work / ready / not ready with «Попросить подготовить»), module sort, «Ещё можно запустить». GO + VISUAL 1280 / 1440 / 1920.
- **PLAN-S5:** bulk «Подготовить» / «Запустить». `plan-assign` accepts `items[]` + `sessionId`; A1 + S2 + S3 are re-checked at write time; all-or-nothing per click; idempotent per `briefHash`. Start = the existing batch start with its cap field. GO-SEC.
- **PLAN-S6:** architect proposals shown in the tray as an editable draft. GO.

Order with the first addendum: PLAN-0, PLAN-INTEG → PLAN-2b → PLAN-3, PLAN-T1 → PLAN-S1 → A1 + S2 + S3 → A2 → A3 → A4 → A5 → S4 + S5 → A6 → S6 → PLAN-4..6.

### Acceptance
1. A set of three operations in two modules plus one operation of another project is assembled within one minute without leaving the page.
2. An operation touching a file of an active CLAIM or a busy hot file cannot be added; the reason names the other work.
3. Two open assignments never share a branch (test).
4. Capacity shows real numbers or «нет данных»; there are no start suggestions during a Luna release or a MEMHOLD.
5. «Подготовить» writes exactly N lines with one `sessionId` and starts nothing; «Запустить» is blocked by a cap, guard or HOLD exactly as in the batch dialog.
6. «Слить в main» includes only GO-at-exact-SHA items; NO-GO and unreviewed items are listed apart; a failed smoke rolls back from the backup; coordination files are never copied and never shrink.
7. Page load and tray editing send no request to `/api/control` (test).

### Out of scope
- Starting lanes automatically when capacity frees up. Only lanes that are already running pick up their next assignment.
- Temporary extra lanes per operation. More parallel work means adding a lane in the project settings (W19).
- Any git command run by the board, including `merge-tree`. Merges happen only in the integrator's window.
