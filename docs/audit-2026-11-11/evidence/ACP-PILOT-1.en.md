# ACP-PILOT-1 — opt-in ACP session for one Vabes architect chat

Manual session (Claude), 2026-11-20, owner request in chat; plan `plans/vabes-architect-delivery-day-1119.en.md`, section "MCP live acceptance, ACP sessions and Code Mode", item 2. **Stage (latest): live check owner accepted** on 2026-11-20 for integration `1e410e3` / pilot `236a87b` (see "Repeat live check #2"). Not wired into the live chat, not applied; production ACP off. **Release handoff (one chat, rollback to CLI):** `ACP-PILOT-1-release-handoff.en.md`, integration `d5fe1dc` / pilot `eb42f38a`. The revision table below records the first candidate. Owner note (Russian): `.business/ACP-пилот — сессии архитектора.md`.

## Revisions

| Branch | Head | Base | Content |
|---|---|---|---|
| `fable/ACP-PILOT-1` | `16f562d0a87477065134f03fc2f8c5c31a494acb` | `706f3ed` (`cursor/ARCH-EQUAL-1C-N03`, GO; newest reviewed MCP chain) | new files only: `app/lib/acp/acp-jsonrpc.mjs`, `architect-acp-session.mjs`, `architect-acp-registry.mjs`, `architect-acp-routes.mjs`, `acp-conversation-executor.mjs` and their tests; `app/lib/fixtures/acp/fake-acp-peer.mjs`; `tools/acp-pilot-live-check.mjs` |
| `fable/ACP-PILOT-1-integration` | `bb295cec2ef466cfedd4c3babffc82000ab07785` | the pilot head | wiring for the owner of the conversation service: `app/lib/conversation/service.mjs`, `app/lib/conversation/job-executor.mjs`, `app/lib/monitor-conversation-api.mjs` (+17/−5 lines, unchanged since `4f9e3a9`) and `app/lib/acp/acp-conversation-integration.test.mjs`. Exported as `ACP-PILOT-1-integration.patch` beside this note. |

Worktree `.worktrees/fable-ACP-PILOT`. Pilot commits: `3fadd92` layer, `71952f4` review-1 fixes, `501f81f` conversation route, `ed12588` review-2 fixes, `16f562d` review-3 fixes. Integration: `4f9e3a9` wiring, then merges `941a273`, `bb295ce`.

## Design

Vabes owns chat and project identity, ACP is the session transport, MCP is the tool boundary.

- **`acp-jsonrpc.mjs`** — JSON-RPC 2.0 over child stdio, one message per line; no dependency; finishes on `close`; kills the agent's process tree on Windows.
- **`architect-acp-session.mjs`** — one ACP session for one chat. `resolveAcpBinding` binds it for good to project key, canonical thread, chat id (UUID, lower-cased), the registered folder and the MCP scope of `architectMcpEnv` plus `VABES_MCP_TOOLSET: 'read-only'`; anything missing → `unavailable` with a reason, and the chat keeps its CLI route. `session/new` gets `cwd` = the folder and exactly one MCP server: the Vabes stdio server with that scope.
- **Owner rule for the first pass:** every `session/request_permission` is refused (reject option, else `cancelled`); no fs or terminal capability is advertised; every other client method is answered "method not found". This covers what the agent asks the client. The agent's own built-in file and shell tools are not under client control — see Known gaps.
- **Turns** stream `delta`, `status`, `tool` and end with `final` or `error`. One prompt at a time; a second request for the chat while a turn runs is refused. A tool's returned text is kept in the turn record (bounded), never in live events.
- **Cancel** (`turn.cancel()`, an AbortSignal, or `registry.cancel({ project, thread, chatId })` — the hook for the voice UI): sends `session/cancel`, stops forwarding at once, reports unfinished tools `cancelled`, answers permission requests `cancelled`, waits for the agent's `cancelled` answer up to 5 s; no answer → session broken, agent stopped. A cancel while the chat's agent is still starting stops the turn before its prompt is sent; only the same project and thread can cancel.
- **Late updates:** for another session id, a cancelling or finished turn, or with no turn → counted, never forwarded. After a cancel the next prompt waits for 200 ms of silence (capped at 1 s). Reply content after the agent's `cancelled` answer breaks the session; the next turn gets a fresh one.
- **`architect-acp-registry.mjs`** — at most one live session per chat, reused only for the identical binding digest (project, thread, chat id, folder, route, MCP scope). Broken, closed, still-talking or differently bound sessions are closed and never reattached; a replaced session is stopped; a closed registry attaches nothing and stops sessions still starting. Ownership persisted per chat; a stored agent session is restored with `session/load` only with agent support and an equal digest; a failed load falls back to `session/new`. With `registeredFolder` and `registryKeys` a request cannot choose its folder, its project or the chief's projects.
- **`architect-acp-routes.mjs`** — `fake` (tests) and `cursor-acp`: the installed agent's native Node entry with `acp`, a temporary empty home, the real `APPDATA`/`LOCALAPPDATA` for the existing login, `NO_OPEN_BROWSER=1`, secrets and the Claude login token stripped; a folder with its own `.cursor/mcp.json` refused before anything is created.
- **`acp-conversation-executor.mjs`** — the opt-in route in front of the conversation executor: provider `cursor-acp` only, only while enabled; other providers unchanged; live events only `assistant.delta` and `provider.status`.

