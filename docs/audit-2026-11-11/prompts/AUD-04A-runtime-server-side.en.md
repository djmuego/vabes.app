# AUD-04A — Runtime on Node 24, version, restart gate: server side (slice 1 of AUD-04)

Priority: P1 · Block 0 · Parent: `AUD-04-runtime-restart-discipline.en.md` (read it fully: context, item texts, tests) · Findings: O-03, O-05, O-07, L-01, server part of C-02 · Depends on: the newest BASELINE line on BOARD (it contains AUD-01) · Runs in parallel with AUD-02 · Global rules: `00-README.en.md`

## Why a slice

AUD-04 as written also changes the page (`app/index.html`: token renewal, reload policy, banners, countdown bar) and `app/owl-chat.js`. Page edits are kept out of parallel work. This slice is the server and launch-script half. The page half is AUD-04B and comes after it.

## Goal

The board runs on Node 24, reports exactly which build it runs, restarts only through a gate that waits for work in flight, refuses to start twice, and offers the token-renewal route the page will use later.

## Scope (item numbers are those of AUD-04)

1. **Item 1 — one Node resolver**, in full: `launch/resolve-node.ps1`, used by `start-monitor.ps1`, `restart-server.ps1`, `recover-monitor.ps1`; the Luna path is removed; `"engines": { "node": ">=24" }`.
2. **Item 2 — start-up self-check, server part:** one log line and `runtime.nodeOutdated` in status when the major version is below 24; `createMonitorAccountRuntime` logs the masked reason once and exposes `available: false, reason: <code>`. No page banner here.
3. **Item 3 — version and build id**, in full: `VERSION` from `package.json`; `clientBuild`; status carries `{ version, started, clientBuild, node }`.
4. **Item 4 — server part only:** `GET /api/session/token` with the Host, Origin and `Sec-Fetch-Site` checks described there. No page change.
5. **Item 6 — restart gate, server and script part:** control actions `restart-request` and `shutdown`, `restartPending` in status, `restart-server.ps1` going through the gate and matching the process by the exact path of this product's `monitor.mjs`. No countdown bar on the page here.
6. **Item 7 — single instance**, in full.
7. **Item 8 — restart ledger**, in full.
8. **Native modules on Node 24.** Before READY, from the worktree and on Node 24, load every native or binary dependency the server imports at start (list them from `package.json` and the imports of `app/monitor.mjs`; `node-pty` is one) with a one-line import check each, and run `node --check app/monitor.mjs`. Report the list and the result. A module that does not load on Node 24 is a stop condition, not something to patch around.

## Out of scope

`app/index.html`, `app/owl-chat.js` and every other page file (AUD-04B); item 5 (reload policy); the page parts of items 2, 4 and 6; supervisor and autostart (AUD-17C); `app/owl-brain.mjs`, `app/lib/vabes-connector-executor.mjs`, `app/lib/planning-architect-cli.mjs`, `app/lib/planning-compose-options.mjs` (AUD-02 works there now); lane runners; applying to runtime; switching the live board to Node 24 (that happens at apply time, owner-present).

## Mode

IMPLEMENT in a worktree: `git worktree add .worktrees\cursor-AUD-04A -b cursor/AUD-04A <newest baseline branch from BOARD>`. Sign BOARD lines as `Cursor-B`.

## Files

`launch/resolve-node.ps1` (new), `launch/start-monitor.ps1`, `launch/restart-server.ps1`, `launch/recover-monitor.ps1`, `package.json`, `app/monitor.mjs`, `app/lib/monitor-account-runtime.mjs`, new small modules under `app/lib/` for the pure logic (build id, restart gate, token-route checks), tests beside each module.

Keep `app/monitor.mjs` changes thin: put the logic into new modules and wire them with a few lines, so that later tasks on the same file merge easily.

## Tests

From AUD-04 "Tests": resolver (Node 22 rejected, Node 24 chosen, the Luna path never returned); `clientBuild` changes with a watched file and is stable across a restart; token route refused for a foreign Host, a foreign Origin and `Sec-Fetch-Site: cross-site`; gate deferred while a job is in flight and granted when it ends or at the cap; second instance with a healthy first one exits 0; account runtime failure exposes a reason code and logs once. The page tests of AUD-04 (`decideReload`, the 403 renewal helper) belong to AUD-04B.

## Acceptance (PASS)

Tests pass on Node 24; the whole app suite shows no failing test that is absent from the control list of the current baseline; item 8 of this slice is reported. Owner-present, at apply time: the board runs on Node 24.x (shown in status); `/api/account/me` no longer returns 503 for the runtime reason; a restart through the script goes through the gate; a second start exits with `already running`; `.tmp/board-restarts.jsonl` has the entry. The page still reloads on restart until AUD-04B: that is expected.

## Stop conditions

Those of AUD-04, plus: a native module fails to load on Node 24; a change would require editing a page file.
