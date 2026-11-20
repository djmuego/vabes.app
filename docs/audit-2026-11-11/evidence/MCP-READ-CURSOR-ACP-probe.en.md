# MCP-READ — Cursor route: probe of a session-scoped MCP declaration over ACP (prep for queue row N03)

Manual Fable session, 2026-11-19; the probe was run by a delegated agent under written rules and its report was read by the author of this note. Evidence only: no product file, no adapter. Result: **blocked at `session/new` — authentication required in a clean profile; isolation of a session declaration was not verified at runtime.**

## Rules the probe kept

Installed Cursor agent only, started with a temporary profile (every profile variable pointed at a scratch folder); no login, no `authenticate`, no prompt to a model, no `-p`; only `--version`, `--help`, ACP `initialize` and `session/new`; nothing under `D:\project` written; only its own processes ended. The real `.cursor` files were unchanged by size and time. Two side effects to know: the agent wrote its own transient pid marker under its install folder (`versions\<ver>\.running`, empty again afterwards) and contacted `api2.cursor.sh` unauthenticated (its statistics endpoint) although `--disable-auto-update` was passed.

## Observed

- Agent `2026.11.17-f532c45`. ACP entry: `agent acp`, not listed in `agent --help`; its own help: "Start the Cursor Agent as an ACP (Agent Client Protocol) server", no option but `-h`.
- Help offers no option to ignore user configuration. Related lines: `--approve-mcps  Automatically approve all MCP servers`; `--workspace <path-or-name>`; MCP servers are "configured in .cursor/mcp.json or ~/.cursor/mcp.json".
- `initialize`: `protocolVersion: 1`, `mcpCapabilities: {"http":true,"sse":true}`, `loadSession: true`, `authMethods: [{"id":"cursor_login", …"Run 'agent login' first if not logged in."}]`.
- `session/new` with a stdio marker server declared for the session, in a clean profile, twice (with a global marker; with a global and a project marker): `{"code":-32000,"message":"Authentication required", …"Please run 'agent login' first, then call authenticate() with methodId 'cursor_login'."}`. The agent's log: "Session creation rejected: not authenticated".
- No marker server of any scope was started in either run: nothing starts before authentication.
- ACP as offered has no method to list or call MCP tools without a model prompt.

## Not verified (static reading of the installed bundle only)

- Session servers appear to be added on top of the configured ones (`d={...await t.mcpLease.getClients(e)}; for(const s of l) … d[s.serverName]=n`), not instead of them: a session declaration would then include global and project servers and replace only a server of the same name.
- The user configuration path appears to be `join(homedir(), ".cursor", "mcp.json")` and not to follow `XDG_CONFIG_HOME`; the project path is `<root>/.cursor/mcp.json`; enterprise and environment scopes exist and their sources were not located.
- The parser accepts stdio session servers (`name`, `command`, `args`, `env`).

## What this means for N03

1. The contract "only the scoped Vabes server, user and project servers excluded" cannot be shown for Cursor without an authenticated run. That run uses the owner's Cursor account: it is an owner-authorized live check, not a loop task.
2. If the static reading is right, a session declaration alone does not isolate. The candidate that could: start the agent with a temporary home that holds no `.cursor\mcp.json`, a working folder without `.cursor\mcp.json`, and authentication that does not depend on the home folder (the documented `--api-key` / `CURSOR_API_KEY`). Whether the subscription login works from a temporary home is unknown, and an API key may mean paid usage: both need the owner's decision.
3. Until one of these is shown, the Cursor route must stay reported as unavailable for MCP, as the plan ARCH-EQUAL-1C already requires.
4. The server side needs nothing new for Cursor: the scope of `app/lib/architect-mcp-env.mjs` and a per-call declaration are the same as for the other routes.

## Round 2 — authenticated run, 2026-11-19: not executed

The owner authorized in chat an authenticated run in a temporary home. The delegated agent prepared the scripts and its first command (ACP `initialize`, `authenticate` with the existing login, `session/new`) was refused by the session's permission system before anything ran. It was not retried or rerouted, and the main session did not run it in the agent's place. Nothing was started; no prompt was sent; no file of the real profile was read or changed. Runtime questions (a)–(d) stay **not verified**: authentication with a temporary home, exclusion of user-level servers, exclusion of project-level servers, a real MCP tool call.

Static reading of the installed bundle in that round (not verified at runtime), which changes the plan for whoever runs the check:

1. With no stored login, ACP `authenticate` starts a browser login and stores credentials: it is the same as `agent login`. A check in a fully clean profile must not call it. The bundle honours `NO_OPEN_BROWSER` ("Browser opening disabled").
2. On Windows the login appears to live under `APPDATA` (`…\auth.json`), not under the home folder, while the user-level MCP file follows the home folder (`homedir()\.cursor\mcp.json`). A run with a temporary home and the real `APPDATA` should therefore find the existing login and not see the owner's `mcp.json`. The agent itself may rewrite its login file when it refreshes a token.
3. Session servers are merged over the configured ones, as read in round 1.

To get the runtime answer the owner has to run the prepared scripts himself, or allow that command in his session settings. The scripts are untested and sit in the session scratch folder under `cursor-probe\round2\` (`acp-r2.mjs`, `vabes-launcher.mjs`, `snapshot.ps1`, `snapdiff.ps1`); they send only `initialize`, `authenticate`, `session/new` and at most two fixed prompts, and refuse every permission request except the one MCP tool `vabes_connection_check`.

Probe scripts, transcripts and logs are in the session scratch folder `…\scratchpad\cursor-probe\` (not in the repository; a temporary folder that cleanup may remove).