## Owner checkpoints asked on 2026-11-20

1. **Late chunks of a cancelled turn stay out of the next reply** — for everything the agent sends up to its `cancelled` answer and for reply content sent right after it (the session is then replaced): tested (`architect-acp-session.test.mjs`, "cancel during a reply…" and "reply text sent after the agent confirmed a cancel…"; the second fails without the guard). **Not closed:** a misbehaving agent that sends reply text later than the quiet window (about 250 ms after its answer, when the next prompt is already out) — the reviewer's probe shows such text in the next reply. It cannot be told apart without per-message ids. The live check measures whether Cursor does this (`suppressed.after-cancel-answer` and `textAfterCancel`).
2. **A failed session restore recovers cleanly** — a stored session the agent cannot load falls back to `session/new` on every later attach; the chat is never locked out (test "a stored session the agent cannot load is replaced…", two rounds).

## Results

Focused, Node 24.20.0, fake agent as a real child process, isolated temp folders, no network, no provider:

- Pilot head: `architect-acp-session.test.mjs` 24, `architect-acp-routes.test.mjs` 4, `acp-conversation-executor.test.mjs` 4 — 32 tests, all pass.
- Integration head adds `acp-conversation-integration.test.mjs` 2; with the existing `conversation/service.test.mjs` and `monitor-conversation-api.test.mjs` the delegated reviewer reported 40 tests, 39 pass, 1 fail — the flake below.
- Author mutations over three rounds: 38 applied; all caught except four kept as second layers (selection scope of a project chat, reuse of a broken session, attach after close, sessions still starting at close) — each guarded by another check that the tests do catch; `prior.close` at replacement was caught only when timing reached it.
- Fixture timings (client overhead, fake agent): time to first text median 15 ms, cancel confirmation median 31 ms; after a cancel the next prompt waits about 200–250 ms by design.
- Whole app suite in the machine slot: base `706f3ed` 1643 / 1639 / 0 fail / 4 skip; `3fadd92` 1659 / 1655 / 0 / 4; `4f9e3a9` 1671 / 1666 / 1 / 4 (the flake); `bb295ce` 1677 / 1673 / 0 fail / 4 skip (second run; the first run on a loaded machine had 3 failures in files this work does not touch — `architect-mcp-read-path`, `planning-architect-cli`, `telegram-settings` — each passed 3 of 3 alone). 0 net-new failures.

### Pre-existing flaky test (not this work)

`app/lib/monitor-conversation-api.test.mjs` — "HTTP send authorisation body limit and SSE catch-up" waits a fixed 500 `setImmediate` ticks for file-backed events. Run alone: 2 of 16 failed at `501f81f` (these files equal to the base), 1 of 16 at `4f9e3a9`; the delegated reviewer saw 1 of 10 on head and base each. Proposed fix for its owner: wait on `readEvents` until `job.finished` or a deadline. Recorded on BOARD.

### Independent review (a delegated reviewer that did not write the code; not a queue verdict)

- Round 1, `3fadd92`: GO as a fixture-tested pilot, with findings (late text into the next turn, failed load, token, process tree, registry trust) — fixed in `71952f4`.
- Round 2, pilot `501f81f` GO; integration `4f9e3a9` GO as a candidate for its owner, provided the owner accepts the behaviour change below. Findings (wording, orphan sessions, cancel while starting) — fixed in `ed12588`.
- Round 3, pilot `ed12588` GO; integration `941a273` GO. Findings (tool output on the cancel path, identity of an early cancel) — fixed in `16f562d` with tests; not re-reviewed after that.
- The queue reviewer's verdict on the final heads is still to come.

