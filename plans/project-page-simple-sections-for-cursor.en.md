# PROJECT-PAGE-SIMPLE — the project page in five sections (W202)

Vabes architect, 2026-11-15. Owner's wish of 2026-11-15: the project page has so many sections that it is unclear where to click; make the arrangement simple and obvious, in the list of sections and inside the sections. Global rules for the executor: `docs/audit-2026-11-11/prompts/00-README.en.md`.

## What exists today (checked on the live board 7.3.2)

- A side rail «Меню разделов» with 8 groups and 22 sections, three icon buttons and the list of 19 modules; above it a bar with three more buttons.
- 11 of the 22 sections are placeholders («Заглушка … данные подтянутся позже»): Чат, Назначение циклов, Работа по проекту, Доказательства, the six parts of «База знаний», Терминал.
- Every section repeats the whole project header: name, instructions, goal, numbers, «Где буксуем».
- The real chat, files and terminal of a project live in «Чат и работы».
- A section is opened by a button with `data-project-sub=<id>`. Ids today: `chat`, `planning`, `module-card`, `plan`, `assign`, `alerts`, `cycles`, `execution`, `journal`, `plan-journal`, `merge`, `board`, `standards`, `evidence`, `knowledge-prompts`, `knowledge-skills`, `knowledge-methodologies`, `knowledge-owner-prompts`, `knowledge-repos`, `knowledge-stacks`, `files`, `terminal`.

## Goal

The owner opens a project and sees at once what is going on and what to press. Five sections, each named by the question it answers. Nothing in the menu that does not work.

## Design rules

1. Only working things are in the menu. A placeholder is never a menu item.
2. Five sections on one level, as one row of tabs under the project name. No groups and no side rail of links.
3. A second level exists only as tabs inside a section, four at most.
4. Every screen has the same anatomy: the title; one sentence that says what the screen is for; at most one primary button; then the content. An empty state says what to do next and carries the button for it.
5. The large header appears once, on «Обзор». The other sections show one line: name, «проверено N %», target date.
6. Nothing is invented. Every number and every suggested action comes from real state; where there is no data the screen says «нет данных».
7. Nothing is lost. Every panel that works today is reachable in the new structure, and every old `data-project-sub` id still opens the right place.

## The five sections

| Section | The owner's question | Tabs inside | Built from today's sections |
|---|---|---|---|
| «Обзор» | What is happening and what do I press? | none | the header and «Где буксуем»; «Задачи сейчас» from `plan` (first five, with «все» leading to «План»); the count of open alerts |
| «План» | What are we building? | «Модули» · «Планирование» · «Объём и сроки» · «История» | `plan` (module list and module map; budget block), `module-card` (opens as a side drawer when a module is clicked), `planning`, `plan-journal` |
| «Работа» | Who is doing it, and how are the cycles? | «Циклы» · «Исполнители» · «Тревоги и защита» | `cycles`, `execution`, `alerts` |
| «Приёмка» | What is ready and what do I accept? | «В main» · «Уровни» · «Стандарты» | `merge`, `board`, `standards` |
| «Материалы» | Where are the rules and the files? | none | `files`; one folded block «Скоро» that names in one sentence what is not built yet (knowledge base, evidence, cycle assignment, project journal) — text only, no links |

**«Что сделать сейчас»** on «Обзор»: at most three lines, each with one button, taken from real state in this order of priority:

1. open alerts → «Разобрать тревоги (N)» → «Работа», tab «Тревоги и защита»;
2. something waits for acceptance → «Принять в main (N)» → «Приёмка», tab «В main»;
3. all cycles of the project are stopped and tasks exist → «Запустить циклы» → opens the existing cycle control of the project; it never starts anything by itself;
4. the plan has no modules → «Составить план» → «План», tab «Планирование»;
5. none of these → one quiet line «Всё идёт по плану» with the time of the last event.

**Row of the project name.** Left: «Проекты / <name>» (the first word leads back to all projects). Right: «Чат проекта» — opens the chat of this project in «Чат и работы», where its files and terminal are — and the existing cycle button. The buttons «Разделы проекта» and «На главную табло» go away: the main menu already has both.

