# ARCH-EQUAL-1C — Cursor MCP runtime blocker (queue N03)

Adapter status after N03: **offline fixture path only**. The planning CLI attaches an isolated `USERPROFILE`/`HOME` and a per-call workspace `.cursor/mcp.json` with the Vabes stdio server and scoped env (`VABES_MCP_TOOLSET=read-only`). Contract tests use `fake-cursor.mjs`, not the installed agent.

Live runtime remains **unverified** per `MCP-READ-CURSOR-ACP-probe.en.md`: unauthenticated ACP stops before any MCP server starts; authenticated ACP/session isolation was not exercised in the loop environment.

## What the adapter does today

For Cursor **advice** planning chats with MCP scope, the route always attaches the isolated layout (empty temp home + workspace `mcp.json`). It does **not** probe the installed client first and does **not** fail closed with “MCP unavailable” when isolation might not work.

Possible outcomes with a real `agent` (none proven in the loop):

- The client honors workspace `.cursor/mcp.json` and scoped tools work as in the contract tests.
- The client ignores the workspace config → the chat may run **without** Vabes MCP tools (no automatic refusal).
- The client cannot authenticate from the temporary `HOME` / needs the real profile → the advice call may fail for auth reasons unrelated to scope.

Owner `~/.cursor/mcp.json` is not modified by this adapter.

## Owner-present checklist (after apply)

Run one real `agent -p --mode ask` with the same isolated layout the planning route uses. Confirm each item; record pass/fail in the acceptance note.

1. **Login from temp home:** temporary `USERPROFILE`/`HOME` with real `APPDATA` (per probe round 2) — existing Cursor login is found without reading owner credentials into the repo.
2. **Workspace server:** Vabes stdio server from workspace `.cursor/mcp.json` starts (or is approved if the client requires `--approve-mcps`).
3. **User marker excluded:** a marker in the real home `mcp.json` does not appear in the session tool list.
4. **`--add-dir`:** client accepts the repo root argument from `buildCursorMcpArgv` (help not verified offline).
5. **Scoped read:** `vabes_connection_check` succeeds for the bound project; a foreign project call is refused with the connector scope error.
6. **Toolset:** only read tools are exposed (no write/note tools).

Until this checklist is done, treat live Cursor MCP as **unproven**, not as guaranteed unavailable.