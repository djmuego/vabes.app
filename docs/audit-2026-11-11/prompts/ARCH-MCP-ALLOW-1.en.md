# ARCH-MCP-ALLOW-1 — the architect chat may call the Vabes MCP read tools: port the live hotfix, add the tests

Priority: P0 (owner task, confirmed by the owner to the architect on 2026-11-18) · Strong reviewer required: tool permissions of the architect chat · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What happened (BOARD, verbatim)

> 2026-11-18T17:00+08:00 HOTFIX-PRIMARY ARCH-MCP-ALLOW (owner order via chief architect; ONE file edited directly in the primary/live folder, uncommitted: app/lib/architect-cli-mode.mjs). CAUSE: Claude channel passed `--allowedTools` with bare names (`vabes_board_status`, ...); Claude Code names MCP tools `mcp__<server>__<tool>` (server key `vabes` from architect-mcp-config.mjs), so nothing matched and with `--permission-prompts none` every Vabes MCP call was auto-denied: the architect chat could not read board or cycle status. FIX: advice mode now passes `mcp__vabes__<name>` for the 8 read tools; work mode adds `--allowedTools mcp__vabes` (whole Vabes server). New exports VABES_MCP_TOOL_PREFIX, VABES_MCP_SERVER_RULE. Takes effect after the owner restarts the board. Not run: app test suite; architect-cli-mode.test.mjs may pin the old argv.

> 2026-11-18T17:00+08:00 OWNER TASK ARCH-MCP-ALLOW-1 (P0, next free lane; reviewer cross-review): port the hotfix above into a branch from the current applied control so the next candidate does not overwrite it. Add a test that the Claude argv for both modes contains only `mcp__vabes__`-prefixed tool rules, and a live owner-present check: architect chat calls vabes_board_status and vabes_cycle_status without an approval prompt. Check the Codex and Cursor channels for the same gap (Codex `--sandbox read-only` and Cursor `--mode ask` must still reach the Vabes MCP read tools) and report; do not widen file or shell rights in advice mode.

## Scope

1. **The hotfix in a branch.** Base by section 7 of `LANES-RUN.en.md`. If the base is a BASELINE taken after 2026-11-18, the fix is already in `app/lib/architect-cli-mode.mjs`: change nothing in that file. If the base is `1e7ab83…`: the first commit brings that file to the content of `D:\project\vabes.app\app\lib\architect-cli-mode.mjs` byte for byte (LF endings), and nothing else in it changes on this branch.
2. **Tests.** The Claude arguments of both modes contain only rules that start with `mcp__vabes` (advice: the eight read tools, each prefixed; work: the server rule); no bare tool name; the server key equals the key written by `architect-mcp-config.mjs` (one constant, or a test that fails when they differ). Bring a test that pins the old arguments up to date with the reason in a comment.
3. **Codex and Cursor channels — report, in `..\evidence\ARCH-MCP-ALLOW-1.en.md`:** can the architect on `codex exec --sandbox read-only` and on `agent --mode ask` reach the Vabes MCP read tools at all (is a Vabes MCP server configured for those calls, and which rule would allow its tools)? Facts with `file:line` and, where a fix is needed, the exact proposal. No fix for them on this branch.
4. Advice mode gets no file or shell right it did not have.

## Not in this task

The later BOARD line "ADD to ARCH-MCP-ALLOW-1" (the architect chat should see all projects and cycles) waits for the owner's word to the architect; it will be a task of its own.

## Branch, tests, acceptance

Branch `cursor/ARCH-MCP-ALLOW-1`. Lane-K implements; review STRONG. Whole suite inside `app\`, 0 net-new; if the control list of the base names a test of `architect-cli-mode`, the READY line says that this branch turns it green. Owner-present after apply: in the architect chat, «покажи статус табло» and «покажи статус циклов» are answered from `vabes_board_status` and `vabes_cycle_status` without an approval prompt.