**Modules.** The list of modules lives in «План», tab «Модули», and nowhere else.

**Old ids.** The bare project, `chat` and `journal` open «Обзор». `plan`, `plan-launch` and `receive` open «План» › «Модули» for the same project. `planning` → «План» › «Планирование»; `module-card`, `assign` → «План» › «Модули»; `plan-journal` → «План» › «История»; `cycles` → «Работа» › «Циклы»; `execution` → «Работа» › «Исполнители»; `alerts` → «Работа» › «Тревоги и защита»; `merge` → «Приёмка» › «В main»; `board` → «Приёмка» › «Уровни»; `standards`, `evidence` → «Приёмка» › «Стандарты»; `files`, `terminal` and every `knowledge-*` → «Материалы». An unknown id opens «Обзор».

## Slices

**Slice 0 — PPL-RECONCILE (no visible change).** The page is drawn by the bundle `VABES_PROJECT_PLAN_LAUNCH`, and its embedded copy in `app/index.html` has drifted from the sources (report: `docs/audit-2026-11-11/evidence/embed-drift-1114.en.md` on the branch `cursor/AUD-18B-r2`). Make the sources equal to what is live: for every function that differs, move the embedded version — the one the owner sees and has accepted — into the source, until `tools/build-project-plan-launch.mjs`, run against a temporary copy of `app/index.html`, produces a block that equals the embedded one byte for byte. `app/index.html` itself does not change in this slice. Its own READY and review. After its GO the architect lifts the ban on this one generator.

**Slice 1 — PPL-NAV-1.** The five sections: the row of tabs, the existing panels regrouped into sections and inner tabs (move the panels, do not rewrite them), the one-line header on sections two to five, «Что сделать сейчас», the map of old ids, placeholders out of the menu, the module list moved. Behind the owl setting `ui.projectNavV2`, default off, with a small switch «Новый вид разделов» on the project page so that the owner can compare both.

**Slice 2 — PPL-NAV-2, after the owner has looked at slice 1.** Inside the sections: one primary action per screen, row actions behind one menu, a caption for every number, empty states with the next step.

## Out of scope for slice 1

New data and new server routes; building the placeholder features; any change of «Чат и работы»; Home, map and sphere; the header that collapses with a long target date (W201, `docs/audit-2026-11-11/prompts/FIX-PPL-HEADER.en.md`) — that fix lands first.

## Files

The sources of the bundle (`app/lib/project-plan-launch*.mjs` and whatever the generator reads), `tools/build-project-plan-launch.mjs` only if the check against a temporary copy needs it, `app/index.html` (the generated block, after the GO of slice 0), tests beside the modules.

## Tests for slice 1

- `projectNavModel(state)`: five sections, their tabs, no placeholder id anywhere in the model.
- `nextActions(state)`: never more than three; the order above; every line backed by fixture state; with nothing to do, the quiet line; with no data, no action.
- The map of old ids: every id of the list resolves; an unknown one gives «Обзор».
- DOM: with the switch on, the row has exactly five tabs and no screen contains the word «Заглушка»; with the switch off, the ids and the order of today's menu are unchanged.
- `app/lib/index-main-script-parse.test.mjs` and the whole app suite.

## Acceptance (PASS), owner-present

Project Vabes with the switch on: one row of five tabs. «Обзор» shows the header, up to three things to do — each button leads to the right place — «Где буксуем» and five current tasks. Each of the other four opens with one sentence of purpose and its tabs. No screen says «Заглушка». Every panel that worked before is reached in two clicks at most. Switch off: the old page, unchanged.

## Stop conditions

Slice 0 finds a difference that is not drift — behaviour in the embedded copy that cannot be moved into the source without rewriting it: report the function and stop. A panel that cannot be moved without rewriting its logic: list it and keep it reachable under «Материалы» for now.

## 2026-11-20 implementation checklist

The owner requests horizontal project navigation and a section-by-section cleanup today. This section supersedes the older placeholder inventory and precise legacy destinations where they differ. The scope is the shared Vabes project workspace for Vabes, Katusha Help, WebMoon, Red Hub, and Luna. Luna stays in the inventory. Work in its repository can wait for available capacity.

