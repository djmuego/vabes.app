# ARCH-SCOPE-1 — the architect chat in Vabes reads the status of every project and every cycle (wish W206)

Priority: P0 (the owner showed the failure to the architect on 2026-11-18, 20:46) · Strong reviewer required: it widens what the architect chat may read · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What the owner sees

In the architect chat inside Vabes (agent Ada, route Claude Code) he asks to check the cycles of another project. The answer: `vabes_cycle_status` returned «Cycle is not available in this connector scope» for all six requests (cycles 16, 17, 18, 1000, 1001, 1002, project `webmoon`), and the architect asks him for "the exact project key" or a path to the logs. The same day another chat wrote on BOARD in his name (17:50, "ADD to ARCH-MCP-ALLOW-1") that the architect chat sees one project while the board has five projects and 24 cycles. He wants the architect to see all of it without questions back.

## Cause (code of the live folder, checked on 2026-11-18)

1. `app/lib/planning-architect-cli.mjs:507-521` — the CLI child of an architect chat gets `VABES_MCP_ALLOWED_PROJECTS` = the keys of the chat's project scope, `vabes` when there is none.
2. `app/owl-brain.mjs:713-721` — that scope is the chips «Проекты для архитектора» when the page sends them, otherwise the one current project; only `context === 'meta-architect'` gets all projects. `resolveArchitectProjectScope` (`app/lib/planning-architect-scope.mjs`) falls back to the first project of the list.
3. `app/lib/vabes-mcp-board-status.mjs:14-25` — every status tool drops the projects and cycles outside that list. A chat scoped to one project sees one project.
4. Same file, `:89-97` — `vabes_cycle_status` finds a cycle only by the pair (project key, number) and gives one sentence for "this number belongs to another project" and for "no such number". Cycle numbers are unique on the board: 1–20 in `app/lanes.json` (16–18 are Vabes, 6–10 WebMoon), registry cycles from 1000 (`app/project-registry.mjs:52`).
5. No tool lists cycles. `vabes_board_status` without a project returns counts only (`:31-41`), so the architect guesses numbers and keys.

## Goal

In every architect chat the status tools show all projects and all cycles of the board, read-only, whatever project the chat is scoped to. The architect can list them and never needs a key or a number from the owner. Files and notes stay inside the chat's scope.

## Scope

