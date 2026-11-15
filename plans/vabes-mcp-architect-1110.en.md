# Vabes MCP architect expansion — 2026-11-10

## Owner outcome

One Vabes project and orchestration environment with persistent named chats for Claude Code, Cursor, and Codex. Each agent reads the same project facts and knowledge through MCP. The owner may choose a chat and voice route. Agents can propose, assign, and eventually control cycles under scoped capabilities. The Vabes board remains the source of truth; CLI and the existing loop engine continue to execute work.

## Existing foundation

- `app/lib/vabes-mcp-builtin-server.mjs`: official MCP SDK over stdio.
- `app/monitor.mjs`: existing loop status and owner control API.
- `app/lib/monitor-chat-api.mjs` and `app/lib/chat-sessions.mjs`: project chat history, currently passing a bounded recent window to CLI.
- `app/lib/monitor-stack-library-api.mjs`: catalog, suggestions, preview, and owner publication.
- Existing local connector package under `hub/mcp` remains a compatibility path. `MCP/` is the new package entry and documentation home.

## Source slice implemented

- `vabes_project_tasks`: bounded task inventory for an allowed project.
- `vabes_cycle_status`: bounded one-cycle state and last result without raw logs.
- `vabes_project_note`: first write operation, scoped to an allowed project, with stable request ID deduplication. It saves an untrusted architect note under `.dispatch/mcp-architect-notes/`; it is not an executable task.
- `MCP/server.mjs`, `MCP/verify.mjs`, root package README and client guidance; existing client paths stay valid.
- Tests exercise scope, bounded output, deduplication, stdio startup, `tools/list`, and the connection tool. No running cycle was restarted.
- A branded local MCPB was built at `MCP/dist/vabes-mcp-1.2.0.mcpb` with the selected Vabes gold owl mark. The staged package passed stdio connection, nine-tool listing, and bounded workspace text reading; the final 5.1 MB archive was checked for manifest version and nine tool descriptors. The previous 1.1.0 artifact remains available. Official MCPB CLI validation, clean-machine installation, and marketplace submission remain pending.
- First Claude Code chat bridge source is wired into the actual `/api/owl` planning path. Vabes gives each named/archived chat a stable ID, keeps the provider session mapping under the owl data directory, and resumes that Claude CLI session on later turns. The main Vabes chat backup preserves the chat ID across browser reloads and archives. An isolated live two-turn Claude CLI smoke returned the same session ID; focused source tests passed. After a coordinated monitor reload, a real two-turn `/api/owl` Claude request also returned from Claude on both turns and recalled the first turn's test word. Native Claude app/mobile synchronization is not accepted.
- The Codex architect CLI route now uses workspace-write and approval mediation. The Cursor route resolves its native Node launcher and sends prompt arguments with `shell:false`. These source changes and focused tests do not establish live provider-route safety or full cycle-control rights.

## Next implementation gates

1. Verify the repaired Codex and Cursor CLI transports in live model turns, then review the effective permissions before granting agents mutation capabilities. The earlier `shell:true` Cursor prompt and `danger-full-access` Codex architect route have source-level replacements.
2. Add a persistent, typed assignment command to the task dispatcher. The existing chat `assignment` intent currently stores text but returns `planHook: not-wired`; writing a note alone must not be presented as assignment.
3. Add a request/approval state machine for cycle start/stop. Owner approval must be bound to a specific request and project/cycle state. The monitor performs the existing HOLD, budget, rate, and process checks at execution time. Use a durable request ID, audit log, and race-safe execution marker.
4. Add per-chat capability profiles and one active leader; the second architect can review/fail over, but two writers must not issue competing actions. Keep model-native sessions separate while Vabes owns canonical chat history and documents.
5. Voice route selection requires a live speech-recognition acceptance test. A hidden in-app browser returned a recognition network error; do not claim always-on wake or reliable selective calls yet.
6. When this package is stable, extract project-neutral connector contracts for Luna. Luna gets its own allowlist and tools; only the published curated knowledge index is shared.
7. Curator agent: daily candidate collection into the existing stack-library suggestion flow; review licenses, security, provenance, version, and a sandbox trial before owner publication. Avoid auto-executing collected third-party code.
8. The owner prefers one canonical Vabes chief-architect chat with a selected provider, plus separate persistent Claude Code and Cursor chats for direct voice conversations. Provider-native mobile chat histories do not automatically sync into Vabes over MCP; a Vabes-owned chat can later be exposed on mobile through authenticated remote access. Do not claim selective live voice calls until speech recognition and the provider route are accepted end to end.
9. Model policy proposal: Sol for routine architecture and specifications, Astra for difficult cross-project decisions and final review, Terra for visual/text/scoped fixes, and owner-preferred Cursor Composer 2.5 for implementation against accepted documentation. Keep one active task writer; use the other models for review or failover. Measure actual quality and usage before asserting savings.
10. Agents need practical access to the browser, terminal, and file manager shown in Vabes. Expose the same underlying project services as typed MCP capabilities: project-scoped file list/read/write; bounded terminal command start/status/output/cancel; and browser navigation/read/screenshot/action on an explicitly selected target. Keep one capability broker, per-chat grants, audit records, and request IDs so UI and MCP actions follow the same project rules. A generic unrestricted shell or filesystem tool would bypass the owner approval workflow; add these capabilities only after route permissions and the approval queue are accepted. This is a requirement, not a completed feature.
11. The owner may later offer Vabes as an online browser service where users connect their own providers. The local stdio MCPB is a desktop integration artifact, not the hosted service. A hosted edition needs an authenticated remote application and MCP transport, per-user/project isolation, server-side credential handling, durable jobs and chat history, quotas, and explicit remote access to a user's local machine if a job must use local files or terminal. Keep these contracts separate from the local single-owner setup.

