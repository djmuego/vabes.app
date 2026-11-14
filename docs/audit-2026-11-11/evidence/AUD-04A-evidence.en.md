# AUD-04A evidence — runtime server side

Worktree: `.worktrees/cursor-AUD-04A` · branch `cursor/AUD-04A` · base `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`

## Node 24 native imports (item 8)

Command: `node .tmp/audit/native-import-check.mjs` on Node 24.20.0

- node-pty OK
- better-auth OK
- fontkit OK
- pdfkit OK
- @modelcontextprotocol/sdk/client/index.js OK
- `node --check app/monitor.mjs` OK

## Focused tests (Node 24)

12/12 pass: resolve-node-candidates, monitor-client-build, monitor-session-token-route, monitor-restart-gate, monitor-board-restart-ledger, monitor-single-instance, monitor-account-runtime (incl. new failure-reason test).

## Full app suite vs control `probe-app-1114-fail.txt`

| | baseline bb91064 | after AUD-04A |
|---|---|---|
| tests | 1328 | 1339 |
| pass | 1308 | 1318 |
| fail | 20 | 20 |
| skipped | 1 | 1 |

Failing test **names** match the control list exactly (no new failures).

## Files touched

Launch: `resolve-node.ps1` (new), `start-monitor.ps1`, `restart-server.ps1`, `recover-monitor.ps1` (Luna Node path removed).

Server: `app/monitor.mjs` (thin wiring), `app/lib/monitor-account-runtime.mjs`, new pure modules under `app/lib/`, `package.json` engines `>=24`.

## State

Source-ready on branch `cursor/AUD-04A`. Not applied to live primary. Owner-present apply required for Node 24 runtime, restart gate script, ledger file.