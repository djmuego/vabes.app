# AUD-11 — Workspace panel hardening

Priority: P2 · Block 1 · Owner concern: "the extra window on the right — I worry it is shaky" · Depends on: AUD-04, AUD-08 · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/03-chat-and-workspace.ru.md`, section 4

## Context

The right-hand workspace (W195, W196) has four tabs: Project, Browser, Files, Terminal. In the orchestrator chat it is global (project chips and «Все проекты» = the owner's projects folder); in a project chat it is scoped to that project. Assessment from the audit:

- Terminal (`app/lib/chats-terminal.mjs`, `app/chats-terminal-ui.js`): node-pty sessions live in the board process; token, Host and Origin are checked; the child environment is filtered; at most 12 sessions per kind; output buffer 256 KB in memory. Every board restart kills all sessions, and the page gets no explanation.
- Files (`app/lib/chats-files.mjs`): path guard, hidden secrets, upload refused at the root of «Все проекты».
- Browser (`app/chats-browser-ui.js`): foreign origins are sandboxed.
- The folder shown in the workspace is chosen independently of the folder the architect of that chat works in.

## Goal

After a page reload or a board restart the owner always sees what happened to each terminal and can continue in one click; the workspace and the chat agree about the folder.

## Scope

1. **Session list and re-attach.** Ensure the terminal API has a list action that returns live sessions with name, project scope, folder, start time and last activity; the page re-attaches to them after reload and after the silent re-sync introduced by AUD-04. Add tests for the list and for re-attach with a cursor.
2. **Ended sessions are explained.** Keep a small ledger `.tmp/terminal-sessions.jsonl` (open and close records: id, name, scope, folder, times, close reason — no terminal content). After a board restart the panel shows the sessions that existed before it as «Сессия завершена перезапуском табло» with a button «Открыть заново в той же папке».
3. **Graceful notice.** On the `shutdown` action from AUD-04 the server writes one line into each terminal buffer before disposing it, so that a page still attached shows why it ended.
4. **No content on disk.** Terminal output stays in memory only. Do not add a scrollback file.
5. **Polling manners.** When the board is unreachable the terminal and files panels back off (1 s, 2 s, 5 s, 10 s) and show one quiet status line instead of repeated errors; they recover without a reload.
6. **Files listing.** Cache a directory listing for 2 seconds per folder; cap a listing at 2000 entries with a «показаны первые 2000» line; never recurse eagerly.
7. **Folder agreement.** The conversation's working folder (conversation meta, AUD-06) is the default scope of Files and Terminal for that chat; the orchestrator chat defaults to «Все проекты» when the projects folder is set. If the owner switches the chip, show a small «папка окна ≠ папка беседы» mark with a one-click return. The chat header and the panel show the same folder label.
8. **Limits visible.** When the session limit is reached, the «+» control explains it and lists sessions that can be closed.
9. **Tests** for: session limit, tree termination on close, list after simulated restart (ledger), back-off helper, listing cache and cap, folder-agreement helper.

## Out of scope

A separate pty host process that survives board restarts (consider only if restarts remain frequent after AUD-04 and AUD-00); streaming terminal transport; file editing or deletion from the panel; browser automation.

## Mode

IMPLEMENT in a worktree; apply with a restart in an owner-present window.

## Files

`app/lib/chats-terminal.mjs`, `app/chats-terminal-ui.js`, `app/lib/chats-files.mjs`, `app/chats-files-ui.js`, the workspace functions in the main inline script of `app/index.html` (`chatsWsGet`, `CHATS_WS_SCOPE` area), `app/lib/chats-hub.mjs` plus regenerated embed, tests.

## Acceptance (PASS), owner-present

1. Open two terminals, reload the page: both re-attach with their output.
2. Restart the board through the gate: the page does not reload; both sessions are shown as ended by the restart; «Открыть заново» opens a new session in the same folder.
3. Stop the board for 20 seconds and start it: panels show one status line and recover alone.
4. In a project chat the Terminal opens in that project's folder; in the orchestrator chat with the projects folder set it opens there.
5. No terminal output is found in any file under `.tmp`.

## Stop conditions

A change would weaken the Host, Origin or token checks of the terminal or files routes; a requirement would need terminal content to be written to disk.
