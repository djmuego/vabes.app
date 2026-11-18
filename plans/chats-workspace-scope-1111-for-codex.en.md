# CHATS-WORKSPACE-SCOPE-1111 — the Orchestrator gets a global workspace, every project keeps its own

Vabes architect, 2026-11-11. Direct owner request. Implementer: the owner's Codex desktop (author of the Chats UI); fallback K. Reviewer: Vabes architect. Owner-facing record: W195 in `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md`.

## Owner request (11.11, summary)
Vabes is the top level, so its chat gets a workspace that covers all projects. The right panel (Проект · Браузер · Файлы · Терминал) shows the Orchestrator's own view when Vabes is open: all projects, all project folders, its own terminal. Each project keeps its own panel: own files, own terminal, own browser address. Clicking Vabes must highlight Vabes, the same way a selected project is highlighted. That keeps the hierarchy visible.

## Facts (source in the primary, 11.11)
1. `renderChatsHubPage` binds the whole workspace to `projectKey` = `chatsHubProjectKey()` (the last selected project). The Orchestrator chat therefore shows the files, terminal and browser of whichever project was clicked last. Screenshot 11.11: the Orchestrator chat is open, the header reads «PULSATORIA · Метаархитектор», and the files are PULSATORIA's.
2. Highlight: the Orchestrator card is on only when `navFocus !== 'project'`; a project row is on only when `navFocus === 'project'`. After a project click, `navFocus` stays `project` while the Orchestrator chat is shown, so Vabes is not highlighted and the project row is (screenshot 2, Луна).
3. `handleChatFiles` and `/api/chat-terminal` accept only a registered project key (`resolveChatDispatchDir`). There is no scope for all projects.

## Changes
- **WS-1. One scope rule.** `workspaceScope = navFocus === 'orchestrator' ? 'all' : projectKey`. Clicking the Vabes card always sets `navFocus = 'orchestrator'`; clicking a project row, project folder or a project agent sets `navFocus = 'project'`. Only one of them is highlighted at a time.
- **WS-2. Header.** Orchestrator: «Vabes · Мультиоркестратор · <session name>». Project chats keep «<Project> · <agent> · <session name>».
- **WS-3. «Проект» tab in scope `all` = «Все проекты».** One compact card per registered project: name, goal line, cycles working / idle / stopped, last event, button «Открыть проект». No new data source: reuse `/api/status` and the project registry.
- **WS-4. «Файлы» in scope `all`.** A virtual root «Все проекты» with one folder per registered project, each mapped to that project's own root from the registry. Never expose the raw parent directory (`D:\project` holds dead and service folders such as `vibes.app` and `_ПУЛЬТ`). Server: `project=all` with `path=<projectKey>/<relative>`; the existing workspace guard is applied per project root. Uploads in scope `all` only inside a project folder, never at the virtual root.
- **WS-5. «Терминал» in scope `all`.** A separate session group `all`, shown only in the Orchestrator panel. Working directory: the common parent of all registered project roots when they share one, otherwise the Vabes root. The project terminals stay per project. Switching chats never kills sessions.
- **WS-6. «Браузер».** The saved address is per scope (`chats.browser.url.all` and `chats.browser.url.<project>`).
- **WS-7. Persistence.** Tab, panel width and full-screen state are remembered per scope, so the Orchestrator and each project open where the owner left them.

## Rules
- Claim the exact files on BOARD first. Preserve the current uncommitted edits (baseline hash guard, atomic replacement). Rebuild embeds only with the standard chats-hub build.
- No restart, no cycle starts, no git operations in `D:\project\vabes.app`. Secrets and `.env` files stay hidden in the file tree, as today.
- Do not touch the voice-live (W89) and cycle-chat (CHAT-CYCLE-CHILD-*) files.

## Acceptance (browser, 1280 × 720 and 1920 × 1080, RU and EN)
1. Click Vabes: Vabes is highlighted, no project row is highlighted, the header reads «Vabes · Мультиоркестратор».
2. In the Vabes chat: «Проект» lists all five projects; «Файлы» shows five project folders and nothing else from `D:\project`; «Терминал» opens a session in the common parent.
3. Click Луна: Луна is highlighted, files and terminal are Луна's. Back to Vabes: the global view returns, with the same tab and terminal session as before.
4. A path that escapes a project root through `project=all` is rejected (test).
5. Focused tests pass, the main script parses, and the BOARD line DONE lists files, test counts and browser checks.

## Status 2026-11-11 — v1 done by the Vabes architect (client only)
Files: `app/lib/chats-hub.mjs` (embed rebuilt with `tools/build-chats-hub.mjs`) and the inline script and CSS in `app/index.html`. No server change, no restart.
- WS-1 done. `renderChatsPage` follows `CHATS_NAV_FOCUS`: the Orchestrator focus always shows thread `architect`; a project focus never does: a stored `architect` becomes `project-architect`. `openChatsWithMetaArchitect` sets the Orchestrator focus. Clicks on a project folder or a chat row now render with `force`, because the compose lock deferred them while the input had focus.
- WS-2 done: «Vabes · Мультиоркестратор».
- WS-3 done from `D.lanes`: per project, cycles working / idle (idle and stuck) / stopped, plus «Чат проекта» and «Открыть проект».
- WS-4 and WS-5, interim: in scope `all`, Files, Terminal and Browser get a row of project chips (`data-chats-ws-project`, saved in `chats.ws.project.all`, default `vabes`). The surfaces use that project key, so the existing server guards apply unchanged. Terminal sessions stay per project.
- WS-6 and WS-7 done: browser address, tab, width and full-screen state are stored per scope (`<key>.all` or `<key>.<project>`), falling back to the old global keys.
- Checks: `chats-hub` 15/15, `index-main-script-parse` 1/1, `planning-chat-threads` 9/9; ad-hoc render checks 8/8. Live, in the built-in browser: Vabes highlighted with five chips; Луна highlighted, its files and terminal, tab remembered; back to Vabes, the global view with its own tab; a chip switches the terminal and files to PULSATORIA.

Remaining for Codex: server scope `project=all` for one tree of all project folders (WS-4) with the escape test (acceptance 4); a separate terminal group `all` (WS-5); a test in `chats-hub.test.mjs` for both scopes.