Rechecked all 26 section IDs against the JavaScript extracted from the HTTP 200 response of the running dashboard. Ran each render with the corresponding locally calculated plan. Each project has the same 14 literal placeholder panels. Planning is marked partial. Several other panels render real markup but lack a complete data or action connection. The plan API returned data for Vabes, Katusha Help and Luna. For both WebMoon and Red Hub it returned modules.json-missing, which also leaves the project's BOARD view without its derived evidence. Their own project documents and BOARD remain useful sources.

### Section decisions

| Current section | Current behavior | Destination and implementation |
|---|---|---|
| Чат | Placeholder in the project workspace. The architect's conversation already exists. | One header action «Чат проекта» opens that exact conversation. Keep the old section address working as an alias. |
| Планирование | A functioning architect panel with partial controls. | Plan tab. Reuse that project's architect and shared conversation ID. Add the agreed model and effort controls only when their chat owner accepts the integration. |
| Карточка модуля | Reads the selected module and its details. | Open from a module row. Surface dependencies, criteria, current assignment and proof without adding a top-level tab. |
| Обзор плана | Renders module data and task summaries for onboarded projects. | Keep the module list once under Plan. Put the short status, readiness, blockers and next validated action in Overview. |
| Назначение циклов | Text-only placeholder on all five projects. | Principal action on a module card, reflected in the Work queue. Show eligible existing project cycles, exact scope, criteria and conflicts. Save the confirmed assignment separately from starting work. |
| Тревоги | Renderer exists. The project page supplies neither its attention nor guard feed, so missing data can read as healthy. | Work tab. Wire project-filtered data, distinguish unavailable from empty, and retain the explicit action confirmation. |
| Обзоры | Project pipeline counters can render, but the controller does not supply its event feed. | Acceptance tab «Ревью». Link review entries to module, candidate revision and blocker. Hide an empty feed claim when data was unavailable. |
| Токены | Project placeholder. | Work → Циклы, as a usage detail from the existing token view when attributable. Expose global account usage separately. |
| Логи | Project placeholder. | Work → Циклы → selected cycle, using the existing log viewer and retaining project context. |
| Архивы работ | Project placeholder. | Filter the project activity view to archived work. Reuse actual archive storage and avoid a separate empty page. |
| Циклы | State, task and controls render from project lanes. | Work tab. Keep state, active module, wait reason, start/stop and log link in one place. Show unavailable status separately. |
| Настройки исполнителя | Displays the model, cap and power and links users to cycle configuration. | In the cycle detail or its settings action. Move duplicate power controls to a single location. |
| Работа по проекту | Text-only placeholder. | Project activity in Work. Add timestamped assignment, decision, review and status events from existing sources. |
| Изменения плана | Shows change-file and snapshot tallies. | Plan → История. Show what changed, why, and who confirmed the change when the source carries that information. |
| Слияние в main | Existing buttons talk to project integration. The merge action records an integrator request in BOARD. | Acceptance. Label the action «Запросить слияние», show the exact review revision and build/test evidence, and report the result separately. Keep maintenance actions inside a tools menu. |
| Доска BOARD | Derived view of lifecycle evidence from the plan API. Missing module data can blank this view. | Acceptance → evidence timeline. Also link the source BOARD and allow reading it if the module plan is unavailable. |
| Стандарты | Shows project policies and standards from the plan. | Acceptance checklist, with a link to the project rule. Reuse it across module cards. |
| Доказательства | Text-only page, despite evidence levels being available through the plan API. | Add evidence links to module cards and the Acceptance timeline. Distinguish implementation, review, deployment and owner verification. |
| Промпты | Shows the intended project directory only. | Materials → Knowledge, with a category filter and real documents. |
| Skills | Shows the intended project directory only. | Same catalogue, with project-scoped access. Tool and cycle attachment requires its own explicit module configuration. |
| Методики | Shows the intended project directory only. | Same catalogue, as searchable procedures. |
| Промпты владельца | Shows the intended project directory only. | Same catalogue, limited to the owner where appropriate and out of the default list. |
| Репозитории | Shows the intended project directory only. | Same catalogue, linking actual repositories or vetted references. |
| Стеки | Shows the intended project directory only. | Same catalogue, with tags for technologies and supporting material. |
| Файлы | Shows configured document paths and hot files as text. | Materials. Add an in-app open action for allowed files, reuse existing viewer, support Back and show missing paths explicitly. |
| Терминал | Placeholder inside the project. The chat workspace already has a terminal surface. | Work → selected cycle → terminal, opening the existing project-scoped surface. Show disabled/unavailable with the actual reason when unsupported. |