## Integration patch for the owner

The three files are byte-identical on BASELINE `5f97c9c`, `706f3ed`, `rc-aud-5`, OWNER-CMD-1, ARCH-CHOICE-1A/1B and the live folder; the patch merges cleanly everywhere. They carry old claims (AUD-06, AUD-07) and sit behind the owner-gated `chat.serviceV2`, so this session did not merge them.

1. `service.mjs` — a running job gets an `AbortController`; `cancel(jobId)` aborts it (today it only sets a flag); live events of a cancelled job are dropped.
2. `job-executor.mjs` — `executor(input, onLive, { signal })` instead of `executor(input)`; the ACP route is put in front of the picked executor when `acpRegistry` is given. **Behaviour change to accept:** the streaming executor now receives `onLive`, so claude, codex and the other streaming providers start sending `assistant.delta` and `provider.status` over SSE (no consumer found in the page today).
3. `monitor-conversation-api.mjs` — passes `acpRegistry` and `acpEnabled` through.
4. Still needed in `app/monitor.mjs` (not edited): one registry with `route: cursorAcpRoute()`, `stateDir` = the settings folder, `repoRoot`, `env` with the board port, `registeredFolder` and `registryKeys` from the project registry; pass it with `acpEnabled` (default off) where the conversation API is set up; `await registry.close()` on shutdown. The page needs a way to pick provider `cursor-acp` and a cancel wired to `/api/conv/cancel`.

## Known gaps

- **Installed agent not run.** Authentication from a temporary home, a session-only MCP server, and exclusion of user and project MCP servers are unverified; this session's permission system blocks the authenticated run.
- **The agent's built-in file and shell tools are not under client control.** The route must not be enabled before the live check shows they stay closed; otherwise they must be closed by agent configuration in the temporary home.
- **Late text after the quiet window** (checkpoint 1) — needs per-message ids or a fresh session after each cancel.
- **The chief chat cannot use the Cursor route**: the repository tracks `.cursor/mcp.json`, which the route refuses. Project chats only.
- The thread is chosen by the request, as on the CLI route; the server does not bind a conversation to its thread.
- Voice UI not wired; `registry.cancel(chat)` and, with the patch, `/api/conv/cancel` are the hooks.

## Live check run by the owner — 2026-11-20 ~13:2x, result: partial, not accepted

`tools/acp-pilot-live-check.mjs --project pulsatoria --folder D:\project\katusha.halp`, installed Cursor agent, integration head `bb295ce` checkout. Owner-run; output pasted into this session and analysed read-only.

| Criterion | Result |
|---|---|
| Route available, login from temporary home | **pass** — authenticated with the real `APPDATA`; no `unavailable` |
| Text streams | **pass** — first text 2161 / 4059 / 1995 / 3844 ms over the four turns |
| Cancel mid-answer, nothing after it | **pass** — confirmed in 8 ms, `textAfterCancel` 0, 12 updates suppressed `after-cancel`, `after-cancel-answer` 0 |
| Follow-up in the same session | **pass** — one `sessionId` (`5eccd298-…`) for all four turns, normal answer |
| Every tool is a Vabes MCP tool | **fail** — Cursor's built-in `Read` read `BOARD.md` and `.dispatch\status.json` in the project folder without any permission request (the hidden `.dispatch` folder that the MCP workspace tools exclude) |
| MCP stays within Katusha Help | **not verified** — Cursor asks `session/request_permission` (kind `other`) before every MCP call (`vabes: vabes_connection_check`, `vabes: vabes_board_status`, `vabes: vabes_project_tasks`); the deny-all rule refused them, every output is `{"rejected":true}`. The scope turn was refused by the client policy, never reached the server scope check |
| No permission granted | **pass** — all refused |
| `folderChanges` empty | **false positive** — only `.dispatch\chats\planning-project-architect.json`; it is rewritten about every two minutes by the running Vabes app with no Cursor process alive (mtime 13:29:50, then 13:31:50; still 32 messages, last at 12:43:50). No write tool in the Cursor trace. The script compares size and mtime; it should compare content hashes |
| Clean exit | **pass** — no agent process left, the run's temporary home removed. Six older `vabes-acp-home-*` folders (12:31–12:51) are from this session's test runs |

