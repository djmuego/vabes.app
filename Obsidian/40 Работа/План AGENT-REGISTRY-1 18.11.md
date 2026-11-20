# План AGENT-REGISTRY-1 18.11

Author: lane O (Opus architect), 2026-11-18 15:15 +08. Source: owner command CMD-1109-0125-9f10, layer 1 (layer 2 — loop child chats — is already queued for lane C separately; this plan does not touch it).

## Goal
One agent registry per project: the architect plus the agents actually assigned to it. Each agent has a profile, a context-window fill indicator, a reset (new chat), automatic compaction near the limit, and its full transcript saved into the project's documentation. The right panel lists only agents that really exist and are assigned.

## Reuse check
In-repo first, no new dependency:
- `app/lib/chat-sessions.mjs` — thread ids already include `architect`, `project-architect`, `agent-<slug>`; `estimateChatContext()` (chars/4 vs `CHAT_CONTEXT_LIMIT` 128000) is the fill indicator; `loadChatSession/saveChatSession/appendChatMessage` are the store (`<project>/.dispatch/chats/<thread>.json`, secrets masked).
- `app/lib/planning-context.mjs` `summarizePlanningContext()` + `planning-chat-state.mjs` `action:'compact'` — the existing manual compaction; auto-compaction calls the same function, never a second summarizer.
- `app/lib/chats-history-store.mjs` `startNewChat()` — the existing reset/archive; reset reuses it.
- `app/lib/report-compact.mjs` pattern — markdown rendering for the transcript export.
No external library needed; nothing to license.

## Contracts
- Registry file: `<project>/.dispatch/agents.json` = `{ "version": 1, "agents": [ { "id": "architect" | "agent-<slug>", "role": "architect" | "coder" | "reviewer" | "designer" | "other", "name": "<display, Russian>", "vendor": "claude|codex|cursor|gemini|other", "lane": "<lane letter or null>", "assignedBy": "architect", "createdAt": "<ISO>", "contextLimit": <int or null> } ] }`. The architect entry always exists (synthesised if the file is missing); every other entry must be explicitly assigned. Unknown fields dropped; ids must pass `sanitizeThreadId`.
- "Really exists" = present in `agents.json` AND (role `architect` OR its lane is present in the project's LANES/status `waiting` map OR it has a chat thread file). Pure function decides; no process probing.
- Auto-compaction: when `estimateChatContext(...).pct >= 80` after an append, run the existing compaction once; record `compaction.auto = true`; never compact twice for the same `stamp`; never drop messages without archiving them first (archive before rewrite — data-loss guard).
- Transcript export: on reset and on compaction, append the archived messages as markdown to `<project>/Obsidian/40 Работа/Переписка агентов/<agent-id>/<yyyy-MM-dd>.md` (append-only, secrets masked via `maskChatSecrets`, path must resolve inside the project root — reuse the `chatStorePath` path-escape check).
- API (handler module only; wiring in `app/monitor.mjs` is lane-D → INTEGRATION REQUEST): `GET /api/agents?project=` → registry + per-agent `{ used, limit, pct, lastAt }`; `POST /api/agents/:id/reset`; `POST /api/agents/:id/compact`. Same page-token + local-Origin checks as the existing chat routes.

## Slices (each ≤ 400 lines incl. tests)
1. **AR-1 registry core** — new `app/lib/agent-registry.mjs` + `.test.mjs`: `loadAgentRegistry(dispatchDir, io)`, `saveAgentRegistry`, `normalizeAgent`, `listVisibleAgents(registry, { lanes, threadIds })`, `agentContextStats(dispatchDir, agent, io)` (wraps `estimateChatContext`). Tests: missing file → architect only; bad id dropped; unassigned agent hidden; agent with thread file visible; per-agent `contextLimit` overrides the default. Implements: **lane C (Codex)**. Reviews: **lane S (Sonnet)**.
2. **AR-2 auto-compaction + transcript export** — new `app/lib/agent-transcript.mjs` + test, small hook in `chat-sessions.mjs` `appendChatMessage` (opt-in flag `autoCompact`, default off so existing callers are unchanged). Tests: 79% → no compaction; 80% → one compaction, archive written before rewrite, `auto:true`; repeat append same stamp → no second compaction; export path escape rejected; secrets masked in exported markdown; export is append-only. Implements: **lane C**. Reviews: **lane S** (privacy/data-loss focus).
3. **AR-3 API handler** — new `app/lib/agents-api.mjs` + test: the three routes as a `handleAgentsApi(req, res, ctx)` function in the style of `planning-chat-state.mjs`; token/Origin checks; reset = `startNewChat` + export; 404 for unknown/unassigned agent. Implements: **lane C**. Reviews: **lane S**.
4. **AR-4 wiring + right panel** — lane D (owner's design chat, not a loop): mount `handleAgentsApi` in `app/monitor.mjs`; right panel renders `listVisibleAgents` with the fill bar, «Новый чат» and «Сжать» buttons. Filed as `INTEGRATION REQUEST AGENT-REGISTRY-1` on BOARD.md; loops do not touch these files.

## Acceptance (whole item)
- `npm test` green with the three new test files.
- With a fixture project: `agents.json` with architect + one assigned coder + one stale entry → API returns architect + coder only, each with `pct`.
- Pushing a fixture thread past 80% produces exactly one compaction, an archive, and one appended markdown transcript under `Obsidian/40 Работа/Переписка агентов/`.
- No real provider calls in any test (fake summarizer injected).

## Order and owners
AR-1 → AR-2 → AR-3 sequential on one branch from `loops-main` (`vabes/agent-registry-1`), lane C writes, lane S reviews each slice; lane C merges GO slices into `loops-main`. AR-4 waits for lane D. Layer-2 child-chat work already queued for lane C goes first if it is in progress; AR-1 starts after it releases the shared chat files.

PLAN READY
