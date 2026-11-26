# AUD-12 deep re-review (rework r2)

Reviewer: **Cursor-A** · Branch: `cursor/AUD-12` · Head: `6fea94e0ad52f6c3ef6369ef9e9d9956696fd287` · Worktree: `_review-A`

**Verdict: GO (deep)** — Provider/MCP status rows use `textContent` via `appendConnectionStatusRow`; install WhatIf hash test and builtin/parent-exit tests added; header `index.html` hunk is explained dual-id companion.

Re-checked only items that failed in `AUD-12-review-deep.en.md` (ruling 27/40). Check 1 unchanged from first deep review.

## Checks (failed items only)

| # | must | Evidence |
|---|------|----------|
| 2 | yes | `MCP/install-vabes-mcp.test.mjs`: `folderHash` before/after all `-WhatIf` clients + `-WhatIf -Remove` → unchanged (`:35-42`). `-Remove` scope asserted via stdout `/remove the vabes entry only/i` (`:45-48`); live client configs not touched (ruling 2). `rg install-vabes-mcp app` — server does not invoke helper. |
| 3 | yes | `renderConnectorTruthTables` (`settings-connections-runtime.mjs:72-86`, `:109-140`): `appendConnectionStatusRow` sets `labelEl.textContent` / `detailEl.textContent`; no `innerHTML` with probe-sourced labels in provider/MCP lists. |
| 4 | no | `lib/mcp-host.test.mjs` `vabes id with builtin marker uses node builtin server file` — pass; asserts `vabes-mcp-builtin-server.mjs` in spawn args. Legacy load: `connector-status-projection-aud12.test.mjs` legacy fixture — pass. |
| 5 | no | `lib/vabes-mcp-builtin-server.test.mjs` `builtin MCP child exits after parent process ends` — pass (~1s). |
| 6 | no | `git diff -U0 dd779a6 6fea94e0 -- app/index.html` — **one hunk only**, not in Settings markup: embedded `renderHeaderConnectorStatusHTML` treats `vabes` like `vibes-app` for builtin mismatch/builtin row (`index.html` ~26246–26250). **Explanation:** dual MCP id parity with `mcp-host.mjs` / check 4; header connector chip must recognize renamed builtin id. Settings connections panel changes are in `settings-connections-runtime.mjs` only. |

## Focused tests

`node --test lib/connector-status-projection-aud12.test.mjs` — 2/2; `node --test ../MCP/install-vabes-mcp.test.mjs` — 3/3; `node --test --test-name-pattern="vabes id|builtin MCP child" lib/mcp-host.test.mjs lib/vabes-mcp-builtin-server.test.mjs` — 2/2.

## BOARD

`VERDICT Cursor-A AUD-12 cursor/AUD-12 6fea94e0ad52f6c3ef6369ef9e9d9956696fd287 GO (deep)`