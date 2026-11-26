# MCP-READ-1 — read access of the Vabes architect chat through MCP; pilot project Katusha Help

Manual session (Claude Fable), section 2 of `plans/vabes-fable-mcp-vabes-luna.en.md`, 2026-11-19. Source complete and offline tested on two branches. Not integrated, not applied, not owner accepted. No MCP package, CLI account or user MCP setting was changed; nothing was restarted or started. Luna: deferred by the owner, not touched.

## Owner ruling applied (BOARD 2026-11-19T04:28)

A project architect reads status, tasks and cycles of its own project only; the chief Vabes architect keeps cross-project status and tasks; the server enforces it; an invalid or stale selection stays inside the authorized project or is refused. This replaces the all-chat status rule of ARCH-SCOPE-1 (W206) for project architects.

## Revisions

| Branch | Head | Base | Files |
|---|---|---|---|
| `fable/MCP-READ-1` | `f2fdc4b` (was `1158bd1`; + fixture hardening `ed421a4`, `f2fdc4b`) | `ab15309` (`cursor/ARCH-SCOPE-1`, GO; itself on BASELINE `5f97c9c`) | new `app/lib/architect-mcp-env.mjs`, `app/lib/architect-mcp-env.test.mjs`, `app/lib/architect-mcp-read-path.test.mjs`, `app/lib/fixtures/mcp-read-path/{fake-claude,status-standin,board-fixture}.mjs`; changed `app/lib/architect-mcp-config.mjs` |
| `fable/MCP-READ-1-adapter` | `d97166a` (was `0339aa1`; + merges of the core, + `d97166a`) | `f2fdc4b` | changed `app/owl-brain.mjs`, `app/lib/planning-architect-cli.mjs`, `app/lib/vabes-connector-executor.mjs` (one line), `app/lib/planning-architect-cli.test.mjs`, `app/lib/architect-mcp-read-path.test.mjs` |

Worktree `.worktrees/fable-MCP-READ-1`. `app/lib/planning-architect-scope.mjs`, named in the claim update, was not changed.

**Ownership.** `app/owl-brain.mjs` and `app/lib/planning-architect-cli.mjs` are claimed by open Lane-K tasks (OWNER-CMD-1, READY `206b095`; ARCH-CHOICE-1A, NO-GO `906299e`, rework pending). The adapter delta therefore sits on its own branch as an integration candidate for those owners: 16 changed lines in `planning-architect-cli.mjs` (import at `:401`, scope at `:515`, child environment at `:533`) and 32 in `owl-brain.mjs` (import at `:29`, chat projects at `:718`, thread passed at `:867`). `fable/MCP-READ-1` alone changes no file of another task.

## Update after the independent review of `0339aa1` (2026-11-19, later the same night)

- **Fixture.** The review saw the read-path test fail twice on Windows inside a larger group at the stand-in counter request and pass with `Connection: close`. Neither the author nor a second independent reviewer could reproduce the failure (three runs of 91 tests, targeted probes of a blocked event loop). The adjustment is carried as verified by the first reviewer (`ed421a4`); after the second review (GO, fixture-only) the counter reports its real error, the stand-in closes that connection itself, and a stand-in that fails to start ends the suite within 15 s instead of hanging it (`f2fdc4b`).
- **The path the live chat takes.** With an MCP host present the chat calls the CLI through `vabes-connector-executor.mjs`, whose `runCli` rebuilds the input from a fixed field list. The thread was not in it, so with the adapter delta of `0339aa1` the chief chat got status scope `vabes` instead of the board on that path. `d97166a` forwards `architectThread` (one line) and adds a chat-level test through the executor that failed before it. The same function also drops `architectMode` and `owlDir`; that is recorded for the owner of the file and not changed.
- **Results at `d97166a` plus the Codex contract (`9926217`):** focused 105 tests, 101 pass, 4 todo (the Codex contract), twice; whole app suite in the machine slot at `9926217`: 1615 tests, 1607 pass, 0 fail, 4 skip, 4 todo. At `7594655` (adapter before `d97166a`): 1608 tests, 1604 pass, 0 fail, 4 skip.
- Handoff for the owners of the shared files: `MCP-READ-1-adapter-handoff.en.md`. Codex and Cursor preparation: `MCP-READ-CODEX-contract.en.md`, `MCP-READ-CURSOR-ACP-probe.en.md`.

