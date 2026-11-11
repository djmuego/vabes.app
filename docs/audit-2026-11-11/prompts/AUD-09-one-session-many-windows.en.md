# AUD-09 — One session, many windows

Priority: P1 · Block 1 · Owner request: "one architect, both in Vabes and in Claude Code (or Codex, Cursor)" · Depends on: AUD-07, AUD-08 · Strong reviewer required · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/02-unified-architect.ru.md`, layer 3

## Context

Vabes already binds a chat to one Claude Code session and resumes it (`app/lib/claude-chat-session.mjs`; four bindings exist and their transcripts were found). Claude Code stores a session as `%USERPROFILE%\.claude\projects\<cwd-with-dashes>\<sessionId>.jsonl`; the file name equals the session id; lines carry `type` (`user`, `assistant`, `system`, …), `message.role`, `uuid`, `parentUuid`, `timestamp`, `cwd`, `sessionId`, `isSidechain`. Installed CLI options that matter (from `--help` on 2026-11-11): Claude `--resume`, `--session-id`, `--desktop`, `--remote-control [name]`, `--fork-session`, `--settings <file-or-json>`, hooks; Codex `resume`, `exec resume`, `queue`, `agents`, `hooks.json` (a `stop` hook is already configured by the owner); Cursor `--resume [chatId]`, `create-chat`, `ls`.

Canon to respect: `plans/vabes-mcp-architect-1110.en.md` — Vabes owns the canonical chat history; one active writer; the MCP process and external tools never receive the board page token.

## Goal

The owner can open the same architect session from Vabes in a terminal, in Claude Desktop or on the phone, and whatever is said there appears in the Vabes conversation.

## Part A — Spikes first (owner-present, results recorded in `docs/audit-2026-11-11/evidence/aud-09-spikes.md`)

Use a throwaway conversation and short questions. For each spike record: command, observed behaviour, decision.

- S1. After two headless Vabes turns, run `claude --resume <id>` in a terminal in the conversation's folder: is the history visible? After one interactive turn, does a headless `-p --resume <id>` turn see it, with the same session id and the same transcript file?
- S2. With the interactive session open and idle, send a headless turn to the same id: error, fork, or shared history? This decides the single-writer policy (hard lock or warning).
- S3. `claude --desktop --resume <id>`: does the Microsoft Store build of Claude Desktop open that session?
- S4. `claude --resume <id> --remote-control "Vabes · Architect"`: does the session appear in the Claude mobile app and on claude.ai/code, and what does it require?
- S5. Hook payloads: with a temporary settings file passed by `--settings` (do not edit the user's settings), register `UserPromptSubmit` and `Stop` hooks that write the names of the received JSON fields to a temp file. Record the field names (expected: session id, transcript path, cwd, prompt).
- S6. Codex: `codex resume <thread_id>` after headless turns; `codex exec resume` after an interactive turn; field names received by a `stop` hook.
- S7. Cursor: `agent --resume <chatId>` after headless turns and back; whether the installed version has hooks.

Implement only what the spikes prove. Anything unproven is listed as "not supported yet" in the menu.

## Part B — Implementation

1. **"Open in…" menu** in the chat header, built from the conversation bindings:
   - «Claude Code в терминале»: open a session in the Vabes terminal panel in the conversation's folder and run `claude --resume <id>`.
   - «Claude Desktop»: start `claude --desktop --resume <id>` detached (if S3 passed).
   - «На телефон»: run `claude --resume <id> --remote-control "<chat title>"` in a named terminal session that stays open (if S4 passed); show a short note about the requirement.
   - Codex and Cursor entries according to S6 and S7.
   - «Скопировать команду».
   The command is built on the server from the binding; the page never passes a free-form command for this action.
2. **Ingest endpoint** `POST /api/conv/ingest`: authorised by a separate bridge token (32 random bytes in `<owlDir>/bridge-token`, created on first use; it grants only this endpoint). Body `{ provider, sessionRef, cwd, event }`. The server finds the conversation by binding and runs the importer. With the setting «Показывать внешние сессии» on, a session in a registered project folder without a binding becomes a new conversation marked external.
3. **Importer for Claude transcripts** (`app/lib/conversation/import-claude-transcript.mjs`): read-only; resume from a stored byte offset; accept `user` lines with text content and `assistant` lines with text blocks; skip tool results, meta lines and `isSidechain`; de-duplicate by `uuid`; skip the ranges written by Vabes' own jobs (store the offset at job end); append `import.external` message events with `origin: 'claude-code'`. Unknown shapes: log once per session and stop importing that session, never throw. Importers for Codex and Cursor only if S6 and S7 show a stable source.
4. **Hook script** `app/bridge/vabes-hook.mjs`: no dependencies; reads the hook JSON from stdin, posts to the ingest endpoint with the bridge token, 1.5 s timeout, always exits 0, writes nothing to stdout, logs errors to `<owlDir>/bridge.log`.
5. **Hook installer** in Settings («Мост с Claude Code и Codex»): shows the target file, the exact entries and a preview; «Подключить» merges the entries (existing hooks preserved, a dated backup copy of the settings file is made beside it); «Отключить» removes only entries that point to `vabes-hook.mjs`. This writes to the owner's personal tool settings outside the project folder, so it happens only on the owner's click, never automatically.
6. **Fallback without hooks:** while a conversation with a Claude binding is open on the page, check the transcript's size every 3 s and import when it grows.
7. **Single writer.** Conversation meta gets `externalActive { provider, since }`: set when Vabes opens an interactive session from the menu or when ingest events arrive while no Vabes job runs; cleared when the launched process exits or 10 minutes after the last event. While set, the compose box shows «Беседа открыта в Claude Code — пиши там, лента здесь обновляется» and a button «Забрать управление». If S2 showed that concurrent turns damage history, sending is blocked until the button is pressed; otherwise it is a warning.
8. Imported messages are displayed with an origin badge and are included in the context for later Vabes turns only through the provider's own session (do not re-send them as text to the same provider).

## Out of scope

Syncing provider cloud histories; editing or deleting provider transcripts; installing hooks without the owner's click; MCP tools for chat (AUD-13).

## Mode

Part A: owner-present experiments, no code. Part B: IMPLEMENT in a worktree behind `chat.serviceV2`.

## Tests

- Importer against scrubbed transcript fixtures: correct messages, order, de-duplication, offset resume, Vabes-written ranges skipped, unknown shape handled.
- Ingest: bridge token accepted only on this route; page token and no token refused; body limit; unknown session ignored when the external-sessions setting is off.
- Hook installer on fixture settings files: merge preserves foreign hooks, backup created, removal restores the original content byte for byte.
- Command builder for each menu item from a binding.
- Single-writer state transitions with a fake clock.

## Acceptance (PASS), owner-present

Ask a question in Vabes; open the session in the terminal from the menu; ask a follow-up there; the question and the answer appear in the Vabes chat within 5 s with the origin badge; return to Vabes, take control and ask "what did I ask in the terminal?" — the architect answers correctly. Spike note committed with decisions for S1–S7.

## Stop conditions

S1 fails (the session cannot be shared at all): stop and report; the fallback is the MCP bridge of AUD-13. Any step would require reading credentials or writing into a provider's transcript.
