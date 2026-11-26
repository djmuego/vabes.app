# CHATS-OWNER-FIXES-1110 — chat menu, named sessions, terminal focus, no Hub in the workspace

Vabes architect, 2026-11-10. Direct owner request. Implementer: the owner's Codex desktop (same author as CHAT-OWNER-UX-1109); fallback K. Reviewer: Vabes architect. Owner-facing record: W191–W192 in `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md`.

## Owner request (10.11, summary)
1. The Orchestrator row (Vabes, pinned on top) can never be deleted, archived, renamed or unpinned. Its menu has two items only: «Новый чат» and «История диалогов».
2. Deleting or archiving a chat must work. After it, a new chat opens and the owner is offered to name it. The session name must be visible, so that from a remote desktop he knows which session is open.
3. Remove the Hub from the browser of the Chats workspace; it is not needed there.
4. The terminal must work without glitches. The cycle dropdown in the terminal does not open reliably.

## Verified facts (live board 7.3.1 at 127.0.0.1:7090, in-app browser, 10.11 ~01:05; source = primary checkout)
1. **Root cause of the terminal glitches and the dropdown.** `app/lib/chats-hub.mjs:606` puts `data-chats-cli-channel` on the hub root element. The document click handler in `app/index.html` (`const cliSphere=event.target.closest?.('[data-chats-cli-channel]');`) therefore matches the root for every click inside Chats and runs `lsSet(...)`, `setChatsTerminalChannel(...)` and `renderChatsPage()`. The full re-render detaches and re-inserts the preserved terminal node, so focus goes to `BODY`: an open `<select>` closes, and xterm stops receiving keys right after the owner clicks into it. Evidence: clicking the cycle select and clicking inside xterm each logged a render from that handler, with `document.activeElement` = `BODY` afterwards. With the root attribute removed in the page (simulation of FIX-1), there was no render, focus stayed, and `echo vabes-qa-ok; echo Привет-Vabes` printed both lines in about 0.3 s. The test session was closed; the server listed no sessions afterwards.
2. `planningComposeUiLock()` and the capture `focusout` flush do not cover the terminal (cycle select, xterm textarea), the files panel or the browser address field. A status-driven `renderChatsPage()` (`maybeRefreshChatsHubFromStatus`) also steals focus. Evidence: with the select focused, `renderChatsPage()` ran and focus moved to `BODY`.
3. **One static context menu for every row.** `renderPlanningChatContextMenuHTML` renders six items for all rows. On the Orchestrator row (`data-chats-project-key="meta-architect"`, thread `architect`), Pin, Rename, Archive and Delete only show «нельзя» toasts. The menu handler uses `chatsHubProjectKey()` instead of the clicked row's project. For an agent row of a project that is not selected, rename, archive and delete therefore write into another project's thread meta and clear messages under the wrong key. The project architect row (`project-architect`) is not protected at all: «Удалить» clears its messages, while the row itself comes back on the next render, because the project architect is always rebuilt. That is silent data loss.
4. «Новый чат» (`startNamedPlanningChat`) already asks for a name, but an empty name aborts with a toast. `chats-history-store.mjs` has no delete. `openChatHistory` keeps the original row in the archive, and the reopened dialog is archived again on the next new chat, so the history fills with duplicates.
5. The workspace has the tabs Проект · Хаб · Браузер · Файлы · Терминал. «Хаб» shows `/galaxy/?project=<key>`, and the Browser start URL is the same `/galaxy/?project=<key>`, which redirects to the Hub map.
6. Typo: «Мультиорхестратор» (`chats-hub.mjs:210`) should be «Мультиоркестратор».

## Changes (P0 unless marked)
- **FIX-1. The click handler matches only the CLI buttons.** In `app/index.html`, change `closest?.('[data-chats-cli-channel]')` to `closest?.('button[data-chats-cli-channel]')`. Keep the root attribute, because the CSS skins (`.chats-vsc[data-chats-cli-channel=…]`) and `chats-hub.test.mjs` use it.
- **FIX-2. Do not re-render while the owner works in the workspace.**
  - `planningComposeUiLock()` returns true when `document.activeElement` is inside `[data-chat-terminal]`, `[data-chat-files]` or `[data-chat-browser]`.
  - The capture `focusout` listener queues `flushDeferredPlanningChatsRender` when focus leaves those containers (`event.relatedTarget` is outside them).
  - After any forced re-render, return focus to xterm if it had focus before.
