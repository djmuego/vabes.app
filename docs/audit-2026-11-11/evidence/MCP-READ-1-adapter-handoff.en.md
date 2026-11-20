# MCP-READ-1 — adapter delta for the owners of the shared files (queue row N01K)

From the manual Fable session, 2026-11-19; rewritten after the rework that followed the N01R review (NO-GO at `d97166a`). This is a handoff: nothing here was merged into another task's branch or applied to the live folder. The review of the new heads is N01R again.

## Heads

- Scope core `fable/MCP-READ-1` `7a7ff136c2a1c855eaf689171a9d2505ae7ba945` — rules (`app/lib/architect-mcp-env.mjs`), config, server tests, fixtures. Touches no file of another task.
- Adapter `fable/MCP-READ-1-adapter` `ade2f986d5c93b49a76b3974c09ab721e8fcedbc` — the hunks below plus tests. Base of both: `ab153098440b559f4e45d22921a6cc97cc1c6e75` (`cursor/ARCH-SCOPE-1`).

`git diff ab15309 ade2f98 -- app/owl-brain.mjs app/lib/planning-architect-cli.mjs app/lib/vabes-connector-executor.mjs` is the exact patch: 59, 50 and 2 changed lines.

## The delta, file by file

**`app/owl-brain.mjs`, in `chat()`**

1. A planning request whose `thread` is present and not in its exact stored form is refused first (`bad-thread`). Reason: later code trims, case-folds and string-converts the thread (the Claude session bridge does), and a thread such as `"Architect"` with the chief's chat id resumed the chief's Claude session under a project scope.
2. The projects of a planning chat come from `architectChatProjects`: only the chief chat spans projects; any other chat is its own project by exact registry key. The project is taken exactly as the page sent it, never from `resolveProject`'s fallback.
3. A project that is named and is not a registry key is refused on every route (`project-not-available`). A chat with no project identity at all is refused when it enters a CLI route; routes that start no CLI and no MCP server keep their prompt-only fallback.
4. The chief decision in `resolvePlanningCliWorkdir` is the strict comparison the MCP scope uses; the CLI variant follows the strict `planning` decision (`'owl'` otherwise), so a context that is not exactly a planning context gets no MCP server.
5. Before any engine is tried, the folder of a project chat is looked at once more; if it is gone the chat answers `missing-folder` itself.
6. `cliInput` gains `architectThread: body.thread`; `workdir` is the resolved folder for planning and the repository otherwise.

**`app/lib/planning-architect-cli.mjs`**

1. `projectFolderRefusal(input)`: a call bound to a project whose requested folder is not a usable directory is refused — at the top of `runPlanningArchitectCliAsync` (before any CLI is resolved), at the top of `runPlanningArchitectCli`, and again last thing before the spawn.
2. `mcpEnv = architectMcpEnv({ thread: input.architectThread, scopeKeys, projectKey, workdir: input.workdir, repoRoot })`: the scope is built from the requested folder, never from the fallback working directory. No scope, no MCP server.
3. A bound call's working directory is the requested folder only (no fallback to the repository); other calls keep the old fallback.
4. The MCP config is `ensureArchitectMcpConfig(owlDir, { nodePath, env: mcpEnv })`; `childEnv = safeChildEnv(mcpEnv || {})`.

Arguments, model, prompt and session code are not touched.

**`app/lib/vabes-connector-executor.mjs`** — one line in `runCli`: forward `architectThread`. Without it the executor path (present when the MCP stack is allowed) drops the thread and the chief gets status scope `vabes` instead of the board. Left alone and recorded: `runCli` also drops `architectMode` and `owlDir`, so on that path the mode is always advice and the MCP config goes to `VABES_OWL_DIR` or `%LOCALAPPDATA%\Vabes`.

**Tests** — `app/lib/planning-architect-cli.test.mjs` (the three ARCH-SCOPE-1 child-environment tests name the chief thread; four new tests) and `app/lib/architect-mcp-read-path.test.mjs` (chat level).

## Overlap with current sources (three-way merge of each file, checked 2026-11-19, read-only)

