# ARCH-MCP-ALLOW-1 — Codex and Cursor channel MCP reachability (report only)

Lane-K · 2026-11-18 · branch `cursor/ARCH-MCP-ALLOW-1` · no product fix on this branch for these channels.

## Claude (fixed on this branch)

- `app/lib/planning-architect-cli.mjs:511-513` — only when `channel === 'claude'`, `ensureArchitectMcpConfig` writes `%VABES_OWL_DIR%/config/architect-mcp.json` and passes `--mcp-config` via `buildArchitectChannelArgs`.
- `app/lib/architect-mcp-config.mjs:18-24` — single stdio server key `vabes` → `app/lib/vabes-mcp-builtin-server.mjs`.
- `app/lib/architect-cli-mode.mjs:36-53` — advice mode allowlists eight read tools as `mcp__vabes__<tool>`; work mode allows `mcp__vabes`.

## Codex (`codex exec --sandbox read-only` in advice mode)

- `app/lib/architect-cli-mode.mjs:55-58` — advice argv is `exec`, `--skip-git-repo-check`, `--sandbox read-only` only; no MCP config flag.
- `app/lib/planning-architect-cli.mjs:511-513` — `mcpConfigPath` is set only for Claude; Codex child env gets `VABES_MCP_ALLOWED_PROJECTS` / `VABES_MCP_KNOWLEDGE_ROOT` (`520-522`) but nothing passes an MCP server definition into Codex CLI.
- **Conclusion:** architect chat on Codex cannot call Vabes MCP read tools today; there is no allow rule to add without a separate integration (e.g. Codex MCP config + documented tool names). **Proposal (out of scope):** spec how Codex exposes MCP in this product, mirror `ensureArchitectMcpConfig` for Codex if supported, keep advice mode read-only.

## Cursor (`agent --mode ask` in advice mode)

- `app/lib/architect-cli-mode.mjs:60-64` — advice argv is `--trust`, `-p`, model flags, `--mode ask`; no MCP or allowed-tools flags.
- Same `planning-architect-cli.mjs:511-513` gate — no MCP config for Cursor channel.
- **Conclusion:** architect chat on Cursor cannot reach Vabes MCP via the built-in server; status must come from prompt/context, not `vabes_board_status`. **Proposal (out of scope):** if Cursor Agent MCP is required, add channel-specific MCP wiring analogous to Claude without widening advice mode to shell or file write.

## Advice mode rights

- Unchanged: `architectModePromptLines` still forbids file/shell work in advice (`architect-cli-mode.mjs:69-81`); Claude work mode alone gets `mcp__vabes` server allow.