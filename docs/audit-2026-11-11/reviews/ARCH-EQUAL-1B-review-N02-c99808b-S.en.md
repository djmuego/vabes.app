# ARCH-EQUAL-1B (N02) review — Lane-S, STRONG

Head `c99808b906de43d559f6c6f183d1b08325408631`, base `75124ecd26c2b36fc03cee7b5a6ca4f9a386db8b`. Worktree `.worktrees/_review-B`, head checked with `git rev-parse HEAD`. Offline; fake Codex only. Live `codex -c` acceptance is owner-present.

## Scope table

| Scope item | Where | Result |
|---|---|---|
| Per-call MCP declaration, only `vabes` | `app/lib/architect-cli-mode.mjs` `buildCodexMcpOverrides` (-c command/args/env, TOML literal strings, quote/newline refused); `app/lib/planning-architect-cli.mjs:572-577,639` | holds; contract test 1 asserts servers == ['vabes'] |
| User config not loaded | `architect-cli-mode.mjs` codex advice args `--ignore-user-config` | holds; M1 caught by 3 tests; control in contract test 2 shows the leak without the flag |
| Read tools only | `vabes-mcp-builtin-server.mjs` `listedMcpTools`, call guard for `vabes_project_note` | holds in the server; M4 and M6 caught |
| Own project read, other refused | contract tests 1-3, chat level via owl-brain -> planning-architect-cli -> fake codex -> real server | holds; parent env `ALLOWED_PROJECTS='*'` does not widen |
| Parent scope not leaked | `planning-architect-cli.mjs:575-577` strips `VABES_MCP_*` from child env | holds; M3 caught |
| Empty/invalid scope fails closed | `architect-mcp-env.mjs` returns null -> `mcpEnv` null -> no `-c` args | holds (unchanged code, still covered) |
| Work mode unchanged | gate `architectMode === 'advice'` | holds; M5 caught |
| Claude and Cursor routes untouched | diff | holds; Cursor test still asserts no MCP |

## Tests run at the head

- Focused (5 files: codex contract, cli-mode, read-path, planning-architect-cli, builtin server): 51/51.
- Whole app suite in the machine slot, `cd app; node --test --test-reporter=tap`: 1636 tests, 1632 pass, 0 fail, 4 skip = 0 net-new vs the empty control list.

## Mutations (reverted, worktree clean)

| # | Mutation | Result |
|---|---|---|
| M1 | drop `--ignore-user-config` | caught (3 fail) |
| M2 | drop `VABES_MCP_TOOLSET: 'read-only'` in planning-architect-cli | **survives 51/51** |
| M3 | stop stripping parent `VABES_MCP_*` | caught |
| M4 | remove the `vabes_project_note` call guard | caught |
| M5 | remove the advice-only gate | caught |
| M6 | listing not filtered | caught |

## Blocker (test-only)

**B1. The production route is not tested to ask for the read-only toolset.** The server filter is tested, but only with a `VABES_MCP_TOOLSET` that the contract test sets by hand (`architect-mcp-codex-contract.test.mjs`, last test). Nothing runs the real `runPlanningArchitectCli` path and checks that its `-c` arguments contain `mcp_servers.vabes.env.VABES_MCP_TOOLSET='read-only'`. Without it, Codex advice mode would list and run `vabes_project_note` (a write tool) while the sandbox says read-only.

Fix: in `planning-architect-cli.test.mjs` (the codex advice row that already inspects `-c` args) add `assert.ok(joined.includes("mcp_servers.vabes.env.VABES_MCP_TOOLSET='read-only'"))`; also in the chat-level `askCodex` contract test assert `transcript.servers.vabes.tools` equals the read tool list (`READ_TOOLS`). Re-run M2: it must fail.

## Non-blocking notes

1. Plan section 1 also asked for an empty per-call `--cd` root with `--add-dir`; the head keeps the existing cwd. With `--ignore-user-config` and read-only sandbox the user's MCP servers are out; the cwd only affects what files the sandbox can read. Architect decides if the empty root is required before N02 is accepted. Not a blocker here.
2. A `codex.cmd` shell launcher on Windows is already refused by `rejectsShellWithPromptArgv` (`read-only` argv); the new `-c` values do not change that.
3. `--ignore-user-config` now also drops the owner's other Codex defaults for advice calls (model, profile). Intended; say so to the owner.
4. The fake Codex cannot prove how real Codex hands `env` to a stdio server (inherited variables, `PATH`). Owner-present: one real `codex exec -c` call that lists tools and refuses a foreign project.

VERDICT: NO-GO — one test-only blocker (B1).
