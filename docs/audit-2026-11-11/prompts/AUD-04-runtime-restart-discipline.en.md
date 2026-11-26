# AUD-04 — Runtime version, restart gate, no forced reload

Priority: P1 · Block 0 · Findings: C-02, O-03, O-05, O-07, L-01 · Depends on: AUD-00 step 1 · Global rules: `00-README.en.md`

## Slices

Carried out in two slices so that page edits never run in parallel with another task. Slice A — `AUD-04A-runtime-server-side.en.md`: items 1, 3, 7, 8 in full and the server parts of items 2, 4 and 6. Slice B (after AUD-02 and slice A are applied): item 5 and the page parts of items 2, 4 and 6.

## Context

- The board runs on Node v22.14.0 taken from another project's folder: `launch/start-monitor.ps1`, `launch/restart-server.ps1` and `launch/recover-monitor.ps1` try `D:\project\AI-Assistant-Luna\tools\node-v22.14.0-win-x64\node.exe` before Node 24. The account module needs `StatementSync.columns()`, absent in 22.14 and present in 24.20, so `/account/` and `/api/account/me` return 503; `monitor-account-runtime.mjs:37` swallows the reason. `package.json` declares `"node": ">=22"`.
- `VERSION` is the literal `'7.3.1'` in `monitor.mjs:62` since 2026-11-01; `package.json` says `7.2.1`.
- The page reloads itself whenever the server's start time changes (`tick()`: `D.started!==window.__SV.s` → `location.reload()`), and restarts are frequent (52 on 08.11, 38 on 09.11). A restart is `Stop-Process -Force`; `restart-server.ps1` matches any Node process whose command line contains `monitor.mjs`. A second instance exits with `EADDRINUSE` (`monitor.mjs:1582`).

## Goal

The board runs on a supported Node, reports exactly which build it runs, restarts only through a gate that waits for work in flight, and the page no longer reloads because the server restarted.

## Scope

1. **One Node resolver.** New `launch/resolve-node.ps1` used by the three launch scripts. Order: `<root>\node\node.exe` (bundled), `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`, `Z:\tools\node\node-v24.20.0-win-x64\node.exe`, `node` from PATH. Accept only major version 24 or newer; log the chosen path and version to `.tmp\loops-monitor-start.log`. Remove the Luna path. Set `"engines": { "node": ">=24" }`.
2. **Start-up self-check** in `monitor.mjs`: if `process.versions.node` major is below 24, log one line and set `runtime.nodeOutdated = true` in status; the page shows a one-line banner. `createMonitorAccountRuntime` logs the masked reason when it falls back to the 503 handler and exposes `available: false, reason: <code>`.
3. **Version and build id.** `VERSION` is read from `package.json`. Add `clientBuild`: a short hash over the size and mtime of `app/index.html` and the external scripts the page loads, computed at start and when those files change (watch with debounce). Status carries `{ version, started, clientBuild, node }`.
4. **Page token across restarts.** The page token is generated per process (`monitor.mjs:582`) and embedded in the HTML, so a page that survives a restart holds a dead token and every call returns 403 (shown today as «Нет связи с табло» until the forced reload). Add `GET /api/session/token`: no token required; allowed only with an allowed `Host` (AUD-05 rule; until AUD-05 lands, check it locally in this route), a same-origin or absent `Origin`, and `Sec-Fetch-Site: same-origin`; returns `{ token, started, clientBuild }` with `cache-control: no-store`. This exposes nothing beyond what `GET /` already returns. On any 403 the page renews the token once through this route and retries the call once; all page modules read the token through one accessor instead of capturing the constant.
5. **Reload policy in the page.** Replace the unconditional reload: when `started` changes but `clientBuild` is the same, re-sync silently (re-fetch status, re-attach terminals, resubscribe chat events). When `clientBuild` changes, show a bar «Доступна новая версия интерфейса — Обновить»; reload automatically only if no message is being answered, no compose box has text and no terminal has focus, and never within 60 s of the last key press. Apply the same rule in the recovery path (`readVabesRecoveryStatus` branch).
6. **Restart gate.** New control action `restart-request { reason, by }` (token-protected like other control actions). The server answers `{ ok, waitMs }`: it grants immediately when nothing is in flight; otherwise it sets `restartPending`, shows a countdown bar on the page and grants when chat jobs finish or after at most 180 s. New action `shutdown { grantId }` closes the HTTP server, stops MCP sessions, disposes terminals with a notice line, flushes state and exits with code 0. `restart-server.ps1` calls the gate, waits for the grant, calls `shutdown`, waits up to 5 s for the process to exit, and only then force-stops it. It must match the process by the exact path of this product's `monitor.mjs`, as `start-monitor.ps1` already does.
7. **Single instance.** On `EADDRINUSE`, probe `/api/status` on the port: if a healthy board of this product answers, log `already running` and exit with code 0; otherwise keep today's behaviour.
8. **Restart ledger.** Append `{ at, by, reason, version, clientBuild, node }` per start to `.tmp/board-restarts.jsonl`.

## Out of scope

Supervisor and autostart (AUD-17); moving the runtime to a separate worktree (AUD-00 step 3); replacing better-auth (AUD-24); changing lane runners.

## Mode

IMPLEMENT in a worktree; apply in an owner-present window. The first start on Node 24 is an owner-present check of: page, chats, terminal, MCP list, `/account/`.

## Files

`launch/resolve-node.ps1` (new), `launch/start-monitor.ps1`, `launch/restart-server.ps1`, `launch/recover-monitor.ps1`, `package.json`, `app/monitor.mjs`, `app/lib/monitor-account-runtime.mjs`, the `tick()` and recovery code in the main inline script of `app/index.html`, tests.

## Tests

- Resolver: with fixture folders, Node 22 is rejected, Node 24 chosen; the Luna path is never returned.
- `clientBuild` changes when a watched file changes and stays the same across a restart without changes.
- Token route: refused for a foreign Host, a foreign Origin and `Sec-Fetch-Site: cross-site`; the page helper renews once on 403 and retries once, and does not loop.
- Page logic as a pure function `decideReload({ startedChanged, buildChanged, busy, draft, terminalFocus, idleMs })` with a table of cases.
- Gate: request with a job in flight is deferred and granted when the job ends; granted after the cap.
- Second instance with a healthy first one exits 0.
- Account runtime failure exposes a reason code and logs once.

## Acceptance (PASS)

Tests pass. Owner-present: board runs on Node 24.x (shown in status); `/api/account/me` no longer returns 503 for the runtime reason; a restart through the script during an open chat does not reload the page, the next request after the restart succeeds without «Нет связи с табло», and the terminal view re-attaches or shows «сессия завершена перезапуском»; `.tmp/board-restarts.jsonl` has the entry.

## Stop conditions

Any test that passed on Node 22.14 fails on Node 24 for a reason outside this task: report the list instead of patching around it. The widget or companion depends on the removed Node path.