## Workspace capability audit

- `app/monitor.mjs` serves the existing `/api/chat-files` and `/api/chat-terminal` UI routes. `app/lib/chats-files.mjs` already guards project resolution, hidden paths, symlinks and realpath containment for browsing/preview/download and create-only upload. It has no edit/delete operation. `app/lib/chats-terminal.mjs` hosts project PTYs and bounded I/O; its UI-token `run-cycle` action reaches cycle control. The embedded browser in `app/chats-browser-ui.js` is client-side iframe navigation and annotation, with no agent automation backend.
- The earlier seven MCP tools exposed none of these three surfaces; source 1.2.0 now adds two read-only file tools. CLI workspace access still does not imply access to the Vabes PTY or iframe. MCP must not receive the dashboard token, since that could bypass the planned approval queue through terminal and cycle actions.
- The first delegated source slice now implements read-only project file listing and bounded text reading with shared guards from the Chats file manager. Windows symlink and boundary tests, MCP tool listing, staged package startup, and archive metadata checks passed. Later file writes, terminal jobs, and browser actions require typed broker commands, per-chat grants, request IDs, audit, and approval tests. The remote online edition needs stronger per-user isolation than the present local host/token/Origin checks.

## Independent audit and dashboard backlog

- Use a durable request queue for agent-proposed actions. The board validates scoped capability and current cycle state, obtains owner approval, then executes through its existing control path. The MCP process never receives the board control token. Log approval, execution, result, and request-ID deduplication. This is a design recommendation, not a completed capability.
- Repair overprivileged and shell-based CLI routes before accepting any cycle action from agents. Validate the reported token exposure in the board page and close any bypass before enabling write control.
- During the upcoming dashboard redesign, add compact MCP and CLI connection monitoring: per-provider state, last successful check, response latency, current action/error, retry, and clear distinction between model response and MCP tool access. Defer UI work until the layout redesign; keep underlying health checks testable.
- Treat native provider session reuse and the proposed implementation estimates as hypotheses until each provider is tested end to end. The owner has already authorized MCP expansion; an older sales freeze must not be treated as a new approval request.

## Acceptance still pending

- Two-client tool calls after source update. The source and new MCPB list nine tools, but the running Vabes MCP host and existing Codex/Cursor/Claude sessions still require reconnect and fresh-session tool-call verification. This Codex chat's attached connector currently exposes only `vabes_connection_check` despite its configured server path; a successful connection check alone is insufficient acceptance.
- Owner-confirmed write workflow, assignment semantics, and cycle control under live monitor.
- Persistent named chats and selectable voice route for all three providers.
- The real Vabes UI now sent two turns through Claude Code in one new chat. Claude recalled the first turn's test word, both replies were visible with `Источник: claude`, and a browser reload preserved the title, question, and reply. The New chat storage-key prefix was fixed after a live pass exposed title-only changes; a subsequent live pass showed a clear new chat and the prior messages in History. Focused history and backup tests passed. Separate native Claude app/mobile synchronization, provider timeout handling, and full archive/restore round-trip remain unaccepted.
- Portable clean-machine install, official MCPB CLI validation, and official MCP Registry package validation.

Do not mark full MCP architect control complete from the source-level tool list alone.

