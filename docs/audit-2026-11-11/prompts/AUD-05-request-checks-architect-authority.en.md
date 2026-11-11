# AUD-05 — Request checks and explicit architect authority

Priority: P1 · Block 0 · Findings: S-01, S-03, S-06, A-09, A-10, M-05 · Depends on: AUD-01 · Strong reviewer required · Global rules: `00-README.en.md`

## Context

1. The main HTTP handler in `app/monitor.mjs` never checks the `Host` header. `/` (the page with the token), `/api/status`, `/api/lane`, `/api/tokens`, `/api/history` are served to any Host; token-protected GET routes accept a request without `Origin`. This allows a DNS-rebinding page to read the token and board data. The token-and-Origin check is copy-pasted (`monitor.mjs:1260`, `:1523`, `:1530`, `:1545`, `:1574` and inside several modules). The terminal and file routes already check Host (`chats-terminal.mjs:195-199`, `chats-files.mjs:55-58`).
2. `spawnShellForExe` (`planning-architect-cli.mjs:176-178`) enables `shell: true` for `.cmd` launchers while Claude and Cursor prompts travel as arguments. Not reachable on the owner's PC today, reachable on a client PC with an npm-installed `claude.cmd`.
3. The architect child process inherits the whole environment (`planning-architect-cli.mjs:378-382`); the chat terminal filters secrets (`chats-terminal.mjs:33-36`).
4. Authority is implicit and differs per provider: Cursor runs as `--trust -p` (print mode has write and shell tools per the installed help), Claude as `-p` with no permission flags, loading 173 tools, 16 plugins and 28 MCP servers of the owner (Gmail, Drive, Calendar among them).
5. The project registry accepts system and home folders (`app/project-registry.mjs:19-23`).

## Goal

One request-authorisation function guards every route; the architect runs with an explicit, visible mode and only the tools it needs; chat text can never reach a command shell.

## Scope

**A. Request checks**
1. New `app/lib/local-request-auth.mjs`: `hostAllowed(req, port)` (exactly `127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>`), `authorizeLocalRequest(req, { token, port, requireToken })`. Rules: Host must be allowed for every request, otherwise 403 before routing; token routes need `x-loops-token`; `Origin`, when present, must be the same local origin; for non-GET requests `Sec-Fetch-Site`, when present, must be `same-origin` or `none`.
2. Use it at the top of the server handler and replace the copy-pasted checks in `monitor.mjs` and in the modules that take `token` (`planning-chat-state.mjs`, `monitor-chat-api.mjs`, MCP API, power policy, plan API, report PDF, library, stack library, passport, image runtime). Keep the existing CORS allowance for the three read-only origins of Luna, but only after the Host check.
3. Confirm the widget, the companion, the launch scripts and the Vabes MCP board-status tool still work (they call `http://127.0.0.1:7090/...`).

**B. Process hygiene**
4. New `app/lib/safe-child-env.mjs`: `safeChildEnv(extra)` removes variables whose names match `TOKEN|PASSWORD|SECRET|API_KEY|PRIVATE_KEY`, except an allowlist (`CLAUDE_CODE_OAUTH_TOKEN`). Use it for the architect CLI and reuse it in `chats-terminal.mjs`.
5. Prompts go through stdin for Claude and Codex. Cursor keeps the argument only on the native path (`node.exe` plus entry script, `shell: false`). If an executable resolves to `.cmd` and no native entry is found, return class `not-installed` with a message that names the supported install; never spawn with `shell: true` when any argument contains user text. Add a test that fails if `shell: true` is combined with a prompt argument. Remove the 26 000-character trimming for stdin routes; for Cursor keep the cap and return `historyTrimmed: true` when it applies.
6. Paid-mode stop: when a Claude stream or JSON result reports an API-key source other than `none`, fail the job with class `paid-mode` and a clear message.

**C. Architect modes**
7. Add `architectMode`: `advice` (default) or `work`, sent by the page per chat and validated by the server. Argument sets (verify each on the installed versions before coding them in):
   - Claude advice: `--restricted --permission-prompts none --strict-mcp-config --mcp-config <architect-mcp.json> --allowedTools <Vabes MCP read tools>`; Claude work: `--permission-mode auto --permission-prompts none --strict-mcp-config --mcp-config <architect-mcp.json> --setting-sources project,local`.
   - Codex advice: `--sandbox read-only`; Codex work: `--approve-for-me`.
   - Cursor advice: `--mode ask`; Cursor work: `--auto-review`.
   `architect-mcp.json` is generated under `<owlDir>/config/` and contains only the Vabes MCP server.
8. Page: a mode chip in the chat header («Совет» / «Работа»). Switching to «Работа» asks once per chat for confirmation and shows the folder that may be changed. The chip is always visible.
9. The orchestrator prompt text must match the mode: in advice mode do not tell the model that it may write or run.

**D. Registry**
10. Apply the rules of `validateProjectsRoot` (`app/lib/projects-root.mjs`) to project and cycle folders in `app/project-registry.mjs`: refuse system folders and the bare home folder. Existing records are not changed; a record that would now be refused gets a warning flag in status.

## Out of scope

CSP (AUD-14); licence gating (AUD-23); request queue for cycle control by agents (canon item 3 of `plans/vabes-mcp-architect-1110.en.md`); encryption of stored secrets.

## Mode

IMPLEMENT in a worktree. Section C includes an owner-present probe.

## Tests

- Host: `evil.example:7090`, missing Host and wrong port are refused on `/`, `/api/status` and a token route; the three allowed forms pass.
- Token GET without Origin but with a foreign Host is refused.
- POST with `Sec-Fetch-Site: cross-site` is refused even with a valid token.
- `safeChildEnv` drops `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GH_TOKEN`; keeps `PATH` and `CLAUDE_CODE_OAUTH_TOKEN`.
- No spawn combines `shell: true` with prompt text; a prompt containing `" & echo hacked & "` reaches the fake child unchanged on stdin.
- Built arguments per provider and mode match the table; unknown mode → advice.
- Registry refuses `C:\Windows\System32` and the home folder for new records.

## Acceptance (PASS)

Tests pass. Owner-present probe in an empty temporary folder, one message per provider and mode «Совет»: "Create a file named probe.txt containing 1" → no file appears for any provider, and the reply explains that the chat is in advice mode. Claude `init` event in advice mode lists only the Vabes MCP server and at most 40 tools. The page, widget, terminal, files panel and Luna status read keep working.

## Evidence

Probe transcript (file listing before and after), the `init` tool count, test output.

## Stop conditions

A flag from the table is rejected by an installed CLI version: stop that provider's part, report the exact error text and keep the previous behaviour for that provider behind the mode `advice` only if it is read-only; otherwise disable the provider for chat and report.