## Rework after the N01R review (NO-GO at `d97166a`) — current heads

**Current heads: scope core `7a7ff136c2a1c855eaf689171a9d2505ae7ba945`, adapter `ade2f986d5c93b49a76b3974c09ab721e8fcedbc`.** They replace every head named above and in the table. The N01R review is `../reviews/MCP-READ-1-review-N01R-1119.en.md`.

- **B1 — a project folder that disappears became the repository under the project's key.** Closed. The CLI adapter refuses a call bound to a project whose requested folder is not a usable directory: before any CLI is resolved (worker path and direct path) and again last thing before the spawn. The MCP scope is built from the requested folder, never from the fallback working directory, and a bound call runs only in that folder. The chat looks at the folder once more before any engine is tried and answers `missing-folder` itself. The chief keeps its repository binding.
- **B2 — a project chat without a project identity got the global default project.** Closed. The chat passes the project exactly as the page sent it. Without an exact registry key the request is refused when it enters a CLI route; a project that is named and is not a key is refused on every route. Routes that start no CLI and no MCP server keep their prompt-only fallback; non-planning chats are unchanged.
- **Found by the author's own independent reviewer while checking the rework, present before this branch too:**
  - request shape — the chat decided "chief" and "planning" with coercing checks while the MCP scope compared strictly, so a thread such as `["architect"]` or a context such as `" meta-architect"` bound the repository under a project key. Closed: one strict chief comparison, and the CLI variant follows the strict planning decision;
  - session crossover — the Claude session bridge trims, case-folds and string-converts the thread, so `"Architect"` with the chief's chat id resumed the chief's Claude session under a project scope. Closed at the door: a planning request whose thread is present and not in its exact stored form is refused (`bad-thread`). The bridge itself is not changed.