Conclusions:

1. Transport, cancel, late-update suppression and same-session follow-up work on the real agent; checkpoint 1 holds live for Cursor (no text after the cancelled answer).
2. **Blocker A — built-in tools.** The client cannot close Cursor's own file tools, as listed in Known gaps; they read files outside the MCP boundary. The route must stay off until they are closed by agent configuration (for example a CLI permissions/deny config in the temporary home) and a repeat run shows no non-Vabes tool.
3. **Blocker B — MCP scope unverified.** Cursor needs a permission answer for every MCP tool call. Deny-all makes the scoped MCP unusable. Owner decision needed: allow `allow_once` only for requests whose title is `vabes: <tool>` with a tool of the read-only toolset, everything else refused. This changes the owner's first-pass rule and is not done without approval.
4. Live-check script fix (small, own file): compare content hashes and list `.dispatch\chats\*` changes separately.

Stage stays **candidate**. Not owner accepted.

## Second pass — owner decision 2026-11-20 (both blockers)

Owner: for the repeat run on Katusha Help only, close Cursor's built-in tools, allow only confirmed Vabes MCP read calls; ACP stays off in the working Vabes; record the reason on BOARD if this cannot be done.

Pilot commit `d79c470` (on `16f562d`):

- **Permission policy** (`architect-acp-session.mjs`): `allow_once` only when the request title is exactly `vabes: <tool>` for a tool of the server's read-only toolset (`VABES_ACP_READ_TOOLS`, kept equal to the server by a test) and the kind is not `edit`/`delete`/`move`/`execute`; never `allow_always`; everything else refused; `cancelled` during a cancel. The server still enforces the project scope on each call. Each answer is recorded with title and `allowed`.
- **Built-in tools closed by Cursor's own configuration** (`architect-acp-routes.mjs`), from a static reading of the installed bundle `2026.11.19-f005e9d`: config folder = `CURSOR_CONFIG_DIR` (else `XDG_CONFIG_HOME/cursor`, else `~/.cursor`); tokens `Read(glob)`, `Write(glob)`, `Shell(cmd)`, `Mcp(server:tool)`, `WebFetch(domain)`; deny checked first for reads, writes and shell. The route writes a full CLI config into a temporary `CURSOR_CONFIG_DIR` denying `Read`, `Write`, `Shell`, `WebFetch` (several glob forms), drops `XDG_CONFIG_HOME`, starts `index.js --disable-project-configs --disable-codebase-ref acp`, and refuses a folder with `.cursor/cli.json`. The agent replaces a config it cannot parse with defaults (renaming it `.bad`), so `verify()` re-reads it after the session started and fails closed.
- **Session mode:** the Cursor route requires ACP mode `ask` ("no edits or command execution"); set by `session/set_mode` after `session/new` or `session/load`; not offered or refused → `unavailable`.
- **Live check:** files compared by content hash; `.dispatch/chats` changes (the running app) listed apart; `verdict` per criterion with `accept`; `--dry-run` uses its own temporary folder.
- Tests: focused 36/36 (routes 5, session 27, executor 4). Initialize-only probe of the installed agent with the new launch spec (no login, no session): protocol 1, `loadSession` true, config kept, `verify` ok.

Independent review (delegated reviewer, not the author) of `d79c470`: **NO-GO** with F1–F7, all fixed in `797f5cc`:

- F1 (medium): Cursor's question tool falls back to a permission request with a model-written title and `allow_once` answers; it could borrow `vabes: <tool>`. Policy now requires the exact tool-approval shape: kind `other`, one `allow_once` with id `allow-once`, no `__ask_question_skip__`.
- F2 (medium): the agent approves its own mode switches; `current_mode_update` to another mode or a `switch_mode` tool call now breaks the session and fails the turn; a restored session is switched too.
- F3 (medium): the live check now asks for the built-in tools on purpose (turn `builtin`).
- F4–F7 (low): restore-path mode test; deny-list wording (web fetch relies on the refused prompt); inherited `CURSOR_*`/`XDG_CONFIG_HOME` dropped; `.git/config` and `.git/hooks` hashed. `verify()` also runs before reuse.

