# AUD-05 evidence (source-ready branch)

Date: 2026-11-14  
Branch: `cursor/AUD-05` (worktree `.worktrees/cursor-AUD-05`)  
Base: `baseline/primary-20261114-2153` @ `461b97df63211fe8caa3cc7ba59d222c5df10354`  
Agent: Cursor-B (verification pass; no apply)

## Scope items 1–10 (implementation state)

| # | Item | State | Notes |
|---|------|-------|-------|
| 1 | `local-request-auth.mjs` | done | Host + token + Origin + Sec-Fetch-Site rules |
| 2 | Handler + module call sites | done | `monitor.mjs` and token modules use shared auth |
| 3 | Widget / companion / launch / MCP | partial | No live loopback smoke in this session; unit tests green |
| 4 | `safe-child-env.mjs` | done | Architect CLI + `chats-terminal.mjs` |
| 5 | Stdin prompts, no `shell:true` + user text | done | Includes regression test |
| 6 | Claude `paid-mode` on API-key source | done | Fails job when source ≠ `none` |
| 7 | `architectMode` + per-provider argv | done | Flags matched to installed CLIs (below) |
| 8 | Page mode chip | done | `chats-hub.mjs` + `VABES_CHATS_HUB` embed + inline script in `index.html` |
| 9 | Orchestrator prompt matches mode | done | `architectModePromptLines` in advice mode |
| 10 | Registry `validateProjectsRoot` | done | New paths refused; existing bad paths warned |

**Deferred:** owner-present acceptance probe (empty temp folder, live CLIs, probe.txt).

## Section C — installed CLI `--help` (no API calls)

Binaries probed on owner PC:

| Binary | Path / version |
|--------|----------------|
| `claude` | `C:\Users\alex\.local\bin\claude.exe` — 2.1.310 |
| `codex` | `Z:\tools\node\node-v24.20.0-win-x64\codex` — codex-cli 0.164.0 |
| `agent` | `C:\Users\alex\AppData\Local\cursor-agent\agent.cmd` — 2026.11.13-eacade1 |

### Claude (`claude --help`)

Relevant lines (exact wording from help):

- `--restricted` — Restricted mode: removes command/code tools and WebFetch unless `--tools` names them; ignores user/project/local settings unless `--settings`; confines file tools to working directories; refuses bypassPermissions.
- `--permission-prompts <target>` — Who answers permission prompts (`cli`, owner, or `none`).
- `--permission-mode <mode>` — Permission mode for the session (includes `auto`, `manual`, `bypassPermissions`).
- `--strict-mcp-config` — Only use MCP servers from `--mcp-config`.
- `--mcp-config <configs...>` — Load MCP servers from JSON files or strings.
- `--allowedTools, --allowed-tools <tools...>` — Comma or space-separated allow list.
- `--setting-sources <sources>` — Comma-separated list: user, project, local.

**Code mapping (`buildArchitectChannelArgs`, advice):** `--restricted`, `--permission-prompts none`, `--strict-mcp-config`, `--mcp-config`, `--allowedTools <Vabes read tools>`.  
**Work:** `--permission-mode auto`, `--permission-prompts none`, `--strict-mcp-config`, `--mcp-config`, `--setting-sources project,local`.  
**Result:** all flags accepted by installed help; **no code change** required.

### Codex (`codex --help` / `codex exec --help`)

Relevant lines:

- `exec` subcommand — Run Codex non-interactively.
- `-s, --sandbox <SANDBOX_MODE>` — `read-only`, `workspace-write`, `danger-full-access`.
- `--approve-for-me` — Automatic review with workspace-write sandbox.
- `--skip-git-repo-check` — on `exec` help.

**Code mapping:** advice → `exec --skip-git-repo-check --sandbox read-only`; work → `exec --skip-git-repo-check --approve-for-me`.  
**Result:** matches help; **no code change** required.

### Cursor (`agent --help`)

Relevant lines:

- `-p, --print` — Non-interactive; has access to all tools including write and shell.
- `--trust` — Trust workspace without prompting.
- `--mode <mode>` — `plan` (read-only) or `ask` (Q&A, read-only).
- `--auto-review` — Smart Auto: classifier auto-runs safe tool calls.
- `--output-format <format>` — With `--print`: text | json | stream-json.
- `--model <model>` — Model selection.

**Code mapping:** advice → `--trust -p --output-format text --model composer-2.5 --mode ask`; work → same with `--auto-review` instead of `--mode ask`.  
**Result:** matches help; **no code change** required.

## Mode chip → page (data path)

1. **Markup:** `renderChatsVscChatHeadHTML` in `app/lib/chats-hub.mjs` emits `<button … data-architect-mode-chip>`. The same template string is embedded in `app/index.html` inside `<!-- VABES_CHATS_HUB_START -->` (surgical insert; no `build-chats-hub.mjs` run).
2. **CSS:** `.chats-vsc-architect-mode` rules added in `index.html` stylesheet block (~line 793).
3. **Client state:** `loadPlanningArchitectMode` / `togglePlanningArchitectMode` use `localStorage` key `vabes.architect-mode.v1` per project+thread; switching to work runs `confirm()` once per chat and stores `.work-confirmed`.
4. **UI sync:** `renderChatsPage` calls `syncArchitectModeChip`; click handler on `[data-architect-mode-chip]` toggles mode.
5. **Server:** `submitProjectPlanningMessage` passes `architectMode` on `requestPlanningOwlChat`; `owl-brain.mjs` validates via `normalizeArchitectMode(body.architectMode)` and `planning-architect-cli.mjs` builds CLI argv + advice prompt lines.

### `app/index.html` hunks vs baseline `461b97df6321`

```
@@ CSS +2 lines — .chats-vsc-architect-mode (+ work state)
@@ renderChatsPage — syncArchitectModeChip on chats render
@@ +20 lines — ARCHITECT_MODE_LS, load/toggle/sync chip helpers
@@ submitProjectPlanningMessage — architectMode in requestPlanningOwlChat
@@ click listener — mode chip handler
@@ VABES_CHATS_HUB embed — mode chip button in chat header template
```

Full context: `git diff -U0 461b97df6321 -- app/index.html` in worktree.

## Tests (Node `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`)

### Focused AUD-05 (+ index parse after embed chip)

| Suite | Pass | Fail |
|-------|------|------|
| local-request-auth, safe-child-env, architect-cli-mode, monitor-session-token-route, planning-architect-cli, project-registry, index-main-script-parse | 42 | 0 |

### Full app suite (`npm test`)

| | Probe baseline (461b97df) | AUD-05 branch `@` verification |
|--|---------------------------|--------------------------------|
| Total | 1395 | 1552 |
| Pass | 1375 | 1488 |
| Fail | 20 | 63 |

**Vs probe list** (20 names in `.tmp/audit/probe-app-2153-fail.txt`):

- Still failing: **17** probe tests.
- **Fixed** vs probe (3): `runtime exact routes require token and same Origin; static files are fixed allowlist`; `shared integration candidate is idempotent…`; `index.html uses project hub only (no legacy projectStrip)`.
- **Not in probe** (46 extra failures), including AUD-related token-route tests and pre-existing voice/hub/widget failures. Full list: `.worktrees/cursor-AUD-05/.tmp-aud05-extra-fails.txt` (not committed).

**Conclusion:** suite is **not** probe-equal (+43 net failures, +157 tests vs probe run); focused AUD-05 tests are green.

## Request authorization / hygiene / registry (summary)

- `app/lib/local-request-auth.mjs` + tests; wired in `monitor.mjs` and token API modules.
- `app/lib/safe-child-env.mjs` + tests; architect spawn + terminal.
- `app/lib/architect-cli-mode.mjs`, `architect-mcp-config.mjs`; `project-registry.mjs` folder policy warnings.

## Owner-present probe

Not run (per stop instruction: source-ready only).