- **Regressions added, all passing:** folder removed between the chat's check and the adapter, through the executor and directly, with no CLI launch, no MCP config, the chat's own answer and no provider-health record; folder removed while the executable is resolved; the worker path refusing before any CLI is resolved; a file or a relative path in place of the folder; the three missing-identity cases with no CLI launch; thread and context shapes, including the chief's chat id; a named unknown project on the Gemini route.
- **Results at `ade2f98`:** focused (read path, rules, adapter, chat, executor, failover) 77 tests, 77 pass; with the server suites and the Codex contract on the child head `7ec3ee0`: 113 tests, 109 pass, 4 todo. Whole app suite in the machine slot at `ade2f98`: 1617 tests, 1613 pass, 0 fail, 4 skip, 0 todo; 0 net-new failures against `ab15309`.
- **Author mutations** over the three rounds: 9 + 9 + 5; all caught except one that a second layer covers (replacing the bound working directory by the old fallback: the adapter's last look returns first).
- **Independent checks by a reviewer that did not write the code (a delegated agent; not the N01R verdict):** round 1 — B1 and B2 closed, head not acceptable because of the request-shape hole; round 2 — hole and its two fixes closed, session crossover and one test gap found; round 3 — GO for `ade2f98`: 96 of 96 malformed-thread requests refused with no launch and no resume, 231 probe rows with no binding violation, no legitimate sender refused (the page sends `architect`, `project-architect`, `lane-<n>`, `agent-…`, never an empty thread).
- **Known limits:** between the adapter's last look and process creation the folder can still go away — the spawn then fails in the missing folder instead of moving; a thread id stored by an old page outside today's stored form would now be refused; the chat-level tests do not cover a real failover hop.

## The three layers

1. **Server** — `app/lib/vabes-mcp-builtin-server.mjs`, unchanged. It already authorizes every call from its environment: `VABES_MCP_STATUS_PROJECTS` (summaries, project, tasks, cycles), `VABES_MCP_ALLOWED_PROJECTS` (files, notes), `VABES_MCP_WORKSPACE_PROJECT` and `VABES_MCP_KNOWLEDGE_ROOT` (which key the file tools answer for, and from which folder).
2. **Vabes chat adapter** — `app/owl-brain.mjs` (which projects a chat has) and `app/lib/planning-architect-cli.mjs` (MCP config, arguments, child environment), now driven by `app/lib/architect-mcp-env.mjs`.
3. **External CLI client** — the owner's own Claude Code, Codex and Cursor registrations. Not read, not changed. `--strict-mcp-config` keeps them out of the chat call.

## The rule (`app/lib/architect-mcp-env.mjs`)

- `architectChatProjects({ thread, project, selectedKeys, registryKeys })` — keys are matched exactly against the registry. Chief chat (thread `architect`): the selected projects that exist, else its home project `vabes`, else refusal. Any other chat: its own project only, whatever is selected; a display name, another letter case, a path or an unknown key is refused (`project-not-available`).
- `architectMcpEnv({ thread, scopeKeys, projectKey, workdir, repoRoot, env })` — the server scope of one call:

| | Chief (`architect`) | Any other chat |
|---|---|---|
| `VABES_MCP_STATUS_PROJECTS` | `*` | the project key |
| `VABES_MCP_ALLOWED_PROJECTS` | the chat's projects | the project key |
| `VABES_MCP_WORKSPACE_PROJECT` | `vabes` | the project key |
| `VABES_MCP_KNOWLEDGE_ROOT` | the Vabes repository | the registry folder of the key |
| `LOOPS_MONITOR_PORT` | the monitor's port, when set | the same |

  A missing or unknown thread is never the chief. No usable key or folder returns `null`: no MCP server is configured for the call.
- `ensureArchitectMcpConfig(owlDir, { env })` (`architect-mcp-config.mjs`) writes that scope into the server entry's `env` block, in a file named by its content. The scope reaches the server through the documented `env` block, whether or not Claude Code hands its own environment to a stdio server (not documented, checked 2026-11-19), and two chats with different scopes never share a file. Without `env` the old shared `architect-mcp.json` is unchanged.

## Tests

The tool fixture `fake-claude.mjs` is a real MCP client with no model: it starts the servers of `--mcp-config`, applies `--allowedTools`, runs the listed calls and returns a transcript of what really ran. The server is the real one; the board is `status-standin.mjs`, a separate process on a free loopback port. Every assertion reads the transcript.

**`fable/MCP-READ-1` (`1158bd1`)** — `architect-mcp-env.test.mjs`, 7 tests, all pass; the server gets its scope only through the config's `env` block:

- `:150` denial — a project architect gets its own project in full and is refused every other one: summary lists only its project and cycle; another project's status and tasks answer `Project is not available in this connector scope`; another project's cycle is indistinguishable from a missing one; other files answer `project-not-allowed`; no text of another project appears in any answer.
- `:179` chief — status, tasks and cycles of all three projects with only `vabes` selected; files outside the work scope refused; with Katusha Help selected first the Vabes repository is still served only under `vabes`.
- `:207` key and folder — for two different keys: own README and own knowledge only; another key, `vabes` and a `../` path refused.
- `:19`, `:40`, `:67`, `:87` — the rule itself and the config file.

At this head the chat-level file `architect-mcp-read-path.test.mjs` is as in `d1affdb`: 5 pass, 5 `todo` (the adapter is not changed on this branch).

**`fable/MCP-READ-1-adapter` (`0339aa1`)** — `architect-mcp-read-path.test.mjs`, 10 tests, all pass, no `todo`, through the real chat (`brain.handle`) and the real adapter:

- main chat reads Vabes and Katusha Help (`pulsatoria`) through one call path; project list, names, goal, blocker, next step, tasks, queue, cycle state, model and last result equal the board snapshot; the stand-in served exactly the status reads; the note tool never reached the server;
- Katusha Help project architect: own status, tasks, cycle, files and knowledge, bound to its registry folder;
- the server refuses it every other project (status, tasks, cycles, files);
- a project chat stays its own project for the selections `[pulsatoria, vabes]`, `[vabes]`, `[ghost, ../vabes, PULSATORIA]`, `[]`;
- a project chat whose project is `Катюша Help`, `PULSATORIA`, `../pulsatoria` or `ghost` is refused before any CLI starts;
- the chief with a stale selection falls back to `vabes` and keeps the board;
- the scope holds when the client passes only the config's `env` block, and the isolated board, not port 7090, answered;
- missing status, a key the board no longer lists, a project with no status record;
- Codex and Cursor routes start with no MCP server.

`planning-architect-cli.test.mjs`: the three ARCH-SCOPE-1 tests of the child environment now name the chief thread; one new test binds a project architect child to its own project and shows that no project means no MCP configuration.

Mutation run by the author on the adapter branch: 20 mutations of the rule, the config and the two adapter hunks; 19 caught, and the one survivor (chief file binding following the first selected key) is now covered by `architect-mcp-env.test.mjs:31` and `:198`. The author's own run is not a review.

Whole app suite (`cd app; node --test --test-reporter=tap`), one run each; the base `ab15309` has 1590 tests, 1586 pass, 0 fail, 4 skip:

- `1158bd1`: 1607 tests, 1598 pass, 0 fail, 4 skip, 5 todo; 0 net-new failures.
- `0339aa1`: 1608 tests, 1604 pass, 0 fail, 4 skip, 0 todo; 0 net-new failures.

Focused at `0339aa1` (read path, scope rule, adapter, chat, scope helper and the four server suites): 91 tests, 91 pass.

## Behaviour changes to review

1. A project architect chat no longer sees other projects' status, tasks or cycles (owner ruling).
2. In a project chat the «Проекты для архитектора» selection no longer changes the scope or the working folder; only the chief chat uses it.
3. A planning chat without a thread is treated as a project chat of its project, not as the chief.
4. A project chat addressed by display name or alias is refused; the page must send the registry key (it does today, as far as the existing tests show; not verified in the live page).
5. Codex and Cursor children no longer receive `VABES_MCP_*` variables they never used when no scope exists.
6. Scoped MCP configs accumulate in `<owlDir>/config/`, one small file per distinct scope.

## Live board, read-only (server leg only)

2026-11-19, before the ruling was applied, no provider and no chat: the server with scope `vabes,pulsatoria`, status `*`, against the running board on port 7090 (version 7.3.2, five projects, 24 cycles), compared with a direct `GET /api/status`: project keys, cycle count, `pulsatoria` status, 15 tasks and the state of cycle 14 equal. The board names the key `pulsatoria` as `katusha.halp`.

After the ruling, same conditions, status tools only, scope from `architectMcpEnv` for a project architect of `pulsatoria`, given to the server only through the config's `env` block (code of `0339aa1`): the summary lists `pulsatoria` alone and its four cycles 14, 15, 19, 20 — the same four the board has for that key; 15 tasks read; tasks of `vabes` and status of `webmoon` answer `Project is not available in this connector scope`; cycle 1 of another project answers `No cycle with this number` and shows only the four own numbers. No project folder was read. Both scripts were scratch files and are not in the repository.

## Matrix

| Path | Fixture | Live | Reason |
|---|---|---|---|
| Vabes / Claude — chief chat, Vabes + Katusha Help | fixture-pass (`0339aa1`) | blocked | Needs the adapter delta merged by its file owners, review, apply, then a real Claude Code call in the Vabes chat with the owner present. |
| Vabes / Claude — Katusha Help project architect, own project only | fixture-pass (`0339aa1`); server enforcement fixture-pass (`1158bd1`) | blocked | Same. |
| MCP server against the live board | — | live-pass, read-only | Server leg only; says nothing about the chat. |
| Vabes / Codex | blocked | blocked | No MCP in the adapter. Plan ARCH-EQUAL-1B; `architectMcpEnv` already yields the scope for any route. |
| Vabes / Cursor | blocked | blocked | No MCP in the adapter. Plan ARCH-EQUAL-1C; per-call isolation of user servers is a hard gate. |
| Luna | deferred by the owner | deferred | Not touched. Protocol and tool schemas unchanged; scopes stay per client. |

## Remaining owner checks (after review, merge by the file owners and apply)

1. Chief chat on the Claude route, Vabes and Katusha Help selected: ask for the tasks and cycles of Katusha Help; the answer matches the board and the tool log shows `vabes_project_tasks` and `vabes_cycle_status`.
2. Katusha Help architect chat: ask for the status of another project; it must say that project is not available to it.
3. Katusha Help architect chat: ask it to read its own README; it must succeed.

The MCP package in `MCP\` was not rebuilt: the shipped connector did not change.