1. **A status scope, separate from the work scope.** `app/lib/vabes-mcp-board-status.mjs` reads a new variable `VABES_MCP_STATUS_PROJECTS` for the three status tools (`vabes_board_status`, `vabes_project_tasks`, `vabes_cycle_status`): `*` or a comma list, the syntax of `VABES_MCP_ALLOWED_PROJECTS`. Not set: it equals `VABES_MCP_ALLOWED_PROJECTS`, so every other user of this module (the external connector, AUD-12) answers as today. `app/lib/planning-architect-cli.mjs` sets `VABES_MCP_STATUS_PROJECTS: '*'` for the architect child in both modes and leaves `VABES_MCP_ALLOWED_PROJECTS` as it is.
2. **The work scope does not move.** `vabes_workspace_list`, `vabes_workspace_read_text` (`app/lib/project-workspace-file-guard.mjs:47-50`) and `vabes_project_note` (`app/lib/vabes-mcp-actions.mjs:24-27`) keep answering by `VABES_MCP_ALLOWED_PROJECTS` alone. The note reaches its project check through the status reader today: make that check use the work scope explicitly, so that the new variable can never open a write.
3. **The list of cycles.** `vabes_board_status` without `project` returns in addition `cycles`: one row per cycle in the status scope — `project` (key), `number`, `name` (the cycle's label), `role`, `vendor`, `state` — sorted by project, then number; at most 200 rows, with `cyclesTruncated: true` beyond that. The counts under `lanes` stay. No path, no launcher, no log text and no configuration in any field.
4. **A cycle by its number.** In `vabes_cycle_status` the argument `project` becomes optional (schema and handler in `app/lib/vabes-mcp-builtin-server.mjs`). The cycle is found by its number inside the status scope. When `project` is given and is not the cycle's project, the answer is still the cycle's status, with its true `project` key and a `note` that says which project the cycle belongs to. A number that does not exist in the status scope: `error: 'No cycle with this number'` plus `cycles` — the numbers that exist, grouped by project key, at most 200. A cycle outside the status scope gets the same answer as a number that does not exist.
5. **Errors that help.** An unknown or out-of-scope project in `vabes_board_status` or `vabes_project_tasks` returns, next to the present error text, `projects` — the keys and names in the status scope.
6. **Keys in any letter case.** In the three status tools the `project` argument is trimmed and lower-cased before it is compared (`WebMoon` finds `webmoon`; registry and legacy keys are lower-case).
7. **Names.** A project's name in every answer is the one `/api/status` carries in `projects[].name` — the name on the board (today «Катюша Help» for the key `pulsatoria`), never the `project` label of a cycle row. Add the test; if the board page shows another name for a key than `/api/status` carries, stop and report where the page takes it.
8. **One line for the architect.** On the channel that gets the MCP configuration (Claude today), the prompt of an architect chat gains one line, Russian and English, after the scope lines: «Статус любого проекта и цикла на табло доступен всегда: `vabes_board_status` без аргументов — список проектов (ключи) и циклов (номера), `vabes_cycle_status` — один цикл по номеру. Не спрашивай у владельца ключи и номера.» / "The status of every project and cycle on the board is always readable: `vabes_board_status` without arguments lists the projects (keys) and cycles (numbers), `vabes_cycle_status` reads one cycle by its number. Do not ask the owner for keys or numbers." No such line on a channel without the MCP configuration.

## Out of scope

Files and notes of projects outside the chat's scope. Any new tool: the server keeps nine tools and the allow lists of `app/lib/architect-cli-mode.mjs` are not touched (ARCH-MCP-ALLOW-1). MCP for the Codex and Cursor channels (`..\evidence\ARCH-MCP-ALLOW-1.en.md`). The chips «Проекты для архитектора», the working folder of a chat, `/api/status` itself. Starting or stopping a cycle through MCP — never. The folder `MCP\` and its bundles are not rebuilt and not touched. `app/index.html` is not touched.

## Base, branch, mode

IMPLEMENT, Lane-K. Branch `cursor/ARCH-SCOPE-1`; base by section 7 of `LANES-RUN.en.md`. Files expected: `app/lib/vabes-mcp-board-status.mjs`, `app/lib/vabes-mcp-builtin-server.mjs`, `app/lib/vabes-mcp-actions.mjs`, `app/lib/planning-architect-cli.mjs`, their tests. Name the exact files in the CLAIM.

## Tests

Status objects are fixtures and `fetchImpl` is injected: no network, no real board.

- Status scope: with `VABES_MCP_STATUS_PROJECTS='*'` and `VABES_MCP_ALLOWED_PROJECTS='vabes'` all five fixture projects and all their cycles are listed; with the new variable not set, only `vabes` — the answers of today, apart from the added `cycles`.
- The list: order, fields, the limit of 200 with the flag, names from `projects[].name`, no `dir` and no `launcher` anywhere in the output.
- A cycle by number: without `project`; with a wrong `project` (status, true key, note); a number that does not exist (error with the numbers); a cycle outside a list-form status scope is indistinguishable from a missing one.
- Key case: `WebMoon`.
- The work scope: with status `*` and allowed `vabes`, `vabes_workspace_list` for `webmoon` answers `project-not-allowed`, and `vabes_project_note` for `webmoon` is refused and writes no file. Mutation: a note check that reads the status scope fails a test.
- The child environment of the architect carries `VABES_MCP_STATUS_PROJECTS='*'` and an unchanged `VABES_MCP_ALLOWED_PROJECTS` for a one-project, a several-project and an all-project scope.
- The prompt line: present on the Claude channel in Russian and English, absent on the others.
- The server still lists nine tools; the schema of `vabes_cycle_status` requires `cycle` only.
- The whole suite inside `app\`, 0 net-new.

## Acceptance (PASS), owner-present after apply

1. In the architect chat on the Claude route, advice mode, with the chips «Проекты для архитектора» on Vabes only: «Покажи все проекты и циклы на табло» — the answer names all projects of the board and their cycles with numbers and states; it matches the board.
2. In the same chat: «Что сейчас делает цикл 8?» (a WebMoon cycle) — state, model and last result, and no question back about keys.
3. In the same chat: «Прочитай README проекта WebMoon» — the architect says that the files of that project are outside this chat's scope.

## Stop conditions

`/api/status` lacks a field that item 3 or 4 needs: report which, add nothing to `/api/status`. The name on the board comes from a place other than `/api/status`: report where, add no second source of names.
