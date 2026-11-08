# Loop engine queue A (A1–A6) — order, acceptance, short specs

Owner: Vabes architect. Implementer K, reviewer C. Date: 2026-11-03. Decision CHIEF-ARCH-LOOP-ENGINE-20261103.
Rules: HARD RULES in `.dispatch/START-HERE.en.md`; worktree only; one slice = one claim = one branch; pure module + node:test first; wiring stops at READY; restarts only via the restart gate. FREEZE-HOME untouched.

## Order
| # | Task ID | Why first | Spec |
|---|---|---|---|
| 1 | LOOP-STRONG-BLOCK-ROUTING (A1) | stops 3 projects today | `plans/loop-strong-block-routing-for-cursor.en.md` |
| 2 | LOOP-PROVIDER-LIMIT-WAIT (A3) | Claude lanes die forever at weekly limit | `plans/loop-provider-limit-wait-for-cursor.en.md` |
| 3 | A5 review + UTF-8 guard | 7 K slices wait for C; mojibake already visible in Обзор/Циклы | below |
| 4 | A2 stuck threshold | false «завис» on WebMoon SEO (90 min pause) | below |
| 5 | A4 guard text = state | «остановлю сам через минуту» on stopped lanes | below |
| 6 | A6 memory per lane | 2.7 GB free of 24 | below |
A2 and A4 are small monitor slices; K may take them between A1/A3 slices when A1/A3 wait for review.

## Day criterion (chief architect)
Within 24 h: no lane stopped by the guard for circling on one task; no false «завис»; after a limit reset every Claude lane that is `on` returns to work by itself.

## A2 — stuck threshold respects planned silence
`app/monitor.mjs` line ~225 uses a fixed 75 min. Replace with `expectedSilenceMin(state, conf, lastLine)`:
idle -> minutes from the last `idle - sleeping N min` line, else `conf.idlePauseMinutes`; pause -> `pauseBetweenIterationsSeconds/60`; cap -> 30; provider-limit -> until resetAt; working -> `iterationTimeoutMinutes`. Stuck when silence > expected + 15 min and > 75 min. Pure helper `app/lib/lane-silence.mjs` + tests (WebMoon SEO fixture: idle 90 min, log age 89 -> not stuck; 106 -> stuck). Acceptance: no «завис» for a lane inside its own planned pause.

## A4 — guard text matches lane state
Overview neck line «Защита: ходят по кругу … (остановлю сам через минуту)» is built from `lanes.filter(l => l.guard)` even when STOP is already written or the process is gone. Show it only for `procAlive && !stopTxt`; a lane with an AUTO-STOP file is shown only in «Остановлены защитой, ждут разбора: №N (X мин)». Lane card: state `stopping` reads «остановится после итерации», never both texts. Pure `app/lib/guard-text.mjs` + tests for: alive+guard+no STOP; alive+STOP; dead+STOP; HOLD.

## A5 — finish the board P0 and stop mojibake
1. **Reviews for C (in this order, scoped, resolve branch HEAD first):** QH-1 f9136ea, QH-2 8c266d3, QH-3 3049397, QH-4 1e4c6c3 (branch cursor/OWNER-QUEUE-HYGIENE), BOARD-LIVENESS-IDENTITY-WIRE 7381722. Already decided: STATE-GUARD f72ce05 scoped GO; BOARD-LIVENESS-IDENTITY ddc4bb1 scoped GO; QH-5 7b93a28 NO-GO (K fixes: quarantine malformed rows, idempotent two-pass apply). Then connect (wire) only reviewed GO slices, one per claim.
2. **`.dispatch/status.compact.json` must not replace `status.json`** until QH-5 has a GO and the owner-answer counts match before/after. Any tool that writes it stays dry-run.
3. **UTF-8 write guard (new slice A5-UTF8).** `status.json` fields `goal`, `blocker`, `waiting`, `tasks.*`, `decisions[].decision`, `whatsNew[]` contain multi-layer mojibake (UTF-8 read as cp1251 and re-saved, repeatedly; file now 732 KB, 1.9 M chars). Pure `app/lib/utf8-guard.mjs`: `looksMojibake(str)` (marker density of `Р[ВЎ’]`, `вЂ`, `Ð`), `repairMojibake(str)` (iterative cp1251->utf8 decode until stable or invalid; returns `{text, layers, ok}`), `assertCleanJson(obj)`. Every server-side writer of status.json calls `assertCleanJson` and refuses the write with a log line when a field newly turns mojibake. Repair of existing values is a separate dry-run tool `tools/repair-status-utf8.mjs` that prints a diff; applying it needs C GO. Also find the writer: grep PowerShell scripts that use `Get-Content`/`Set-Content`/`Out-File` on status.json without `-Encoding UTF8` (PS 5.1 defaults to ANSI) and list them in the READY note.
Acceptance: no mojibake in /api/status `waiting`, Обзор and Циклы; status.json shrinks; owner answers unchanged.

## A6 — memory per lane and a concrete "turn one off" proposal
`machine.procs` groups by process name (node 6.1 GB, codex 2.4 GB, claude 2.4 GB, powershell 2.2 GB) — it cannot say which lane eats what. Add per-lane RSS: from `loop.pid`, walk children via `Win32_Process.ParentProcessId` (one CIM query per 60 s, cached), sum WorkingSet64 of the loop and its descendants. Expose `lanes[].memMB`. Overview memory line when free < 4.5 GB: «Свободно 2.7 ГБ. Больше всех: №8 WebMoon Codex — 1.9 ГБ. Выключить его — +1.9 ГБ» with the existing stop action and confirm. Candidate order: idle lanes first, then non-Luna working lanes by memMB; Luna lanes are never proposed (priority #1). Never auto-stop. Pure `app/lib/lane-memory.mjs` (tree sum + proposal) + tests with a fixture process table.