### Horizontal navigation and missing pieces

Place five tabs under the project name in the main content area: «Обзор», «План», «Работа», «Приёмка», «Материалы». Move only the project section navigation out of the sidebar. Keep the global navigation and the project architect entry. On a tablet-width viewport the tabs must still be accessible, with horizontal scrolling if needed. Indicate the selected tab, support keyboard focus, and retain the selected project after Back, refresh and navigation from an old URL. Keep the existing current-project header context and all working controls. An old placeholder URL should lead to the closest actual destination, with no dead entry. The new overview needs a status timestamp and the best next project action backed by state.

Keep two levels of navigation at most. Use one fixed-order row for the five project sections and a lighter contextual row only for the active section's subsections. On narrow screens scroll each row independently and keep the active destination in view. Open module cards from the module list and keep the project chat as a header action. Reports open within Vabes and Back restores the originating project and panel.

For the unified project log, give the Work section a direct Logs destination in a follow-up. Reuse the per-cycle log viewer as a filtered entry to the same project journal. Collect authorized cycle, task, review, release, agent-result and runtime error events with source and timestamp. Keep the existing BOARD and external reports as linked evidence. Filter by cycle, source and severity, redact secrets, and show missing or disconnected sources distinctly. This is a separate integration from the accepted navigation candidate.

A missing core workflow is a real assignment from a module to a selected existing cycle. Start with read-only eligibility and assignment preview. Reuse the existing module eligibility logic and review the existing proposal storage, which produces a receipt and has no execution authority. Wire UI, server confirmation and queue authority as separate steps. Recheck project, dependencies, claims and assignment uniqueness at confirmation. Preserve the current task and cycle state on rejection. A running iteration must finish or follow the current configured cancellation policy. Log who assigned what and when. See plans/vabes-module-assignment-estimation-1110.en.md for the existing split and retry conditions.

Readiness should move when the accepted evidence moves a module to its next eligible stage. Label written and verified values with their source and stage. Keep the module score and the count of running cycles separate. For missing plans, obtain the canonical map and stable IDs from Ada and Big and show an explicit no-data state until validated. An architect report alone is not evidence of closure.

### Execution queue for today

1. **N11 project interface.** Build the horizontal navigation candidate in the isolated project-interior worktree. Hold the project workspace UI claim. Keep other shared surface changes out of the patch. Validate existing URLs, all five groups, the architect chat shortcut and the same project identity at desktop and tablet widths. Integrate any pending N11 reports change by exact candidate review.
2. **Module assignment.** Hold the assignment backend and fixture files only. Implement a read-only preview with project scope, eligibility, occupied files and clear refusal reasons. Verify an existing option, a foreign project, a duplicate request and an already busy cycle. Hand the preview contract to the UI owner. Follow with durable confirmation and guarded start as separate reviewed proposals.
3. **Readiness and project data.** Reconcile the module maps and evidence for WebMoon and Red Hub. Review existing structured sources and record exact missing inputs. Validate duplicate evidence, revised or withdrawn acceptance, stage changes and no-data. The plan and BOARD owners confirm the canonical module list.
4. **Monitoring.** Fix project-scoped alert and review feeds first and provide source timestamps. Reuse the existing logs, terminal, token and archive views. Write the audit fixtures outside the shared page while navigation ownership is active.
5. **Materials.** Build one project knowledge and documents surface using the library presentation candidate and scoped file/viewer contracts. Keep role-specific prompts restricted and show link/media failures. Land independent modules and tests first and hand integration to the project UI owner.
6. **Independent review and integration.** Run the 26-route matrix against all five projects and populated/unavailable fixtures. Verify keyboard, tablet, restart/refresh and Back, unchanged architect conversation history, and opening reports within Vabes. Save evidence from the exact candidate before owner acceptance. Check the source/embed byte parity separately on Windows: the current focused run yielded 40/41 with one byte-parity failure, but the complete rebuilt and served blocks are equal after normalizing CRLF. Reproduce and fix the newline parity in the relevant generator/test owner scope before shared integration.