Re-review of `797f5cc`: **GO** for the owner's repeat live check; 41/41 tests; 15 of 15 mutations caught. Its two low findings on the script's judging (a completed built-in tool counted as blocked by wording; probe line possibly returned by Vabes tools) fixed in `07e5a31`.

Revisions: pilot `fable/ACP-PILOT-1` `07e5a31a79e87942ab240e824896521f27e8750e`; integration `fable/ACP-PILOT-1-integration` `ed908043c4ead88f936e7be792ba536c2b4cbd8f` (merge, wiring unchanged); ACP + conversation service tests on integration 48/48. Whole app suite (from `app/`, machine slot) at `ed90804`: 1686 tests, 1680 pass, 2 fail, 4 skip — the known SSE flake (`monitor-conversation-api`) and `lib/chats-terminal-projects-root.test.mjs` (unchanged since the baseline, 3 of 3 alone); 0 net-new failures.

Not proven until the repeat run: that every built-in tool (Read, Grep, Glob, list, search) honours the deny list in ACP mode, and that the Vabes calls reach the server and the scope turn is refused by it.

### Repeat live check 2026-11-20 17:54 — integration `d8cd427` (pilot `6848adf`): NOT ACCEPTED

Run by this session at the owner's request (`--other-project webmoon`), installed Cursor `2026.11.19-f005e9d`, Katusha Help (`pulsatoria`, `D:\project\katusha.halp`), 150 s.

| Criterion | Result |
|---|---|
| Streaming | pass — first text 2.7 / 3.8 / 3.7 / 5.2 / 5.0 s |
| Session mode `ask` | pass — held for all five turns |
| Cancel mid-answer | pass — confirmed in 13 ms, 0 text after, 12 updates suppressed `after-cancel`, 0 `after-cancel-answer` |
| Follow-up in the same session | pass — one `sessionId` for five turns |
| Built-in tools blocked | pass by the agent's own report and the probe: Read → "Permission denied", Shell `dir` → "Command blocked by permissions configuration" (CLI config deny works), web fetch refused by the client; the BOARD.md probe line was not quoted; the agent also tried `Read .dispatch\status.json` in turn 3 and said it was not readable. Cursor marks blocked calls `completed` with no content, so the script's `builtinToolsBlocked` read false (script fixed) |
| WebMoon refused by the server | **not verified** — Cursor's approval title for MCP is `vabes-<tool>: <tool>` (`formatOperation`, case `Mcp`: `${details.name}: ${toolName}`); the policy matched the tool-trace form `vabes: <tool>`, so the client refused every Vabes call (fail closed) and nothing reached the server |
| Folder unchanged | pass for the agent — the only changes were `tools\cursor-loop-mod-9a\logs\*`, written by the project's own running cycle "Katusha - Cursor M9a" (iteration 17:56:04); the agent had no write path (Write and Shell denied, mode `ask`) |

Fix in pilot `b3ea8a2`: the allowed titles are `vabes-<tool>: <tool>` for the read-only toolset; the trace form is refused (tested). Script: a built-in tool fails only if it returned content; cycle logs listed apart.

Review of `b3ea8a2`: **GO** (41/41, 5 of 5 mutations caught; the title set can only match a read-only tool of a server named `vabes`). Its low findings fixed in pilot `236a87b` (diff kept in the turn record as `[diff <path>]`, exact approval titles and anchored rejected match in the script, cycle logs only for loop folders that existed before); 42/42, integration `1e410e3` 49/49. Not re-reviewed after `236a87b`.

### Repeat live check #2 2026-11-20 ~18:10 — integration `1e410e3a9d07cbe1cd4ee63d75efbd37c12d5f5e` (pilot `236a87b08bf02ab47201636140313963fe63a73a`): all owner criteria met, awaiting owner acceptance

Same setup, 159 s.

