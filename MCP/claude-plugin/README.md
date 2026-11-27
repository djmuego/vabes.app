# Vabes — Claude Code plugin (AUD-13 item 5)

Install from the Vabes repository (owner command only):

```powershell
cd D:\project\vabes.app
claude plugin install .\MCP\claude-plugin
```

Set environment for the MCP server:

- `VABES_ROOT` — folder that contains `app` and `MCP` (this repository).
- `VABES_MCP_BRIDGE_TOKEN` — same value as on the local monitor (`AUD-09` bridge; not the page token).

**Bridge hooks:** `hooks/hooks.json` registers `UserPromptSubmit` and `Stop` to `app/bridge/vabes-hook.mjs` (AUD-09). That script is not in this tree yet; hooks stay inert until AUD-09 lands and `VABES_ROOT` points at the install.

**MCP entry:** server name `vabes`, stdio via `servers/vabes-mcp-entry.mjs` → `MCP/server.mjs`.

Match layout to `claude plugin` / `claude plugin validate` on the owner machine before publishing.