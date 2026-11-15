# AUD-12 cross-review 1

Reviewer: **Cursor-A** · Branch: `cursor/AUD-12` · Head: `c721cb52445ca19400038ec245c8dd3e16649c2c` · Base: `cursor/AUD-03` `dd779a694fcd12d24998ecd2f4c795de5c08df00`

**Verdict: GO**

## Scope (stack diff `dd779a69..c721cb5`)

| Item | Status | Notes |
|------|--------|-------|
| 1 two lists providers/mcp | done | `connector-status-projection.mjs` + settings runtime |
| 2 truthful counts | done | `not-installed` excluded; CLI rows off MCP list |
| 3 canonical `vabes` id | done | Legacy `vibes-app` id still accepted |
| 4 install helper -WhatIf/-Remove | done | `MCP/install-vabes-mcp.ps1` + test |
| 5 Claude Desktop doc | done | `MCP/README.md` updated (owner install deferred) |
| 6 parent watch on builtin | done | `vabes-mcp-builtin-server.mjs` |
| 7 Blender note | partial-deferred | Recommendation in README/report per OOS |
| 8 Settings two tables | done | `settings-connections-runtime.mjs` + index surgical |

Stack diff matches task Files (+ `mcp-vibes-app-preset` for legacy id). No lane/coordination files.

## Tests (Node 24, reviewer)

- `connector-status-projection*.test.mjs` + `mcp-vibes-app-preset.test.mjs` + `install-vabes-mcp.test.mjs` + index-parse: **pass**
- Full suite: **1403 pass, 19 fail, 1 skip** — ⊆ `probe-app-0004-fail.txt` (**0 net-new**)

## Deferred (not blocker)

Owner runs install helper for client registration; Claude Desktop bundle install owner-present.