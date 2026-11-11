# AUD-22 — Chat presentation

Priority: P2 · Block 5 · Findings: C-07, C-08, U-06 · Depends on: AUD-08, AUD-20 · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/03-chat-and-workspace.ru.md` section 3, `06-ui-design.ru.md`

## Context

After AUD-08 the chat renders formatted text, streams replies and shows plain error rows. What is still missing for a clear, calm chat: one place that says who answers and with what rights, well-designed error and status states, and consistent message styling from the token scales. Facts about who answers are spread over the route selector in the chat menu and three Settings tabs («Архитектор», «Мета-архитектор», «Подключения»).

## Goal

At a glance the owner sees who answers in this chat, in which mode and folder, and what is happening now; every failure offers the next action.

## Scope

1. **Conversation header line** (one row, truncating gracefully): lead provider badge with health colour; mode chip («Совет» / «Работа», from AUD-05); folder name with full path in the tooltip; limit state when known («лимит до 17.11 06:15»); the «Открыть в…» menu (AUD-09); the «Совет» toggle state when on. Clicking the provider badge opens the provider choice for this conversation (per conversation, from AUD-06).
2. **Message styling** from tokens: readable line length (maximum 80 characters for prose, full width for tables and code), code blocks with language label and copy button, tables that scroll horizontally inside their own box, quoted blocks, links styled and opening in the built-in browser tab of the workspace by default with a modifier to open outside.
3. **Streaming state**: phase text («запускаю», «читаю файлы», «пишу»), elapsed time, and a stop button that calls cancel. No layout shift when the final message replaces the stream.
4. **Error cards** by class: `limit` (provider, reset time, buttons «Ответить через <следующий провайдер>», «Напомнить после сброса»), `auth` («Войти в <CLI>» with the exact command and a copy button), `not-installed`, `usage` (configuration error — «Открыть диагностику»), `timeout` («Повторить», «Повторить в режиме „Совет“»), `interrupted` («Повторить»). Texts follow the brand book: sentence case, no blame, one action first.
5. **Origin badges** for imported and MCP-posted messages (AUD-09, AUD-13) and collapsed opinion cards (AUD-10) share one component style.
6. **Empty and first-use states**: an empty conversation shows three example prompts relevant to its scope (orchestrator or project) and the current mode.
7. **Settings clean-up**: a single tab «Кто отвечает» replaces the scattered explanations — default order of providers, failover on/off, default mode, council settings, power profiles; the tabs «Архитектор» (escalation rules) and «Мета-архитектор» keep only their own subject and link here.
8. **Copy review** of every string added in AUD-01, 02, 05, 08, 09, 10 with the brand book; Russian and English pairs.

## Out of scope

Voice call UI, Home and Hub, new features in the workspace panel, animation beyond existing motion tokens.

## Mode

IMPLEMENT in a worktree; visual acceptance through the owner's test sheet with screenshots in both languages.

## Tests

- Header model: a pure function from conversation meta and provider health to the header view model, with a table of cases (blocked lead, work mode, external session active, council on).
- Error-card model per class, including the "next provider" choice from the failover order.
- String table completeness: every key has Russian and English text; no key is unused.
- Link handling: only `http:` and `https:` are clickable.

## Acceptance (PASS), owner-present

For each error class a deliberately triggered or simulated failure shows the right card and its first action works; the header shows provider, mode and folder for an orchestrator chat and a project chat; a long reply with a table and code stays readable at 1280 and 1920 px; screenshots signed in the test sheet.

## Stop conditions

A required string or behaviour conflicts with the brand book; a header element does not fit at 1024 px without hiding the mode chip (the mode chip is never hidden).
