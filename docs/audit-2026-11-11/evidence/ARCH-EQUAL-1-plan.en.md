# ARCH-EQUAL-1 plan — same role and Vabes board tools for Codex and Cursor

Status: plan only; no product code or tests changed. I used only the installed CLI help commands allowed by ruling 83. Source references below are from the ready rc-aud-5 candidate at b1e9cdebddd7334c16ff50525d1d42e972810712; implementation branches still use the newest BASELINE under section 7 of LANES-RUN. Today that is baseline/primary-20261118-2200 at 5f97c9c01271607285f67fd26a45d0251ef41116. If a newer BASELINE exists when a slice starts, it wins.

## Current evidence

| Requirement | Current evidence |
|---|---|
| Project instructions and prompt assembly | app/project-registry.mjs:54-57, 85-110, 221-225 stores a text systemPrompt in the per-user projects.json registry; app/monitor.mjs:87 names that registry, and :1317-1320 passes systemPrompt into project context. app/lib/planning-architect-cli.mjs:456, 482-488 adds those project rules to the prompt. There is no architect role-file path setting today. |
| Current engine mode and MCP setup | app/lib/architect-cli-mode.mjs:8-26, 32-81 holds the eight read-tool names, engine arguments, and the advice-mode prompt. app/lib/architect-mcp-config.mjs:1-27 writes one stdio server named vabes. app/lib/planning-architect-cli.mjs:511-522 creates that config only for Claude and passes VABES_MCP_ALLOWED_PROJECTS and VABES_MCP_KNOWLEDGE_ROOT to the child process. The existing report records this gap at docs/audit-2026-11-11/evidence/ARCH-MCP-ALLOW-1.en.md:7-25. |
| Available server tools and safe write pattern | app/lib/vabes-mcp-builtin-server.mjs:18-106 currently lists eight read tools plus vabes_project_note. app/lib/vabes-mcp-actions.mjs:13-45 validates the project and stable requestId, bounds the note, masks secrets, and creates the note with exclusive-create semantics. It does not create task files or queue entries. |
| Existing project editor | app/index.html:3052 currently edits systemPrompt in the project wizard. Add a separate architect-role-file field there and carry it through the existing project-registry create/update routes; do not reuse systemPrompt for a path. |
| Role authority and current restrictions | docs/audit-2026-11-11/lanes/ARCHITECT.en.md:16-21 forbids direct product edits and cycle/apply operations; :32 describes task-file creation; :44 requires append-only BOARD handling. The new tool must not expand those rights. |

## 1. Per-call MCP and read-only behavior

### Codex

The installed codex --help states that -c/--config overrides a key=value configuration and parses a valid value as TOML. codex exec --help says --ignore-user-config does not load $CODEX_HOME/config.toml while authentication still uses CODEX_HOME; --sandbox offers read-only; --cd sets the working root; --add-dir adds another workspace root; and a prompt of - is read from stdin.

Candidate argument vector for one call:

    codex exec --ignore-user-config --skip-git-repo-check --cd <empty per-call root> --add-dir <Vabes root> --sandbox read-only
    -c mcp_servers.vabes.command='<Node 24 executable>'
    -c mcp_servers.vabes.args=['<Vabes root>\app\lib\vabes-mcp-builtin-server.mjs']
    -c mcp_servers.vabes.env.VABES_MCP_ALLOWED_PROJECTS='vabes'
    -c mcp_servers.vabes.env.VABES_MCP_KNOWLEDGE_ROOT='<Vabes root>' -

The application should pass these as argv entries, not construct a shell command. Use the same validated scope keys that the Claude route supplies; an empty or invalid scope must fail closed rather than fall back to vabes. --ignore-user-config plus the empty per-call root is intended to exclude the owner's Codex MCP configuration while retaining the existing subscription authentication. The help confirms the generic config override and read-only flags, but codex mcp --help does not document the mcp_servers TOML schema. Therefore the exact server stanza is a hypothesis to verify in the implementation slice with a local MCP fixture; do not persist it with codex mcp add. The read-only server toolset must expose only the eight Vabes read tools in ordinary advice mode. Codex has no per-tool MCP allowlist in the help inspected here.

Evidence quotes: “The value portion is parsed as TOML.” “Do not load $CODEX_HOME/config.toml; auth still uses CODEX_HOME.” “possible values: read-only, workspace-write, danger-full-access.” “Tell the agent to use the specified directory as its working root.”

