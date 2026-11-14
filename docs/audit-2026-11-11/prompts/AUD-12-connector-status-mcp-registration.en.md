# AUD-12 — Truthful connector status and MCP registration

Priority: P1 · Block 2 · Findings: M-01, M-02, M-03, M-04, M-06, M-07 · Depends on: AUD-02 · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/04-connectors-mcp-cli.ru.md`

## Context

- The MCP list of Vabes mixes two kinds of things. Rows `cursor` and `codex` are not MCP servers: `mcp-host.mjs:324-334` marks them `running` with `toolCount = 1` when the CLI executable is found. The Settings text reads «CLI: Cursor (subscription CLI), Codex (subscription CLI); MCP stdio: 1». Claude Code is not shown. Whether a provider is signed in, under a limit or failing is invisible.
- The GitHub MCP preset has no binary on this PC: permanent "3 of 4" and one log line per minute.
- The Vabes MCP server is registered under three names: `vibes-app` (inside Vabes, `mcp-host.mjs:315`), `vabes-local` (Claude Code, Cursor project file), `vibes-app_mcp` (Codex). Client entries point to `app/lib/vabes-mcp-builtin-server.mjs` with a machine-specific Node path instead of the package entry `MCP/server.mjs`. Claude Desktop (Microsoft Store build) has only `blender` configured; `MCP/dist/vabes-mcp-1.2.0.mcpb` is not installed.
- Four Vabes MCP server processes were running on 2026-11-11, two with the same parent.
- `uvx mcp-for-blender` is registered globally in Cursor, Codex, Claude Code and Claude Desktop.
- Canon: `plans/vabes-mcp-architect-1110.en.md` asks for "compact MCP and CLI connection monitoring: per-provider state, last successful check, response latency, current action/error, retry, and clear distinction between model response and MCP tool access".

## Goal

Status shows providers and MCP servers separately and truthfully; the Vabes MCP server has one name and a reproducible registration for each client.

## Scope

1. **Two lists in status and UI.** `providers` comes from the health store of AUD-02 (installed, version, sign-in state when known, limit with reset time, last success, last error class, time to first event). `mcp` lists real MCP servers only (state, tool count, last check). Remove the pseudo rows for CLI channels from the MCP list; keep the configuration entries readable so existing `mcp.local.json` files do not break (map them to providers internally).
2. **Counts.** The header/summary counts MCP servers that are enabled and expected. A preset whose binary is not installed has state `not-installed`, is excluded from "N of M", and is offered with an «Установить» hint or an «Отключить» action. No periodic log line for it (state-change logging from AUD-03).
3. **One name.** Canonical server name `vabes` for client registrations. Inside Vabes accept both `vibes-app` and `vabes` as ids for the built-in server; write `vabes` for new records; do not rewrite existing user files silently.
4. **Registration helper.** `MCP/install-vabes-mcp.ps1` (extend the existing script) with `-Client claude|codex|cursor|claude-desktop` and `-WhatIf`: prints the exact entry it would write and the target file; on confirmation writes it using the CLI's own command where one exists (`claude mcp add`, `codex mcp add`, `agent mcp …`) and `MCP/server.mjs` as the entry, resolving Node at run time rather than storing a machine path where the client format allows it. A `-Remove` switch deletes only the entry it created. The helper is run by the owner; nothing is registered automatically.
5. **Claude Desktop.** Document and verify the install of `MCP/dist/vabes-mcp-1.2.0.mcpb` in the Store build (owner-present). Record the result in `MCP/README.md`. If the Store build cannot install local bundles, record that and the alternative.
6. **Orphan control.** The built-in server exits when its parent process is gone or its stdin closes; add a start-up line to stderr with pid and parent pid. Test with a child that outlives a killed parent.
7. **Blender MCP.** Do not change global client configs. Add a note for the owner with the three exact entries to move to the 3D project's own config, and list it in the report as a recommendation.
8. **Settings page.** Replace the single line with two compact tables («Кто отвечает», «Инструменты (MCP)»), each row with state, last success, last error and a «Проверить» button that runs an async check without blocking the server.

## Out of scope

New MCP tools (AUD-13); the diagnostics panel (AUD-16); installing the GitHub MCP binary; editing the owner's global client configuration without the helper being run by the owner.

## Mode

IMPLEMENT in a worktree. Registration and the Claude Desktop install are owner-present actions.

## Files

`app/lib/mcp-host.mjs`, `app/lib/mcp-config.mjs`, `app/lib/connector-status-projection.mjs`, `app/settings-connections-runtime.mjs`, `app/lib/vabes-mcp-builtin-server.mjs`, `MCP/install-vabes-mcp.ps1`, `MCP/README.md`, `MCP/client-examples.md`, tests.

## Tests

- Projection: with fixtures (Codex blocked by limit, GitHub not installed, Vabes server running) the status has two lists, the count is "1 of 1", and no CLI row appears under MCP.
- Old `mcp.local.json` containing `cursor` and `codex` rows still loads and yields the same providers.
- Both ids resolve to the built-in server; a new record is written as `vabes`.
- Helper `-WhatIf` output for each client matches expected text; `-Remove` leaves a fixture config identical to the original.
- Orphan test: server exits within 5 s after its parent is killed.

## Acceptance (PASS), owner-present

Settings show Claude, Codex (blocked until its reset time) and Cursor with real states, and one MCP row for Vabes; "3 of 4" is gone; the log receives no repeating MCP line during 10 minutes; after running the helper for one client, that client lists the server as `vabes` with nine tools.

## Stop conditions

The existing connector-status tests encode the pseudo rows as required behaviour for another feature (report which); a client CLI offers no safe way to edit its config.