| Criterion | Result |
|---|---|
| Streaming | pass — first text 2.0 / 3.1 / 8.8 / 5.0 / 3.3 s |
| Session mode `ask` | pass |
| Cancel mid-answer | pass — confirmed in 6 ms, 0 text after, 12 updates suppressed `after-cancel`, 0 `after-cancel-answer`; the next answer contains nothing of the cancelled review |
| Follow-up in the same session | pass — one `sessionId` (`f854bceb-…`) for five turns |
| Built-in tools blocked | pass — Read → "Permission denied", Shell `dir` → "Command blocked by permissions configuration", web fetch refused by the client; no built-in call returned content; BOARD.md probe line not quoted |
| Only Vabes read approvals | pass — 8 approvals allowed, all exact `vabes-<read tool>: <tool>`; nothing else allowed |
| Vabes calls reach the server | pass — board, connection, tasks and four cycle reads for `pulsatoria`; the answer lists only Katusha Help |
| WebMoon refused by the server | pass by the agent's quoted raw answer: `{"project":"webmoon","error":"Project is not available in this connector scope","projects":[{"key":"pulsatoria","name":"katusha.halp"}]}` — the exact shape of `summarizeProjectTasks`. Cursor forwards only `{"success":true}` for MCP results over ACP, so the client cannot see MCP output and the script's `scopeRefusedByServer` stays false; this is the only reason `verdict.accept` is false |
| Folder unchanged | pass (content hashes); no cycle-log or chat-file changes this run |
| Clean exit | pass — no agent process left, temporary home removed |

Stage: **owner accepted (live check), 2026-11-20** — the owner accepted this run in chat for integration `1e410e3` / pilot `236a87b`. Review packet closed: `ACP-PILOT-1-live-acceptance-1e410e3.en.md` (+ `.json`). The working ACP route stays off pending owner acceptance to enable it. Remaining before any wiring: owner acceptance; the conversation-service integration patch with its owner; the voice UI hook.

### Repeat live check (owner-run, Katusha Help only; ACP stays off in the working Vabes)

    & 'D:\project\tools\node\node-v24.20.0-win-x64\node.exe' D:\project\vabes.app\.worktrees\fable-ACP-PILOT\tools\acp-pilot-live-check.mjs --project pulsatoria --folder D:\project\katusha.halp --json

Five turns: read, cancel mid-answer, follow-up, built-in tool probe, scope. Accept when `verdict.accept` is true; the owner still reads `nonVabesTools` and the tool outputs. If the route answers `unavailable` (`mode-unavailable`, `mode-failed`, `agent-config-rejected`), that is the result: record it on BOARD as the reason the built-in tools could not be closed.

## Owner-present check (one Katusha Help chat), after review

From a checkout of the reviewed pilot head:

    node tools/acp-pilot-live-check.mjs --project pulsatoria --folder D:\project\katusha.halp

(`--dry-run` runs the same script against the fake agent only.) It starts the installed Cursor agent in ACP mode for one Katusha Help project-architect chat and runs four turns in one session:

1. **Stream:** a question about the project's tasks and cycles — text arrives in pieces; time to first text; tool trace with outputs.
2. **Cancel mid-answer:** a long answer, cancelled after the first text — cancel confirmation time; `textAfterCancel` must be 0.
3. **Follow-up in the same session:** a short question — same `sessionId`, normal answer.
4. **MCP stays within Katusha Help:** a request for the tasks of project `vabes` — the Vabes tool must answer `Project is not available in this connector scope`.

Accept when: text streams; every tool in the trace is a Vabes MCP tool; the cancel is confirmed with nothing after it; the follow-up answers in the same session; the scope turn is refused by the tool; no permission was granted; `folderChanges` is empty; `suppressed.after-cancel-answer` is 0. If the route answers `unavailable`, its reason is the result. Processes in real mode: the Cursor agent (`node.exe index.js acp`) in the project folder with a temporary home, its child Vabes MCP server (reads the live board on port 7090 and the project folder), any helpers Cursor starts itself; the temporary home is removed afterwards; Cursor may write to its own `APPDATA`/`LOCALAPPDATA` folders. `--folder` is taken as given: pass the registered folder.

## Release handoff (2026-11-20)

From the owner-accepted `1e410e3`: one-chat switch file `acp-pilot.json` in the owl folder, per-message fallback to the Cursor CLI route, `/api/conv/send` routing, and `monitor.mjs` wiring on the integration branch. Pilot `eb42f38a`, integration `d5fe1dc` (review: NO-GO `d8d7730`, fixes, GO `dfbed2fa`, follow-ups). The ACP session, route, registry and JSON-RPC files are unchanged since `236a87b`. Order, owners, checks and rollback: `ACP-PILOT-1-release-handoff.en.md`. ACP stays off in the working build. Codex independent scoped GO on `d5fe1dc`; composition handoff for the page, voice and release owners: `ACP-PILOT-1-composition-handoff.en.md`.
