# AUD-06 — Conversation service (server)

Priority: P1 · Block 1 · Findings: C-01, C-03, C-04, C-05, A-12, A-16 · Depends on: AUD-02 · Strong reviewer required · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/03-chat-and-workspace.ru.md`, section 2

## Context

Today the browser owns a chat: history in localStorage, a whole-state mirror uploaded to `/api/planning-chat-state` (limit 32 MB, `app/lib/planning-chat-state.mjs`), and the architect request is a 270-second `fetch` inside the tab. A reply is discarded when the owner switches chats (`if(!dialogStillOpen()){toast(` in `submitProjectPlanningMessage`), a page reload loses it, one global flag (`PLANNING_BUSY`) blocks all chats. There are five stores for one conversation. A server chat API from W155 exists (`app/lib/monitor-chat-api.mjs`, `chat-sessions.mjs`) but the page does not use it, and its stream is tied to the HTTP request.

## Goal

The server accepts a message, runs the job independently of any HTTP connection, appends events to a per-conversation log, and any number of pages can follow or catch up from a sequence number.

## Scope

New folder `app/lib/conversation/`. Build on the existing helpers (`chat-sessions.mjs` for masking and limits, `claude-chat-session.mjs` for the Claude binding, the passport store, `vabes-connector-executor.mjs` for execution with failover).

1. **Store** (`store.mjs`). Location: `<project>/.dispatch/chats/v2/<conversationId>/meta.json` and `events.jsonl`; `conversationId` is the existing chat UUID. `appendEvent` assigns `seq` (monotonic per conversation), writes one JSON line with a single `appendFile`, never rewrites the log. `meta.json` (atomic write): id, project, thread, title, createdAt, updatedAt, lead provider, mode, working folder, bindings `{ claude: { sessionId }, codex: { threadId }, cursor: { chatId } }`, `lastSeq`. `readEvents({ afterSeq, limit })` streams the file; `history({ beforeSeq, limit })` returns message events only. Create a `.gitignore` in `v2/` so the folder stays out of git, as the current mirror does.
2. **Events.** Types: `user.message`, `job.started`, `job.status`, `assistant.partial` (checkpoint, at most one per 2 s), `assistant.message`, `opinion.message`, `job.failed`, `job.interrupted`, `job.finished`, `import.external`, `meta.changed`. Live-only (not persisted): `assistant.delta`. Every event carries `seq`, `at`, `type`; message events carry `id`.
3. **Service** (`service.mjs`). `send({ project, thread, conversationId, text, clientId, provider, mode, power })`: idempotent on `clientId`; appends `user.message`; enqueues a job; returns `{ jobId, seq }` at once. One job at a time per conversation; up to three conversations run concurrently; excess jobs wait in order. `cancel(jobId)`. `subscribe(conversationId, afterSeq, onEvent)` replays persisted events after `afterSeq`, then live events. On start-up, jobs left in state `running` get `job.interrupted`.
4. **Execution.** A job builds the prompt context on the server from the log (recent messages within the existing limits and the passport when present) and calls the failover executor from AUD-02 with an `onEvent` callback. Until AUD-07 lands, providers deliver one final message; the adapter interface must already accept incremental events.
5. **HTTP** (`http.mjs`, mounted in `monitor.mjs`, authorised by the function from AUD-05): `POST /api/conv/send`, `GET /api/conv/events?conversationId=&after=` (server-sent events over a normal response; heartbeat comment every 15 s; closes cleanly on shutdown), `GET /api/conv/history`, `GET /api/conv/list?project=`, `POST /api/conv/cancel`, `POST /api/conv/meta`. Body limit 256 KB. No tokens in URLs.
6. **Legacy import** (`import-legacy.mjs`). For a conversation without a v2 log, import `planning-<thread>.json` and its archive once: emit message events with the original ids and timestamps, in order; mark the import in `meta.json`. Re-running imports nothing twice. Legacy files are not modified or removed.
7. **Switch.** Owl setting `chat.serviceV2` (default `false`). When off, nothing in the current chat path changes.

## Out of scope

Page changes (AUD-08); streaming adapters (AUD-07); council (AUD-10); external-session ingest (AUD-09); removing old stores.

## Mode

IMPLEMENT in a worktree. Server-only; safe to apply with the switch off.

## Tests (all with fake executors and temp folders under `<repo>/.tmp`)

- Append and replay: 1000 events, `readEvents({ afterSeq: 990 })` returns 10 in order; a torn last line (simulated crash) is ignored and the next append still gets the right `seq`.
- Idempotency: the same `clientId` twice creates one message and one job.
- Decoupling: the subscriber disconnects mid-job; the job finishes; a new subscriber with `after` receives the final message.
- Concurrency: two conversations run in parallel; two messages in one conversation run in order.
- Restart: a job marked running at start-up produces `job.interrupted`.
- Failure: executor returns class `limit` with attempts → `job.failed` carries class, `retryAt`, attempts.
- Import: a fixture `planning-*.json` with archive imports N messages once; second run imports zero; fixture files unchanged (hash).
- HTTP: authorisation, body limit, SSE framing and heartbeat, catch-up with `after`.

## Acceptance (PASS)

Tests pass. With the switch on in a throwaway owl directory (`VABES_OWL_DIR`) and a fake executor, a scripted client sends a message, drops the connection, reconnects and receives the answer; no file outside the temp folders changes. With the switch off, existing chat tests are unchanged.

## Stop conditions

A need to change the format of existing `planning-*.json` files or bindings; any write outside the project's `.dispatch/chats/v2/` and the owl directory.