- **FIX-3. The menu depends on the row.**
  - `openPlanningChatMenu(x, y, threadId, projectKey)` stores `{threadId, projectKey}`. The `contextmenu` handler passes `item.dataset.chatsProjectKey`.
  - Architect rows show only «Новый чат» and «История диалогов»: the Orchestrator (`architect`) and each project architect (`project-architect`). The owner named only the Orchestrator; the project architect gets the same protection because deleting it wipes the conversation while the row comes back. The owner can loosen this later.
  - Custom agent rows (`agent-*`, `userCreated`) show all six items, and the pin item reads «Закрепить» or «Открепить» according to its state.
  - The handler uses the stored `projectKey`, except for `meta-architect`, which keeps today's behaviour for new chat and history. Remove the «нельзя» toasts, since those items can no longer be reached.
  - Add `data-chat-menu-scope="agent"` to pin, rename, archive and delete in `renderPlanningChatContextMenuHTML`, and update `planning-chat-threads.test.mjs`.
- **FIX-4. Named sessions.**
  - `startNamedPlanningChat` prefills a default name: `<agent name> · DD.MM HH:mm`, where the agent name is the row nickname or «Vabes».
  - Enter accepts. An empty field means the default name. Esc cancels, and no new chat is created.
  - The chat head shows the session name for the Orchestrator and for agents, and `document.title` gets the suffix ` · <session name>`.
- **FIX-5. Deleting or archiving a dialog opens a new named chat.**
  - In `chats-history-store.mjs`, add `deleteChatHistory({storage, scope, id})` and `discardActiveChat({storage, scope, activeKey, name})`. The second one clears the active dialog without archiving it and writes the new active meta.
  - Remove the duplicates: `openChatHistory` moves the opened row out of the archive and keeps its id in the active meta, and `startNewChat` writes it back under the same id.
  - Export the new functions through `VabesChatsHub` with the standard embed build.
  - The «История диалогов» window gets a top row «Сейчас: <name>» with two buttons: «В архив» (save it to history, then start a new chat) and «Удалить» (discard it after confirmation, then start a new chat). Both then open the FIX-4 name prompt.
  - Every saved row gets «Удалить» with a confirmation.
  - On custom agent rows, «Архивировать» and «Удалить» keep their thread-level meaning: hide the agent chat, or remove it with its messages after confirmation. Afterwards the same project's architect chat is shown in its current dialog, without starting a new one.
- **FIX-6. No Hub in the workspace.**
  - Remove the «Хаб» tab and the `data-chats-workspace-view="hub"` block from `renderChatsHubPage`. A stored `chats.workspace.tab` value of `hub` becomes `project`.
  - The Browser starts with an empty address and the hint «Введите адрес страницы проекта». Ignore and clear any saved `chats.browser.url.<key>` that starts with `/galaxy/` or `/hub/`.
  - The main-menu Hub page and the `/hub/` route stay as they are.
- **FIX-7 (P1, separate slice, GO-SEC).** Push terminal output to the client instead of polling every 260 ms: a stream endpoint that sends a `{cursor, output}` chunk as soon as the PTY emits data. Read it with `fetch` streaming, so the token stays in a header. Fall back to polling. Target: keystroke echo within 50 ms on localhost.
- **FIX-8 (P2).** Change «Мультиорхестратор» to «Мультиоркестратор».

## Rules
- Claim the exact files on BOARD before editing. Preserve the current uncommitted edits in the primary: use the baseline hash guard and atomic replacement, as in CHAT-FILES-TREE-1109.
- Rebuild the embedded modules only with the standard build tool for the chats hub. Never hand-edit the generated embed.
- No restart, no cycle starts, no git operations in `D:\project\vabes.app`. No provider calls are needed.
- Do not touch the voice-live files (W89) or the cycle-chat files (CHAT-CYCLE-CHILD-*). If an exact file is claimed by someone else, stop and report.

## Acceptance (browser, 1280 × 720 and 1920 × 1080, RU and EN)
1. Clicking the cycle select opens it, and it stays open until a choice is made, also while cycles change state.
2. Click into the terminal, type `echo ok` and press Enter: the output appears, and focus stays in the terminal for 60 s during status polls.
3. A click anywhere in Chats outside the CLI buttons logs no render from the CLI handler (test: count `renderChatsPage` calls).
4. The Orchestrator and project architect menus have exactly two items. A custom agent row of a project that is not selected can be renamed, archived and deleted in its own project, and the other projects' meta stays unchanged (test).
5. «Новый чат» → Enter with an empty field → the chat head shows `<agent> · DD.MM HH:mm`.
6. History: deleting a saved dialog removes it. «В архив» and «Удалить» on the current dialog each open a new chat with the name prompt. Reopening a dialog and then starting a new chat leaves one copy (test).
7. The workspace has no «Хаб» tab. The Browser opens empty, even if `/galaxy/…` was saved before.
8. The main script still parses (`index-main-script-parse`), and the focused tests pass. The BOARD line DONE lists the files, the test counts and the browser checks.
