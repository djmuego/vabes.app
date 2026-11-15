# AUD-16 deep review

Reviewer: **Cursor-A** · Branch: `cursor/AUD-16` · Head: `63091340370fc6ff81563fa51f409ef6e00a4251` · Worktree: `_review-A`

**Verdict: NO-GO (deep)** — Diagnostics Settings rows inject provider detail via `innerHTML`; no automated test that `/api/diagnostics` returns 403 without token.

## Checks

| # | must | Evidence |
|---|------|----------|
| 1 | yes | `monitor.mjs:1629-1636` — `handleDiagnosticsApi` `authorize` calls `authorizeLocalRequest(r, { token: TOKEN, port: PORT, requireToken: true })`, returns 403 on failure. **NOT VERIFIED:** no unit test for forbidden without token (`rg 'diagnostics.*403\|handleDiagnostics' app/**/*.test.mjs` — only payload mask test in `monitor-diagnostics-api.test.mjs`). |
| 2 | yes | `monitor-diagnostics-api.test.mjs` `diagnostics route payload masks journal secrets` — `sk-live` absent from `architectCalls` JSON. `monitor-diagnostics.test.mjs` `report masks secrets and scrubs home paths` — `maskArchitectCliSecrets` + `scrubHomePaths`. Mutation not run (append-path only masks on write); read path `architect-channel-journal.mjs:67` also masks. |
| 3 | yes | `buildDiagnosticsReportText` applies `scrubHomePaths(maskArchitectCliSecrets(...))` (`monitor-diagnostics.mjs:59`). Test uses `C:\\Users\\owner` → `~\\project\\vabes`. No username field in payload shape. |
| 4 | yes | `readBoardRestartEntries` `monitor-board-restart-ledger.mjs:10-13` — `lines.slice(-limit)` cap 20 at API (`monitor-diagnostics-api.mjs:30`). `readArchitectChannelJournal` `architect-channel-journal.mjs:55-68` — `slice(-limit)` default 30. Both `readFileSync` whole file before tail slice (acceptable for small ledgers; not streaming tail). |
| 5 | yes | `buildDiagnosticsPayload` uses `label: 'нет данных'` / `accountReason: 'нет данных'` (`monitor-diagnostics.mjs:70-73,79-82`). Test `missing gate and ledger fields show нет данных`. |
| 6 | yes | **BLOCKER:** `settings-diagnostics-runtime.mjs:53` — `li.innerHTML` with `${id}`, `${detail}` where `detail` includes `row.blockedUntil` or `row.lastFailure?.class`. Static title-only `innerHTML` at `:39`. Other dynamic fields use `textContent` (`:30,35,46,60,69,86-99`). |
| 7 | no | `git diff -U0 c721cb5 6309134 -- app/index.html` — settings tab `diagnostics`, panel markup, `SETTINGS_PAGES`, lazy import of `settings-diagnostics-runtime.mjs` only. |

## Focused tests

`cd app; node --test lib/monitor-diagnostics.test.mjs lib/monitor-diagnostics-api.test.mjs` — **4/4 pass**.

## BLOCKER

1. **Check 6:** Provider row detail must use `textContent` / escaper (`settings-diagnostics-runtime.mjs:53`).
2. **Check 1:** Add API handler test: `handleDiagnosticsApi` with `authorize` returning `{ ok: false }` → status 403 (must gate).

## FIX

1. Replace provider row `innerHTML` with `createElement` + `textContent`.
2. Add `monitor-diagnostics-api.test.mjs` case mirroring `handleMcpApi 403 without token` pattern.
3. (Optional) Tail-read journal/restart files without loading entire multi-MB logs.

## BOARD

`VERDICT Cursor-A AUD-16 cursor/AUD-16 63091340370fc6ff81563fa51f409ef6e00a4251 NO-GO (deep): Diagnostics UI uses innerHTML for provider detail; route lacks 403-without-token test.`