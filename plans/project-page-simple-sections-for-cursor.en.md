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

**Old ids.** `plan`, `chat`, `journal` → «Обзор»; `planning` → «План» › «Планирование»; `module-card`, `assign` → «План» › «Модули»; `plan-journal` → «План» › «История»; `cycles` → «Работа» › «Циклы»; `execution` → «Работа» › «Исполнители»; `alerts` → «Работа» › «Тревоги и защита»; `merge` → «Приёмка» › «В main»; `board` → «Приёмка» › «Уровни»; `standards`, `evidence` → «Приёмка» › «Стандарты»; `files`, `terminal` and every `knowledge-*` → «Материалы». An unknown id → «Обзор».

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
