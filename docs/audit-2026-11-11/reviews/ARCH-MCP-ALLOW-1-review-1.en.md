# ARCH-MCP-ALLOW-1 — review 1 (Lane-S, STRONG)

Head `11cfa3b37b8eca86b003b06251923377026e6d24` (`cursor/ARCH-MCP-ALLOW-1`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Worktree `_review-B`, HEAD checked before every run. Diff: 2 files, +45/-1.

| Scope item | Where | Result |
|---|---|---|
| 1. Branch file equals the live file | `app/lib/architect-cli-mode.mjs` vs `D:\project\vabes.app\app\lib\architect-cli-mode.mjs`, compared with CR stripped | identical |
| 1. Nothing else changed in it | diff vs base: constants L17-21, work-mode rule L44, advice mapping L52 | only the hotfix |
| Advice: exactly the eight read tools, each prefixed | `architect-cli-mode.mjs:6-15` list, `:52` map with `VABES_MCP_TOOL_PREFIX` | yes; `vabes_project_note` (the only writer in `vabes-mcp-builtin-server.mjs:33`) is not in the list |
| Advice: nothing that writes or runs | argv `--restricted`, `--permission-prompts none`, no other rule | unchanged |
| Work: Vabes server only, no more than before | `:44` `--allowedTools mcp__vabes` | one server-wide rule; before there was no explicit rule. It includes `vabes_project_note`; work mode is the owner's write mode, so accepted. Note, not blocker |
| Server key equals the one in the config | test reads `ensureArchitectMcpConfig` output, `architect-cli-mode.test.mjs` new test; config key `vabes` at `architect-mcp-config.mjs:20` | pinned by a test |
| Old test pinning bare names | none existed; new test added with the reason in a comment | ok |
| Codex / Cursor report | `evidence/ARCH-MCP-ALLOW-1.en.md`; `planning-architect-cli.mjs:511-513` gates `mcpConfigPath` to Claude | facts with file:line, proposals only, no fix on the branch |

## Mutations (each reverted with `git checkout`, file clean at the end)

| # | Change | Result |
|---|---|---|
| M1 | advice map drops the prefix (bare names) | new test fails |
| M2 | advice list gets a bare `vabes_project_note` | new test fails |
| M3 | advice list gets prefixed `mcp__vabes__vabes_project_note` | new test fails (count) |
| M4 | work rule becomes bare `vabes` | new test fails |
| M5 | server rule constant becomes `mcp__vabes2` | new test fails (key pin) |

## Tests

- `architect-cli-mode.test.mjs` alone: 4 tests, 4 pass.
- Whole app suite in `app\` on Node 24 inside the machine slot: 1573 tests, 1569 pass, 0 fail, 4 skip; 0 net-new vs the control list (no failure on `1e7ab83`). Output: `_review-B\.tmp\audit\r17-suite.tap`.

## Not checked here (owner-present, after apply)

In the architect chat «покажи статус табло» and «покажи статус циклов» are answered from `vabes_board_status` and `vabes_cycle_status` without an approval prompt. The argv shape matches Claude Code's `mcp__<server>__<tool>` naming; the live behaviour is not provable offline.

VERDICT: GO
