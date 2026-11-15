# AUD-12 deep review

Reviewer: **Cursor-A** · Branch: `cursor/AUD-12` · Head: `c721cb52445ca19400038ec245c8dd3e16649c2c` · Worktree: `_review-A`

**Verdict: NO-GO (deep)** — Settings connection tables inject provider/MCP text via `innerHTML`; install-helper `-WhatIf`/`-Remove` lack fixture-hash tests; builtin parent-watch exit not tested.

## Checks

| # | must | Evidence |
|---|------|----------|
| 1 | yes | `saveMcpConfig` (`mcp-config.mjs:48-76`) only called from `mcp-host.mjs:459,475` after `ask('mcp.add'…)` owner gate (`:439`). UI `saveMcpBlockFromUi` (`settings-connections-runtime.mjs:726-748`) persists owl settings patches on explicit control change (`bindConnectionsSettings` change/click handlers). No server import of `MCP/install-vabes-mcp.ps1` (`rg install-vabes-mcp app` → none). |
| 2 | yes | Test `install helper -WhatIf names vabes for each client` runs PS1 `-WhatIf` for 4 clients — **stdout only**, no fixture hash before/after. **NOT VERIFIED:** hash unchanged assertion. **NOT VERIFIED:** `-Remove` deletes only helper-created entry (no test). Server does not invoke helper (confirmed). |
| 3 | yes | **BLOCKER:** `settings-connections-runtime.mjs:96` and `:124` — `li.innerHTML` with `${connectorProviderLabel(row)}`, `${connectorStatusPhrase(row)}`, `${row.label\|\|row.id}`, `${detail}` where errors/labels come from provider/MCP probes. Other dynamic fields use `textContent` (e.g. `:83,90,102,106,113,191,419-422,435,480,652-672`). |
| 4 | no | Test `legacy mcp.local.json with subscription-cli rows still loads`. Fixture uses `vibes-app` builtin entry (`connector-status-projection-aud12.test.mjs:33-46`). `mcp-host.mjs:22` `VABES_BUILTIN_MCP_IDS = ['vibes-app','vabes']`. **NOT VERIFIED:** named test that `id: vabes` resolves to builtin server file (fixture projection uses `vabes` id in status mock only, not host spawn path). |
| 5 | no | `vabes-mcp-builtin-server.mjs:183-187` parent `process.kill(parentPid,0)` watch with `unref`. **NOT VERIFIED:** test that process exits after parent kill (`rg parentWatch` in `*.test.mjs` → no matches). |
| 6 | no | `git diff -U0 dd779a6 c721cb5 -- app/index.html` — changes in `renderHeaderConnectorStatusHTML` (builtin id `vabes`), not confined to Settings connections panel only. |

## Focused tests

`node --test app/lib/connector-status-projection-aud12.test.mjs MCP/install-vabes-mcp.test.mjs` — **3/3 pass**.

## BLOCKER

1. **Check 3:** Provider/MCP row rendering must use `textContent` or escape helper for externally sourced labels/errors (`settings-connections-runtime.mjs:96,124`).

## FIX

1. Replace `innerHTML` rows with DOM `createElement` + `textContent` (or shared escaper).
2. Add `install-vabes-mcp.test.mjs` fixture: hash config dir before/after `-WhatIf` (unchanged); `-Remove` restores fixture with only helper row deleted.
3. Add `vabes-mcp-builtin-server.test.mjs` case: spawn server, kill parent pid, assert child exits.
4. Add mcp-host test: config `id: vabes` with builtin marker → `process.execPath` + `vabes-mcp-builtin-server.mjs` args.

## BOARD

`VERDICT Cursor-A AUD-12 cursor/AUD-12 c721cb52445ca19400038ec245c8dd3e16649c2c NO-GO (deep): Settings connection status rows use innerHTML for probe-sourced text; install -WhatIf/-Remove and builtin parent-exit lack must tests.`