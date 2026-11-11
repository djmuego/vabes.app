# CHATS-PROJECTS-ROOT-1111 — a «Projects folder» setting and the «Все проекты» folder in the Orchestrator workspace

Vabes architect, 2026-11-11. Direct owner request. Implementer: the owner's Codex desktop; fallback K. Reviewer: Vabes architect. Owner-facing record: W196 in `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md`. Follows W195 (`plans/chats-workspace-scope-1111-for-codex.en.md`, v1 live).

## Owner request (11.11, summary)
In the Vabes chat, «Файлы» now has one chip per project. The owner also wants a chip «Все проекты» that opens the folder holding all of his projects (on his PC `D:\project`). That folder must be assignable in Settings. Every new client must be able to set it correctly during setup, so the workspace works from day one.

## Facts (primary, 11.11)
1. `handleChatFiles` (`app/lib/chats-files.mjs`) and `createChatTerminal` (`app/lib/chats-terminal.mjs`) resolve `project` only through `resolveChatDispatchDir` (`app/lib/chat-sessions.mjs`), so only a registered project key is accepted.
2. The file root is `pr.folder || dirname(dispatchDir)`; the guard is `locateWorkspacePath` + `withinWorkspace` (`project-workspace-file-guard.mjs`), which already hides secrets such as `.env`.
3. The terminal cwd is `dirname(resolved.dispatchDir)`; sessions are grouped by `project`.
4. Settings live in `owl-brain.mjs`: `settings()` reads `SETFILE`, `save(body)` merges known sections (`voice`, `mcp`, `planning`, `reasoning`, …), and `publicStatus` exposes them to the page.
5. W195 v1 (client): in Orchestrator focus, Files, Terminal and Browser show project chips (`data-chats-ws-project`, stored in `chats.ws.project.all`, default `vabes`).

## Changes
- **PR-1. Setting.** New section `workspace` in owl settings: `{ projectsRoot: string, hidden: string[] }`.
  - `save` accepts `workspaceProjectsRoot` and `workspaceHidden`; `publicStatus` returns `workspace.projectsRoot`, `workspace.hidden`, `workspace.suggested` and `workspace.outside`.
  - Validation in a pure `app/lib/projects-root.mjs` with node:test:
    - the path is absolute, exists and is a directory, after `realpath`;
    - it is not a drive root (`C:\`, `D:\`, `/`), not the home folder itself, and not under `Windows`, `Program Files*`, `ProgramData` or `AppData`;
    - names in `hidden` are single folder names, never paths.
  - Errors come back as Russian and English messages, as other settings do.
- **PR-2. Suggestion.** `suggestProjectsRoot(projects)` returns the deepest common parent of all registered project folders, if it passes PR-1 validation, else `''`. On the owner's PC this gives `D:\project`. `outside` lists registered projects whose folder is not under `projectsRoot`.
- **PR-3. Settings UI.** Add a block «Папка проектов» to Settings, next to the connections and projects settings:
  - path field with the hint «Где лежат все твои проекты, например D:\project», plus «Подставить» (fills the suggestion) and «Сохранить»;
  - «Скрыть папки» (comma-separated names, for example `vibes.app, _ПУЛЬТ`);
  - a warning line when `outside` is not empty.
  - A native folder picker is out of scope: the board runs in a browser.
- **PR-4. First run and new clients.** Ask for the projects folder in the setup flow:
  - if Vabes has a first-run or «Подключить проект» flow, add the step there;
  - in every case, while `projectsRoot` is empty, the Vabes Files and Terminal tabs show a card «Назначь папку проектов» with the suggested path and «Сохранить», saved through the same endpoint;
  - when a new project is connected outside `projectsRoot`, show a one-line note.
- **PR-5. Files.** `project=all` maps to `projectsRoot`.
  - Reuse `locateWorkspacePath` and `withinWorkspace` with that root; keep the secret hiding.
  - Names in `hidden` and the folders `worktrees` and `logs` of every project stay visible, since they belong to the owner; `hidden` only drops top-level names under the root.
  - Uploads are rejected at the root level itself (`403 upload-root`) and allowed inside subfolders.
  - With `projectsRoot` empty, `project=all` returns `404 projects-root-unset`.
- **PR-6. Terminal.** `project=all` opens PowerShell in `projectsRoot`, as its own session group `all`. The cycle selector is hidden for `all`, because it has no lanes.
- **PR-7. Client.**
  - When `projectsRoot` is set, the Orchestrator chips in Files, Terminal and Browser start with «Все проекты» (`data-chats-ws-project="all"`), and it is the default.
  - The files tree root label is the folder name, for example `project`.
  - Project chats are unchanged.
  - `chats-hub.mjs` gets `ctx.projectsRoot` (name only, never the full path in HTML attributes other than the label); rebuild the embed with `tools/build-chats-hub.mjs`.

## Rules
- Claim the exact files on BOARD first. Preserve uncommitted edits: baseline hash guard and atomic replacement.
- The server part needs a board restart. Prepare it on a branch, then go live only in the owner-present window, after GO-SEC: the terminal gets a wider root.
- No cycle starts, no git operations in `D:\project\vabes.app`. Secrets and `.env` stay hidden. No provider calls.
- Do not touch the voice-live (W89) and cycle-chat (CHAT-CYCLE-CHILD-*) files.

## Acceptance (browser, 1280 × 720 and 1920 × 1080, RU and EN)
1. Settings: «Подставить» fills `D:\project`; «Сохранить» persists it across a board restart. `C:\`, `C:\Windows`, a relative path and a missing folder are rejected with a clear message (tests).
2. Vabes chat → Files → «Все проекты»: the top level lists the folders under `D:\project`, except the hidden names; opening `luna` works; `..`, absolute paths and junctions out of the root are rejected (tests).
3. Upload at the root is refused; upload inside a project folder works.
4. Vabes Terminal → «Все проекты»: `Get-Location` prints `D:\project`. Project terminals are unchanged. Switching chats keeps the sessions.
5. With the setting empty: the card «Назначь папку проектов» appears with the suggestion; after saving, «Все проекты» appears without a reload.
6. Focused tests pass, `index-main-script-parse` passes, and the BOARD line DONE lists files, test counts and browser checks.