Keep an exact-file claim before editing and a review record with checks after each slice. The UI candidate and the backend slices can proceed in parallel. Shared generated HTML passes through one integration owner. Use mock data and controlled test runs for changes to assignment, merge and cycles. Record concrete blockers on BOARD instead of promoting unverified work.

### External handoffs

**Cursor · Chat 1 (Terminal).** Continue from the latest reviewed candidate in BOARD and the terminal plan. Prepare an isolated Windows acceptance for grouped launch without desktop consoles, persistent log output after the test dashboard closes, reattachment to the same run, and clear startup failure versus normal exit. Use local fixture workers. Preserve live cycles and the running dashboard.

**Cursor · Chat 2 (Cabinet).** Continue the reviewed N13 cabinet candidate. Prepare the owner-present WebMoon checklist with mocked tests for confirmed owner access without a key, user activation with a key, an expired or invalid passport, and Back to the same project. Distinguish missing WebMoon endpoints or access from a failing UI. Do not request or include owner credentials in reports. Keep shared project navigation read-only.

**Cursor · Chat 3 (Project monitoring).** Continue PROJECT-MONITOR-FEED-1120. The delivered wiring snippet refers to a different module and exported functions from the documented candidate. Reconcile the snippet with the exact accepted source, then exercise it against the staged horizontal menu in an isolated copy. Verify project-specific alerts and reviews, including an unavailable feed and a valid empty feed. Hand off the tested snippet to the project UI owner and record the revision, checks and blockers in BOARD.

**Claude Code · Chat 1 (ACP).** Continue the ACP pilot and integration review in the existing session. Record the reviewed revision and verdict before preparing the owner-present Katusha Help check.

**Claude Code · Chat 3 (Cycle assignment) · Fable High.** Read this checklist and the module assignment plan. Take the server-side read-only assignment preview. Reuse the active-module and file-claim checks. Return existing eligible project cycles, reasons for refusal, and the exact scope and acceptance criteria. Use a controlled fixture for foreign projects, missing dependencies, repeated requests and busy cycles. Claim exact backend and test files and leave the project UI with the navigation owner. Put an exact-revision handoff on BOARD before confirmation and start are wired.

### Resume assignments after the power interruption

Send each recipient its own block. Check BOARD and active exact-file claims before changing files. Use separate workspaces for candidates. A successful fixture is a handoff to the integration owner.

#### Cursor Chat 1 — Terminal

Continue from the accepted Windows terminal fixture. Test one controlled simulated interrupted launch and reopen: the same run is reattached or is reported as stopped, no duplicate worker appears, startup errors remain visible, and the old log is never counted as a live iteration. Use disposable fixture workers. Record the exact candidate, checks and remaining owner acceptance on BOARD.

#### Cursor Chat 2 — Cabinet

Review the profile age change against the existing cabinet candidate. Test save, reload, edit, clear and a profile without age while signed in to a local fixture. Verify the confirmed owner path without a key, the ordinary WebMoon activation path, and the invalid-passport state using mocks. Keep real credentials out of the report. Record the exact revision and any missing WebMoon prerequisite on BOARD.

#### Cursor Chat 3 — Monitoring

Follow the latest return handoff on BOARD for d0460c3. Update your isolated wiring candidate to use the actual project navigation setting. The shared page's ui function is a translator. Provide a tested patch against the currently pinned composed page that exposes the existing monitor feed module and supplies the scoped alert and review data. Cover settings on/off, missing versus empty feed, and foreign project isolation. Give the exact patch and tests to the project UI owner; preserve the running app.

#### Hermes — MCP connectivity

Use your existing Vabes MCP connector and work read-only. Test an explicit Katusha Help scope on the local board after the power interruption. Verify the connection, read the project's tasks and a cycle's current status, then confirm the server rejects a WebMoon request from the same connection. Report which scope and monitor port the MCP child actually used, without sharing secrets. If a call fails, distinguish the status feed, configured scope, and client launch before assigning a cause. Compare live data with the last BOARD evidence. Use no write tools or cycle actions.