### Cursor Agent

The installed agent --help documents --workspace <path-or-name>, --add-dir <path>, and --mode ask as Q&A/read-only (plan is also described as read-only/planning). It also says -p/--print “has access to all tools, including write and shell.” agent mcp --help says MCP servers may be configured in .cursor/mcp.json or ~/.cursor/mcp.json. The help lists no per-call MCP-config or ignore-user-config option. The current adapter's --trust -p --mode ask combination therefore needs a direct capability check; the help does not establish that ask remains read-only when combined with print.

Candidate arguments, only if the isolation gate below passes:

    agent --trust -p --output-format text --model composer-2.5 --mode ask
    --workspace <empty per-call workspace containing only .cursor/mcp.json for vabes>
    --add-dir <Vabes root> <prompt>

Set VABES_MCP_ALLOWED_PROJECTS and VABES_MCP_KNOWLEDGE_ROOT to the same validated scope and root as Codex. To exclude the owner's global Cursor servers, the process would need a temporary USERPROFILE with no .cursor/mcp.json, while the per-call workspace holds the Vabes-only config. The help does not document USERPROFILE isolation or whether subscription authentication remains available with it; do not copy or inspect user credentials. Prove the isolated profile using synthetic global and project MCP fixtures, and prove the combined ask/print mode cannot invoke shell or direct file writes. If either check fails, fail closed and leave Cursor MCP disabled until a supported isolation path exists. Do not use agent mcp enable/disable because those change persistent owner configuration.

Evidence quotes: “ask: Q&A style for explanations and questions (read-only).” “Has access to all tools, including write and shell.” “configured in .cursor/mcp.json or ~/.cursor/mcp.json.” “Additional workspace root directory.”

### Tool rights in advice mode

Keep the eight read tools available through the Vabes stdio server and the engine's read-only workspace mode. Do not rely on a prompt alone to hide write tools. Add a server-side toolset flag so ordinary advice calls expose only those eight tools; the existing vabes_project_note and the new filing tool stay hidden unless independently authorized. Claude keeps its current named read-tool allowlist.

The filing tool is the sole narrow exception to advice mode: no direct file or shell writes, and no product code, tests, cycle control, or apply. It can write only the four architect artifacts below, only for a Vabes architect chat, and only when the current owner message explicitly asks to file a task. Keep the advice-mode prompt restriction ahead of the role-file line and make that line subordinate to the mode, scope, and architect authority. Enable the filing tool only for the current authorized request; do not expose it as a general-purpose MCP writer. Confirm that Codex read-only and Cursor ask can call this server-side operation without granting local filesystem write or shell access. If a provider cannot honor that split, its route must fail closed.

## 2. Project architect-role-file setting

Add an optional architectRoleFile value to each project record in the existing projects.json registry, defaulting to the empty string. Keep it separate from systemPrompt. New project records remain empty. For the existing Vabes record, initialize the relative path docs/audit-2026-11-11/lanes/ARCHITECT.en.md only when the field is absent; an explicitly saved empty string disables it. Leave other projects empty. Edit it in the project settings wizard as a distinct “Architect role file” path field. Resolve it relative to that project's root, reject traversal and symlink escapes, bound the read size, and show a clear missing-file warning instead of silently substituting another prompt.

For the architect thread only, add one prompt line after the advice-mode guard, such as:
ARCHITECT ROLE FILE (subordinate to CHAT MODE, project scope, and Vabes authority): <relative path>

The line points the engine to the file; it does not paste an unbounded file into every planner prompt. The engine must read the file using its read-only file tools or the Vabes read-knowledge tools. Empty setting means no role-file line. Do not add the role to ordinary project-planning or owl turns. This keeps the mode restriction in force while giving each engine the same project-selected role.

## 3. Bounded task-filing tool

Add vabes_architect_file_task to the Vabes MCP server. The model supplies structured, bounded fields: project key, validated task ID, short title, lane mark, dependency IDs, base, task-file body, queue summary, ruling decision, architect-log summary, and stable requestId. Vabes supplies, not the model, the current owner-message binding and a one-use authorization token to the MCP process, and only for an architect turn whose owner message explicitly requested task filing. Do not accept arbitrary target paths or arbitrary raw file operations.

