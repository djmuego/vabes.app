# CHAT-CYCLE-CHILD-1 - cycle child chat binding

Status: architecture handoff ready; no source, runtime, provider, or user data changed.
Owner request: `CMD-1109-0125-9f10` (2026-11-09): agents are registry-backed entities; cycle chats are child chats shown from cycle cards and follow the cycle lifecycle.
Prepared: 2026-11-09T04:38:11Z / 2026-11-09T11:38:11+07:00.

## Why this slice is missing

Read-only source findings:

- `app/project-registry.mjs:105-115` creates managed cycles with a UUID `id`; `removeCycle` removes the registry row and returns `filesDeleted: false`. `app/project-registry.mjs:69` projects a legacy row as `legacy-<lane number>` when it has no registry ID.
- `app/lib/chat-sessions.mjs:19-52` accepts only `architect`, `lane-N`, and `task-*` thread IDs and stores JSON under `<project>/.dispatch/chats/<thread>.json`. `app/lib/planning-agent-networks.mjs:62-69` separately creates `agent-*` IDs, which the server session API currently rejects.
- `app/lib/planning-chat-threads.mjs:211-240` creates lane chat rows from `lane-N`; `projectAgentChatThreads` at `:260-264` currently returns only the project architect chat. `app/lib/chats-hub.mjs:232-261` uses that helper.
- `app/lib/project-plan-launch.mjs:795-819` renders cycle rows with an Open action and no chat action.
- `plans/chat-terminal-slice-for-cursor.en.md` defines the existing loopback chat API and masked JSON history, but leaves the UI unmounted and assignment wiring out of scope.

Thus the current stable cycle identity and the existing chat-session identity are not joined at a real cycle-card call site.

## Decision

1. A registered project cycle is the source of truth for a cycle chat. Use its immutable registry UUID, never its reusable display lane number, to derive `cycle-<lowercase-uuid>`.
2. Render a cycle chat action only for a cycle returned by the current project registry with a valid UUID. Do not infer agent availability from the owl/hero display roster. Legacy `legacy-N` rows keep their existing Open behavior and receive no fabricated child chat until they have a stable registry identity.
3. Opening a cycle chat selects the existing chat surface and uses the existing `/api/chat` GET/POST flow with the current project key and derived thread ID. Opening the chat must not start, stop, or otherwise control the cycle. Sending a message retains existing routing, authorization, masking, and context behavior.
4. Removing a cycle removes its child chat from the active registry/UI and archives the session if it exists. Preserve the transcript file and message contents; never unlink chat files or project files. A removal result must report an archive failure visibly. Sending to a removed/archived cycle thread is rejected. This treats "removed with the cycle" as removal of the active child entity while respecting the owner-only data-deletion boundary.
5. Do not mark the wider agent registry, agent profiles, context compaction, Markdown transcript export, or persistent per-agent chats complete here. Those remain separate scope; this task only connects registered cycles to cycle child chats.

## Bounded implementation

Implement one integrated source-only slice after the active writer claims listed below are released:

- Extend `app/lib/chat-sessions.mjs` and its existing tests with strict UUID-backed cycle thread validation and an archive marker that preserves old session JSON compatibility and secret masking.
- Extend `app/lib/monitor-chat-api.mjs` and its focused tests so cycle-thread reads/sends validate that the cycle is active in the requested project; reject cross-project, malformed, and removed cycle IDs without invoking an executor. Keep all tests on fake I/O and fake executors.
- Integrate cycle removal in the existing `project-cycle-remove` path (`app/project-registry.mjs` / `app/monitor.mjs`) so an existing session is marked archived and the result exposes any archive failure. Do not delete files. Check the exact `app/monitor.mjs` claim and preserve STOP/HOLD behavior.
- Add a Chat action to `renderProjectCycleRow` in `app/lib/project-plan-launch.mjs`, then wire it through the existing chat thread selection flow in `app/index.html` and its builder/wire tests. Keep the existing shell patches and generated source ordering/parity. Do not create a second chat renderer.

## Acceptance scenarios

- Two active UUID cycles in one project derive two different `cycle-*` thread IDs even when their lane numbers are adjacent.
- The same cycle ID resolves to the same project chat after reload; another project cannot open or send to it.
- A legacy cycle without a UUID shows no child-chat action and creates no session.
- Clicking Chat selects the matching existing chat thread and does not call any cycle-control action or executor. A user send goes through the existing API only.
- Removing a stopped cycle removes its active chat row and marks its session archived; its transcript content and file remain. Removing a running cycle follows the existing `cycle-running` error and leaves the chat active.
- Sending to a removed cycle is rejected with no executor call. Malformed IDs and path traversal remain rejected. Existing chat secret-masking and old-session fixtures still pass.
- Tests use temporary directories, injected I/O, and fake executors only. Stop at a clean READY SHA. No provider call, live runtime, restart, main, deploy, or data deletion.

## Dependencies and claim boundary

Current task order remains W89 clean-READY reconciliation, then G07-CURATION-C-WIRE, per the absolute runtime manifest. Do not begin source work until those prerequisites are resolved and the active `Codex CHAT-OWNER-UX-1109` claim on `app/lib/chats-hub.mjs`, `app/lib/project-plan-launch.mjs`, `app/lib/chat-message-chrome.mjs`, `app/index.html`, and focused tests is explicitly released. The W89 `app/index.html` ownership must also be clear. Then K checks exact file claims for every path above and takes this as one isolated worktree task; preserve all post-READY edits and stop at READY for C review.

## Rollback and truthful status

Rollback only the isolated task commit if acceptance fails; never delete chat/session data as rollback. Report this as source-only until a separately authorized runtime window verifies the actual renderer. A handoff or READY is not live UI delivery.
