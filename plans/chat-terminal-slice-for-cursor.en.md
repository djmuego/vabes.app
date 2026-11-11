# CHAT-TERMINAL — server/dev slice for chats without extra Windows consoles (W124, W155)

Vabes architect, 2026-11-09. Terminal/server half of the Chats module. UI agent owns `app/index.html` / `owl-chat.js`; this slice is loopback APIs, session store, and one-window monitor.

## Facts
- Board already binds loopback (`127.0.0.1:7090`). Control routes use `x-loops-token` + local Origin (`/api/plan`, `/api/control`).
- Lane CLIs must spawn with `windowsHide: true` (`app/monitor.mjs`, `app/lib/planning-architect-cli.mjs`). Visible consoles are a W124/NO-POPUP defect.
- `_ПУЛЬТ` layout: `launch/tidy-pult.ps1`. Hidden board start: `launch/start-monitor.ps1` (also opens Edge — **not** for this dev runner).

## Scope (this slice)
1. `app/lib/chat-sessions.mjs` — history under `<project>/.dispatch/chats/<thread>.json`. Threads: `architect` | `lane-N` | `task-<id>`. Secrets masked (`maskOwlSecrets` / `[SECRET]`). Context fill `{used,limit,pct}` for the UI indicator (W156 compression is later).
2. `app/lib/monitor-chat-api.mjs` wired in `app/monitor.mjs`: `GET/POST /api/chat`, `GET /api/chat/events` (SSE). Same token/Origin as `/api/plan`. Default live reply = `runPlanningArchitectCli` (hidden). Tests and `VABES_CHAT_FAKE=1` use `fakeChatExecutor` (no spawn, no provider).
3. `tools/chat-dev-monitor.ps1` — tidy-pult once, start hidden monitor **if 7090 is down**, tail `.tmp/loops-monitor-server.log` in **this** window. No Edge, no companion, no extra cmd.

## Out of scope
Interactive xterm/node-pty, STOP/HOLD from chat (W158), plan-task write for `intent=assignment` (stub `planHook: not-wired`), Home/drawer UI, live provider jobs in tests, restart of a healthy owner monitor.

## Monitor from one terminal
```
powershell -NoProfile -ExecutionPolicy Bypass -File "D:\project\vabes.app\tools\chat-dev-monitor.ps1"
```
Optional split **inside one Windows Terminal window** (comment in the script): `wt -w 0 split-pane -V -- powershell ... chat-dev-monitor.ps1`.

## API contract for the UI agent
Auth: header `x-loops-token` (page `TOKEN`). Origin empty or `http://127.0.0.1:<port>` / `http://localhost:<port>`. No CORS for other sites. Prefer `fetch` (EventSource cannot send the token header).

| Method | Path | Body / query | Result |
| --- | --- | --- | --- |
| GET | `/api/chat` | `project`, `thread` | `{ ok, project, thread, messages[], context:{used,limit,pct} }` |
| GET | `/api/chat/events` | same + optional `after=<id>` | SSE `snapshot` then heartbeats |
| POST | `/api/chat` | `{ project, thread, text, intent, channel?, lang?, stream? }` | JSON `{ user, assistant, messages, context }` or SSE `user` / `delta` / `done` when `stream:true` or `Accept: text/event-stream` |

`intent`: `message` | `question` (reply now, does not start a lane) | `note` (save only, next turn) | `assignment` (save only; plan queue not wired). Message text is clipped to 24k and masked.

## PASS
- `node --test app/lib/chat-sessions.test.mjs app/lib/monitor-chat-api.test.mjs app/lib/chat-dev-monitor-script.test.mjs`
- Fixture `app/lib/fixtures/chat/history-with-secret.json` is masked on load; path traversal thread ids rejected.
- Script contains `WindowStyle Hidden`, no `msedge` / `cmd.exe` extra windows.
- No real CLI/Telegram/auth in tests.

## Gaps
- UI not mounted; live SSE after POST is in-process only until the next GET (no cross-process bus).
- `assignment` does not create a Plan task.
- Lane thought-stream (W157) and cycle STOP from chat (W158) are later slices.
- Live CLI still depends on Cursor/Codex/Claude in PATH; use `VABES_CHAT_FAKE=1` when starting a **new** hidden monitor for dry UI work.
