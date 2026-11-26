# AUD-09A — «Открыть в Claude Code»: the architect chat opens as the same Claude Code session (slice of AUD-09, wish W205)

Priority: P1 (the owner has asked for it several times) · Block 1 · Parent: `AUD-09-one-session-many-windows.en.md` · Design: `docs/audit-2026-11-11/02-unified-architect.ru.md`, layer 3 · Strong reviewer required: the route starts a process and decides who may write to a session · Global rules: `00-README.en.md`

## Context (checked on 2026-11-18)

- Vabes already keeps every planning chat on the Claude route as one Claude Code session. `app/lib/claude-chat-session.mjs` stores the binding in `<owlDir>/claude-chat-sessions/<sha256(project|thread|chatId)>.json` (`sessionId`); every turn runs `claude … -p --output-format json [--resume <sessionId>]` in the working folder of the chat (`app/owl-brain.mjs` at `claudeChatSessions.run`, `app/lib/planning-architect-cli.mjs`).
- Claude Code documentation (`code.claude.com/docs/en/sessions`): sessions created with `claude -p` are left out of the session picker and of `claude --continue`, but `claude --resume <session-id>` resumes them, from any directory. So the owner cannot find the architect's session in Claude Code by himself: only Vabes knows the id.
- Same page: two processes that resume one session interleave their messages into one transcript. There is no lock. The single writer is ours to enforce.
- `code.claude.com/docs/en/remote-control`: `/remote-control` typed inside a running session carries the conversation over to claude.ai/code and to the Claude mobile app; it needs the subscription login and a process that keeps running.

Part A of AUD-09 (live experiments S1–S7) is not needed for this slice: what it uses is documented behaviour. The owner-present acceptance below is the check.

## Goal

From the header of an architect chat the owner opens the same conversation in Claude Code inside the Vabes terminal panel, continues it there (and, if he wants, on the phone), and comes back. Vabes never writes to a session while it is open outside.

## Scope

1. **Command builder** — new pure module `app/lib/chat-external-session.mjs`: `buildExternalOpen({ exe, sessionId, folder, mode, mcpConfigPath, allowedProjects })` → `{ command }`, one PowerShell line: it sets `$env:VABES_MCP_ALLOWED_PROJECTS` and `$env:VABES_MCP_KNOWLEDGE_ROOT` for that shell exactly as the headless call does, then runs `& '<exe>' --resume <sessionId> --strict-mcp-config --mcp-config '<mcpConfigPath>'`; in advice mode it adds `--permission-mode plan`. It never emits `--permission-prompts`, `--restricted`, `--dangerously-*`, `--force` or `--yolo`: in the terminal the owner answers Claude Code's own questions. Every value is validated: the id by the UUID pattern of `claude-chat-session.mjs`; paths absolute and existing; single quotes doubled inside single-quoted PowerShell strings. `exe` comes from the cached CLI resolver.
2. **Binding lookup** — `lookup(identity)` on the bridge of `claude-chat-session.mjs`, read-only. With `chat.serviceV2` on, the conversation bindings come first (`readConversationBindings`, `mergeLegacyClaudeBinding`), the legacy file second. No binding: the menu item is disabled with «Сначала отправьте в этот чат одно сообщение по маршруту Claude».
3. **Route** `POST /api/chat/external-open` with `{ project, thread, chatId, mode, target }`, `target` being `terminal` or `copy`; the token and Host checks of the other chat routes, plus the header `x-vabes-owner-action: external-open`. The folder is resolved on the server the way a chat turn resolves its working folder; the page sends no path and no command text. `copy` returns `{ command }` and starts nothing. `terminal` creates a session through the existing terminal module in that folder, named «Claude Code · <chat title>», writes the command into it and returns its id. No MCP tool, owl action or architect tool reaches this route.
4. **Single writer, both ways.** While a terminal session opened by this route is running, the bridge answers a turn for that identity without calling the CLI: «Беседа открыта в Claude Code — пишите там. Закройте вкладку терминала, чтобы вернуться сюда.» The state is kept in memory and follows the terminal session: when it ends (exit, close, board restart) the chat is free again. While a Vabes turn for that identity is running, `target: terminal` answers 409 «Архитектор сейчас отвечает в Vabes — дождитесь ответа».
5. **Chat header.** A menu «Открыть в…» with «Claude Code в терминале» and «Скопировать команду», and under them one line: «На телефон: в открывшейся сессии наберите /remote-control — беседа появится в приложении Claude и на claude.ai/code». While the chat is open outside: a banner with the text of item 4 and a button «Вернуть управление», which closes that terminal session after one confirmation. A chat on another route shows the menu disabled with «Пока только для маршрута Claude». Russian and English through the existing pair helpers. The chats hub block through `tools/build-chats-hub.mjs` (free on this base, ruling 56), parity test green; the inline script by exact replacement; no one-off patch script on the branch.
6. **Journal.** One line per open in the architect channel journal: time, project, thread, target. No command text and no session id.

## Out of scope

What is written outside appearing in the Vabes feed (AUD-09B: transcript importer, hooks, bridge token); Claude Desktop, Codex and Cursor entries; any change of how a headless turn is built; any write to the owner's Claude Code settings; reading transcripts. Known limit, not fixed here: in Claude Code each owner turn shows the whole prompt that Vabes builds (role, project rules, board digest), not only his words.

## Base, branch, mode

IMPLEMENT. Branch `cursor/AUD-09A`, **stack** on the head of `cursor/AUD-08-r2`, `9656e3b0d1d6b4a1076dff0792d9c5568ed99b30`: it changed the same chat header and send path and holds a GO. It must work with `chat.serviceV2` off and on. No real `claude` call in any test.

## Tests

- Builder: a table of advice and work mode; a path with spaces; a quote in a value; an invalid id is refused; no forbidden flag in any output.
- Lookup: legacy file; conversation meta; none; corrupt file.
- Route: no token → 403; foreign Host → 403; no owner-action header → 403; unknown chat → 404; no binding → 409; a running Vabes turn → 409; `copy` returns the command and creates no terminal session.
- Single writer with a fake terminal module: a turn is refused while the session runs and accepted after it ends; a mutation that removes either guard fails a test.
- Header: the menu states (bound, not bound, another route, open outside).
- Both parity tests, `app/lib/index-main-script-parse.test.mjs`, the whole suite inside `app\`, 0 net-new.

## Acceptance (PASS), owner-present after apply

1. Main architect chat on the Claude route → «Открыть в…» → «Claude Code в терминале»: the terminal tab starts Claude Code with the earlier conversation of this chat.
2. Write there «Запомни слово АРБУЗ» and get the answer. While the tab is open, the Vabes chat shows the banner and does not send.
3. Close the tab or press «Вернуть управление», then ask in Vabes «Какое слово я просил запомнить?» — the answer is «АРБУЗ».
4. Optional: `/remote-control` in the terminal session — the conversation is in the Claude app on the phone.

## Stop conditions

The installed CLI refuses to resume a `-p` session interactively: report its message and stop. The terminal module cannot run a command line in a new session without a change of its public contract: report what it needs and stop.