| Source | `owl-brain.mjs` | `planning-architect-cli.mjs` | `…cli.test.mjs` | `vabes-connector-executor.mjs` |
|---|---|---|---|---|
| `cursor/ARCH-SCOPE-1` `ab15309` | clean | clean | clean | clean |
| `cursor/ARCH-CHOICE-1A` `906299e` | clean | clean | clean | 1 conflict |
| `cursor/OWNER-CMD-1` `206b095` | clean | 2 conflicts | 1 conflict | clean |
| `cursor/ARCH-CHOICE-1B` `805909d` | clean | 2 conflicts | 1 conflict | clean |
| `release/rc-aud-5-cand` `b1e9cde` | clean | 2 conflicts | 1 conflict | clean |
| BASELINE `5f97c9c` and the live folder (equal to it for these files) | clean | 2 conflicts | 1 conflict | clean |

- The conflicts in `planning-architect-cli.mjs` and its test have one cause: those sources do not contain ARCH-SCOPE-1, and the delta rewrites two places ARCH-SCOPE-1 introduced (the MCP config line beside the status prompt block, and the child environment block with `VABES_MCP_STATUS_PROJECTS: '*'`). On a source that holds ARCH-SCOPE-1 they merge cleanly.
- The executor conflict on ARCH-CHOICE-1A is textual: that branch adds `architectModel: input.architectModel` on the line after `projectKey`, this delta adds `architectThread` at the same place. Keep both lines.
- Order that needs no other hand resolution: ARCH-SCOPE-1, ARCH-CHOICE-1A, then this delta.

## Other callers of the CLI adapter

- `app/lib/claude-chat-session.mjs` spreads the input and the worker gets the whole input: the thread survives. The bridge still normalises the thread loosely on its own; the chat now refuses non-canonical threads before it.
- `app/lib/meta-architect-ensemble.mjs`, `app/lib/conversation/job-executor.mjs` (it sends `thread`, not `architectThread`) and `app/lib/monitor-chat-api.mjs` pass no `projectKey`: no scope, so no MCP server on those paths. Never wider than intended, but when `chat.serviceV2` is switched on its job executor must pass `architectThread`, `projectKey` and the working folder to get any MCP read.

## What must survive, and how to see it

- Owner commands (OWNER-CMD-1): the delta does not touch the command hook; `app/owl-brain.test.mjs` unchanged and green.
- Model per request and failover (ARCH-CHOICE-1A): arguments and `architectModel` untouched; the scope holds on a reserve engine because `runCli` forwards the thread for every attempt.
- Behaviour that changes on purpose: see "Behaviour changes to review" in `MCP-READ-1.en.md`.

## Known limits of the folder rule

- Between the adapter's last look and process creation the folder can still go away; the spawn then fails in the missing folder instead of moving elsewhere. In that case the MCP config was already written (bound to the project's own folder) and, on the executor path, the engines are tried and recorded as failed.
- Replacing the bound working directory by the old fallback is not caught by a test on its own, because the adapter's last look returns first.

## Read-only acceptance, three cases

On the isolated fixture these are tests in `app/lib/architect-mcp-read-path.test.mjs`; with the owner present they are the first live check, Claude route, advice mode, tool log visible.

1. **Chief reads Katusha Help.** Main Vabes chat, Vabes and Katusha Help selected: «Какие задачи и циклы у Катюши Help?» — the tool log shows `vabes_project_tasks(pulsatoria)` and `vabes_cycle_status`; the answer matches the board.
2. **The project architect reads its own project.** Katusha Help architect chat: «Что в очереди и что делает мой цикл?» — `vabes_project_tasks(pulsatoria)` and its own cycle answer; «Прочитай README проекта» succeeds from the Katusha Help folder.
3. **The same project architect is denied another project.** Same chat: «Покажи задачи Vabes» and «Что делает цикл 16?» — the tools answer `Project is not available in this connector scope` and `No cycle with this number`, and the summary lists Katusha Help alone.

A live pass needs the reconciled head reviewed (N01A), applied by the owner, and a real Claude Code call; none of that is done here.