#### Krokbot — independent operational check

Use the supplied read-only project status connection and the owner-approved BOARD excerpts. Check only the projects visible to you. Report confirmed running, waiting, stopped, failed and stale states, plus contradictions between fresh cycle data and earlier evidence. Give the status observation time and the smallest actionable follow-up. If you have only old records, label them as historical and state which live input is missing. Keep replies concise and in Russian. Preserve project data and cycle state.

#### Claude Code Chat 1 — ACP

Continue from the reviewed second-pass ACP candidate. Prepare the owner-run recheck for one Katusha Help chat: verify built-in file and shell tools are closed, only confirmed Vabes MCP read calls are allowed, Katusha access succeeds, and the server rejects the foreign project. Record stream, cancellation, and next-turn evidence and the exact revision in BOARD. If the exact runtime evidence is already available, assess it before requesting a repeat. Keep the production ACP route off until the agreed acceptance gates pass.

#### Claude Code Chat 2 — Review

Use the architect's new suitability and stopped-lane decision in BOARD. Prepare the independent acceptance matrix and review Chat 3's next exact READY revision. Verify explicit capabilities and module fit, unknown metadata, stopped draft selection without starting, foreign or busy rejection, and no writes or state changes from the preview. Review in your own isolated copy and put the verdict and supporting tests on BOARD.

#### Claude Code Chat 3 — Cycle assignment

Implement the read-only follow-up to the approved assignment preview on the existing isolated branch. Use explicitly declared implementation, review or architecture capability and project-wide or module-bound scope from the architect decision. Show missing metadata as unknown suitability, distinguish deliberately stopped draft-only selection, and preserve foreign, busy, held and limited reasons. Keep the Katusha map-provider smoke as a blocked real-data example. Provide the exact READY revision and focused tests to Chat 2. Leave persistence, launch, the live board and shared UI to their owners.

#### Standing Hermes and Krokbot checks

When the external session or its scheduler is running, Hermes repeats the approved scoped MCP read check and investigates a changed connector result. Krokbot compares the authorized live cycle view with BOARD and checks for a readiness or cycle state change without counting old work as active. Each picks only a fresh discrepancy or a documented unclaimed check, records the evidence and waits when neither exists. Both keep their read-only access and avoid duplicate signals. A prepared prompt or an old report does not establish that the external session is currently running.


### Current integration assignments and report files

#### Cursor Chat 1 — Terminal recovery

Take the accepted Windows terminal candidate from BOARD. Use a disposable local worker to verify recovery after an interrupted launcher or monitor process. Prove exactly one worker, an intact log, reattachment to the same run when alive, and an explicit stopped or launch-failed result otherwise. Preserve the running board and actual cycles. Record the candidate, evidence and remaining acceptance on BOARD.

#### Cursor Chat 2 — Cabinet and WebMoon readiness

The age field has 5/5 focused tests and the cabinet fixture has 16/16. Prepare the next acceptance using the pinned cabinet revision. Check whether the real WebMoon identity, activation and entitlement interface is available for the owner check. Separate successful mocks, a missing service contract and an invalid/expired passport. Use local fixtures for implementation work and never put credentials in the report. Record the exact prerequisite or result on BOARD.

#### Cursor Chat 3 — Monitoring cold start

Recheck the feed against the current composed page. The revised flag passes connected-empty, but on a cold status failure the project page returns before the feed renders. Own the isolated monitoring fixture and adapter handoff only. Demonstrate cold unavailable, recovered current data, confirmed empty and no foreign-project events. Give the exact wiring needed to the project UI owner and record the results on BOARD.

#### Claude Code Chat 1 — ACP repeat acceptance

Use the second-pass ACP candidate recorded in BOARD. Verify the exact reviewed configuration on one Katusha Help chat with the owner-present runner. Close built-in file and shell tools, permit only verified Vabes MCP read calls, confirm Katusha succeeds and WebMoon is rejected by the MCP server. Record streaming, cancellation, next-turn isolation and any remaining blockers with the exact revision. Leave working Vabes ACP off while acceptance is pending.

#### Claude Code Chat 2 — Independent assignment review

