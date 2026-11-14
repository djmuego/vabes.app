# AUD-16 — Diagnostics panel

Priority: P2 · Block 3 · Findings: A-05, M-01, O-03, O-07 (visibility part) · Depends on: AUD-02, AUD-03 · Global rules: `00-README.en.md`

## Context

When the architect fails or the board feels slow, the owner has no single place to see why. The data will exist after earlier tasks: the architect channel journal (AUD-01), provider health (AUD-02), event-loop lag and status cache (AUD-03), node version, build id and restart ledger (AUD-04). The Settings tab «Логи» shows log collection, not health.

## Goal

One panel answers "is everything healthy, and if not, what exactly failed and when", and produces a masked report that can be pasted to the architect.

## Scope

1. **Route** `GET /api/diagnostics` (token-protected): `{ runtime { version, clientBuild, node, startedAt, uptime, pid }, providers (from health store), mcp, loopLag, restarts (last 20 from the ledger), architectCalls (last 30 journal lines without detail text), disk { drive, freeGb, usedPercent }, account { available, reason }, tests { lastGate } when a gate result file exists }`. No secrets, no prompt text, no file contents.
2. **Panel** in Settings, new tab «Диагностика»:
   - a status line with three states (в норме / есть замечания / есть сбои) and the list of reasons;
   - provider table with state, limit and reset time, last success, last error, time to first event;
   - recent architect calls: time, provider, result, class, duration; a row opens the masked detail tail;
   - restarts of the last 48 hours with reason and author;
   - event-loop lag (current maximum, worst in the last hour);
   - disk free space with a warning below 10 % and an alarm below 5 %.
3. **«Скопировать отчёт»**: plain text of the above, masked by the existing secret masks, with the board version and time; no local user name, no absolute paths outside the project folders (replace the home folder with `~`).
4. **Link from errors.** The architect error row (AUD-08) and the phrase «журнал канала» open this tab filtered to that call.
5. **Header indicator.** The existing connection indicator turns to the "remarks" colour when the status line is not "в норме"; its tooltip shows the first reason.

## Out of scope

Log collection and archive features of the «Логи» tab; remote telemetry of any kind; changing what is logged.

## Mode

IMPLEMENT in a worktree.

## Tests

- Route output for fixtures; masking: inject a fake token into a journal detail and assert it never appears in the route output or the copied report.
- Status-line reducer: table of inputs to the three states with reasons.
- Path scrubbing in the copied report.
- Disk thresholds.

## Acceptance (PASS), owner-present

With Codex blocked by its limit the panel shows "есть замечания: Codex — лимит до …"; after a deliberate failing call the call appears within 2 s with its class; «Скопировать отчёт» yields text without secrets or the user name.

## Stop conditions

A requested field would expose a secret, prompt text or file content.
