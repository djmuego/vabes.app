# AUD-11A cross-review 1

Reviewer: **Cursor-B** (did not implement) · Implementer: Cursor-A (chat 1) · Branch: `cursor/AUD-11A` · Base: `11065ac178de450ca51f930703f776f019dba076` · Head: `7deb659b3d884dbafe5d89176324e49f36dcc3cd` · Task: `AUD-11-workspace-panel-hardening.en.md` (items 1–6, 8–9; item 7 deferred per READY) · Control: `probe-app-0004-fail.txt`

**Verdict: GO-with-notes**

## Diff scope

`git --no-optional-locks diff --name-status 11065ac..7deb659`: `app/lib/chats-terminal.mjs`, `app/chats-terminal-ui.js`, `app/lib/chats-files.mjs`, `app/monitor.mjs` (pass `appRoot` only), new ledger/backoff/cache modules + tests. No `app/index.html` (folder-agreement UI deferred with item 7).

## Scope table

| Item | Status | Evidence |
|------|--------|----------|
| 1 Session list + metadata | **done** | `sessionView` `app/lib/chats-terminal.mjs:72-80`; list GET `app/lib/chats-terminal.mjs:267-285` |
| 2 Ledger + post-restart UX | **done** | `app/lib/terminal-session-ledger.mjs:16-44`; close reason `app/lib/chats-terminal.mjs:138-147`, `:391`; UI `app/chats-terminal-ui.js:258-259`, `:348` |
| 3 Shutdown buffer notice | **done** | `writeShutdownNotice` `app/lib/chats-terminal.mjs:131-136`; `dispose` `app/lib/chats-terminal.mjs:387-394`; monitor wires `app/monitor.mjs:1490-1492` |
| 4 No scrollback on disk | **done** | Output stays in memory `app/lib/chats-terminal.mjs:100-108`; ledger lines hold metadata only |
| 5 Poll backoff | **partial** | Terminal UI `app/chats-terminal-ui.js:8`, `:390-392`; helper `app/lib/terminal-poll-backoff.mjs:8-11` — **files panel not wired** (`chats-files-ui.js`: no backoff) |
| 6 Files list cache + cap | **done** | `app/lib/chats-files-list-cache.mjs:1-4`; use `app/lib/chats-files.mjs:102-121` |
| 7 Folder agreement | **deferred** | Per READY; not reviewed |
| 8 Session limit UX | **partial** | Server lists closable sessions on 409 `app/lib/chats-terminal.mjs:333-338`; UI generic string only `app/chats-terminal-ui.js:91` |
| 9 Tests | **partial** | Ledger/backoff/cache/limit in focused tests (`terminal-session-ledger.test.mjs`, `terminal-poll-backoff.test.mjs`, `chats-files-list-cache.test.mjs`, `chats-terminal.test.mjs` session-limit cases); no HTTP test for `endedLedger` payload |

## Tests (Node 24, reviewer-run 2026-11-15)

| Suite | Result |
|-------|--------|
| terminal + ledger + backoff + files-cache tests | **16/16 pass** |
| Full `app` suite | **1418 tests, 1397 pass, 20 fail, 1 skip** |
| vs `probe-app-0004-fail.txt` | **0 net-new** failures (+3 tests) |

## BLOCKER

None.

## FIX

1. **FIX — Files panel backoff (scope item 5).** Mirror terminal poll backoff in `chats-files-ui.js` (or shared helper import from `terminal-poll-backoff.mjs`) with one quiet status line. **Acceptance:** simulated fetch failures increase delay 1s→2s→5s→10s without spamming errors.

2. **FIX — Session limit copy (scope item 8).** When `error: session-limit` and `sessions` array is present, show session names and which tab to close (`app/chats-terminal-ui.js` create handler). **Acceptance:** DOM test or manual check lists at least one closable session name.

3. **FIX — `endedLedger` API test.** Add case: dispose with `appRoot` temp dir → GET list includes `endedLedger` row with `reason: board-restart`.

## Verification story

Server ledger + graceful dispose are solid; terminal backoff works; files backoff and limit UX need follow-up before owner acceptance on item 5/8.