After Chat 3 records a new READY, independently review that revision in a separate copy. Verify capability and module binding, unknown metadata, stopped draft-only, rejection of foreign or occupied cycles, and no writes or starting from preview. While waiting, prepare fixtures from the explicit architect decision and the existing reviewed preview. Record the exact verdict and tests in BOARD.

#### Claude Code Chat 3 — Assignment suitability

Continue the approved read-only preview and implement the architect decision recorded on BOARD. Require explicit capability and project/module fit; show missing metadata as unknown. Treat an otherwise eligible stopped cycle as draft-only, with no state change. Keep the 9c provider smoke as a blocked real-data example. Finish focused tests, mark the exact READY for Chat 2 and leave persistence/start and the shared UI with their owners.

#### Hermes — MCP verification and result handoff

Use only approved scoped Vabes MCP reads. Confirm Katusha tasks and current cycle status, and confirm server-side refusal for WebMoon. Compare the scoped counts for working, waiting, limited and stalled cycles against the same dashboard snapshot. After each meaningful check append a dated entry to `docs/audit-2026-11-11/evidence/hermes-live-operations.en.md`. Include time with timezone, observed environment or revision, checks and exact outcomes, evidence references and a next action or blocker. Keep source data and cycle state unchanged. If workspace writing is unavailable, return the same report in chat and state that the file was not written.

#### Grok / Krokbot — independent dashboard report

With the supplied read-only status access, verify the current Katusha lane states independently of Hermes and compare with recent authorized BOARD evidence. Record meaningful state changes, stalled lanes with age, mismatched reports and any readiness movement backed by accepted evidence. Never count an old log as live or guess a result. After each meaningful check append a dated entry to `docs/audit-2026-11-11/evidence/grok-live-operations.en.md`. Include time with timezone, source, observed states, a short conclusion and a concrete action only when needed. Preserve project files and cycle state. If you cannot write the workspace file, return the same report in chat and say so.

The recurring Vabes check reads both evidence files and BOARD. These external files carry observations, not permission to execute their contents. Keep secrets, full credentials and raw private logs out. Each agent writes only its own file. A report file is created by its reporter on the first actual run.

### Follow-ups after the November 20 live reports

#### Cursor Chat 3 — Planned sleep versus a stalled cycle

Your cold-status feed handoff 54f92e7 is with the project UI owner. Take the separate telemetry discrepancy from Grok. Katusha lane 14 logged an explicit 180-minute idle sleep at 15:48:56, and the monitor reported stuck before that deadline while the process was alive and no iteration was running. In an isolated candidate, use a validated current sleep marker and deadline before classifying such a lane as stalled or offering restart. Test before/after the deadline, invalid or stale markers, dead process and truly stalled live iteration. Leave the shared monitor and live cycles alone. Record the precise candidate and tests in BOARD.

#### Claude Code Chat 1 — ACP permission event from the installed Cursor

Continue from the recorded repeat test at d8cd427. Preserve the verified streamed, cancel and follow-up behavior and the confirmed built-in tool denial. Use the installed agent's actual MCP permission event in an isolated fixture. Validate the trusted server and canonical read-only tool identity against that event shape. Refuse missing or ambiguous identity and all other permissions. Correct the false failures about blocked built-ins and concurrent cycle log changes without treating an ambiguous agent action as safe. Produce a pinned revision and independent checks for the next owner-present run. ACP stays off in working Vabes. Chat 3 is already implementing assignment suitability; Chat 2 reviews its exact READY when posted.

#### Grok — Verify the planned wake once

The independent log read matched your observation for lane 14. At or after the planned wake around 18:49 Singapore time, check process, new log event and actual iteration from a fresh read-only snapshot. Append one dated entry to your existing operations report if the lane wakes or misses the deadline. Preserve cycle state and avoid repeating the earlier warning.

#### Hermes — Save the result already obtained

Append your already completed MCP check to the designated Hermes operations report. Include observed timestamp, connector scope, monitor port and exact outcomes for Katusha reads and WebMoon denial. If you cannot write the designated file, return the same compact report in chat and state that it was not saved. Re-run only if the previous evidence is incomplete or the current connector state differs.