For Vabes, the server maps those fields to exactly:
- docs/audit-2026-11-11/prompts/<ID>.en.md — create once; reject if it exists.
- docs/audit-2026-11-11/lanes/QUEUE.en.md — insert exactly one validated row into the Open table; reject duplicate IDs and leave every existing row unchanged.
- docs/audit-2026-11-11/night-1115/RULINGS.en.md — append one line using the next number and server clock.
- docs/audit-2026-11-11/lanes/ARCHITECT-LOG.md — append one log line.
- .dispatch/mcp-architect-task-journal.jsonl — append the requestId, target paths, content hashes, and progress state for retry-safe recovery.

Serialize concurrent requests, compare source hashes before commit, use exclusive-create for the task file, and make retries with the same requestId return the original result without duplicating queue, ruling, or log entries. Validate the task ID and all table fields; secrets are redacted before journaling. A partial failure must be recoverable from the journal without overwriting or deleting an existing task.

A project without the registered architect-file map gets a clear unsupported-project response and no writes; never create a generic fallback directory or accept its paths from the model. No product files, lane state, tests, cycle controls, or apply routes are in the tool's scope.

## 4. Slices and review gates

Each slice is at most one day. Start the first from the newest BASELINE when the task row is created (currently 5f97c9c); stack later slices on the previous READY head, each with its own base. If ARCH-CHOICE-1B is being implemented at the same time, schedule the role-setting slice after it or merge it using its own base because both touch the architect prompt and project wizard.

| Slice | Scope and files | Depends on | STRONG review points |
|---|---|---|---|
| ARCH-EQUAL-1A — role file | project-registry.mjs and tests; monitor.mjs; project wizard in app/index.html and its existing generator if the changed markup belongs to a generated block; planning-architect-cli.mjs tests. | Latest BASELINE. | Empty/default and Vabes path; only architect thread gets the line; missing/oversize file; traversal and symlink escape; advice guard cannot be overridden by role contents; no changes to ordinary planning prompts. |
| ARCH-EQUAL-1B — Codex MCP | architect-cli-mode.mjs, planning-architect-cli.mjs, MCP config builder, and focused CLI config tests. | 1A. | User config is absent from the per-call tool catalog; only vabes is present; only the eight read tools appear by default; scope keys and knowledge root are correct; read calls work under read-only; shell and direct writes remain blocked; empty scope fails closed. |
| ARCH-EQUAL-1C — Cursor MCP | Same route files plus isolated-profile setup and focused adapter tests. | 1B. | Synthetic global server never appears; project config contains only vabes; ask plus print cannot shell or write; read tools work; auth failure or unproven isolation disables MCP without changing owner config. This slice stops if those conditions cannot be demonstrated. |
| ARCH-EQUAL-1D — task writer | vabes-mcp-builtin-server.mjs, a dedicated task-file action module and its tests, plus the architect-file map and journal handling. | 1B and 1C, or a ruling that explicitly keeps unsupported engines disabled. | Mutations for path traversal, wrong project, existing task file, duplicate task ID, stale source hashes, partial failure, duplicate requestId, secrets, and attempts to name product/cycle/apply paths. Queue changes exactly one row; ruling and log are append-only. |
| ARCH-EQUAL-1E — permission wiring and owner check | Per-engine server toolset gating, architect-cli-mode.mjs, planning-architect-cli.mjs, and integration tests. Owner-present check after apply. | 1D. | Only an explicit current owner request in the architect chat exposes the writer; no ordinary advice/Owl/planning call can see it; the one tool creates the four expected artifacts; it cannot start a cycle, touch product code, or apply. Owner verifies role-file behavior and that the new task is visible in the queue. |

The architect should turn the slices into separate Lane-K queue rows. Use the current latest BASELINE for the first row and the prior slice's READY head for each stack. Reviews for all slices should be STRONG because this change crosses model tool exposure and writes queue-authority files. The Cursor isolation and read-only behavior are hard gates, not notes that can be waived by a prompt.

## Owner-only acceptance

After the candidate is applied, the owner checks in Codex and Cursor architect chats that both can read the Vabes board and the configured role file. In each chat, ask to create one harmless sample task and confirm the task prompt, exactly one queue row, one numbered ruling, and one log line appear. Confirm no cycle starts, no product file changes, and no apply occurs. Remove the sample only through a separately authorized owner action; the filing tool must not delete it.

