# LOOP-STRONG-BLOCK-ROUTING (A1) — one strong retry, then park + PLAN NEEDED

Owner of spec: Vabes architect. Implementer: K (Cursor, composer-2.5). Reviewer: C (Codex). Date: 2026-11-03.
Decision: CHIEF-ARCH-LOOP-ENGINE-20261103 (chief architect order, night of 03.11). Priority 0.

## Problem (observed 03.11, evidence in /api/status 01:13 and BOARD)
- Lane #12 Red Hub Codex: AUTO-STOP "3 блока подряд на одной задаче (B17-S1)".
- Lane #8 WebMoon Codex: "буксует: 2 блока подряд — нужна сильная модель для CRM-unread-stack".
- Luna Codex circles on I4-1...; Luna Sonnet idles "I3-2 ждёт план Opus".
Root cause in `tools/codex-loop/cursor-loop.ps1`: `RESULT: BLOCKED MODEL_STRONG <id>` sets `$useStrongNext` for exactly one run. If the strong run ends with `RESULT: BLOCKED <id>` (or anything without progress), the next weak run picks the same `<id>` again -> MODEL_STRONG -> strong -> BLOCKED... until the monitor guard (`repeatBlocked: 3`) writes STOP. Nothing remembers that `<id>` was already escalated, and nothing hands it to the planner. The Cursor and Claude runner copies have no strong routing at all (copies have drifted).

## Target behaviour
1. Weak run returns `RESULT: BLOCKED MODEL_STRONG <id>` and `<id>` was not tried by the strong model in the last 24 h -> next run uses `config.strongModel` (existing behaviour), and `loop-state.json` records `escalated[<id>] = {at, weakModel, strongModel}`.
2. Strong run for `<id>` ends with progress (`IMPLEMENT|FIX|REVIEW|DONE` with a SHA or `-` for review) -> clear `escalated[<id>]`.
3. Strong run for `<id>` ends without progress (BLOCKED, MODEL_STRONG again, `RESULT: none`, TIMEOUT) -> **park** `<id>`:
   - `parked[<id>] = {at, reason (<=160 chars, from the RESULT line), lane, project}` in `loop-state.json`;
   - append exactly one line to `config.planQueueFile` (Opus queue, absolute path set per project at rollout):
     `- <ISO+07:00> PLAN NEEDED <project>:<id> · lane <n> <lane name> · strong <model> failed: <reason>`
   - if `planQueueFile` is missing/unwritable: append the same line to `<laneDir>\PLAN-NEEDED.md` and log `plan queue unavailable`; never block the loop on it.
4. Every next prompt gets a prefix (same mechanism as the existing STRONG-MODEL prefix):
   `PARKED (waiting for an Opus plan, do NOT take): <id1>, <id2>. Take the next independent unit; if none, answer RESULT: IDLE.`
5. Weak run returns MODEL_STRONG or BLOCKED for a parked `<id>` -> no escalation, no strong run; counts as a normal result (fails reset), the parked prefix is repeated. It must not feed the monitor's repeat-block guard (see slice A1-3).
6. **Unpark** only when a plan exists for `<id>` after `parked.at`: a line matching `PLAN (READY|DONE) <project>:<id>` or `PLAN (READY|DONE) <id>` in `planQueueFile`, or the planner writes `plans\<id>*.md` newer than `parked.at`. Unpark clears `parked[<id>]` and `escalated[<id>]` (the next strong attempt is allowed once again).
7. Parked entries older than 72 h stay parked but are listed in the monitor (no silent expiry).

## Slices (one claim each, worktree only, no restart)
- **A1-1 pure module.** `app/lib/loop-outcome.mjs` + `app/lib/loop-outcome.test.mjs`. Export `parseResultLine(line)`, `decideAfterIteration({state, result, exitCode, durationSec, model, strongModel, now})` -> `{state, nextModel, promptPrefix, planLine|null, log}`; `isPlanReady({id, project, planQueueText, planFiles, parkedAt})`. Pure, injected clock, no fs. Tests (min 10): weak MODEL_STRONG -> strong; strong success clears; strong BLOCKED -> park + one planLine; second MODEL_STRONG on parked id -> no strong; plan line after parkedAt -> unpark; plan line before parkedAt -> stays parked; `RESULT: none` on strong -> park; two different ids parked independently; prefix lists ids in stable order; idempotence (same input twice -> one planLine). Mutation check: removing the parked check must fail a test. ≤ 300 lines.
- **A1-2 CLI + one runner.** `app/lib/loop-outcome-cli.mjs` (reads/writes `<laneDir>\loop-state.json` atomically via temp+rename, UTF-8 without BOM, prints the decision JSON). Wire into `tools\codex-loop\cursor-loop.ps1` of Vabes only: call node after each iteration; if node fails or prints invalid JSON -> keep today's behaviour (fail-safe) and log `loop-outcome unavailable`. Add `planQueueFile` to `tools\codex-loop\config.json` as a documented optional key (no value in this slice). Dry-run proof: run the CLI on three recorded iteration logs (fixtures copied from Red Hub B17-S1 / WebMoon CRM-unread-stack if readable, otherwise synthetic) and paste the decisions.
- **A1-3 monitor.** `app/monitor.mjs` reads `loop-state.json` (if present): results whose `item` is parked are excluded from `repeatBlocked` and `strongStuck`; lane card shows `ждёт план: <id>` (status word «ждёт»). Adapter test with fixtures. No restart in the slice.
- **A1-4 rollout (NOT K).** Canonical runner `tools\loop-runner\cursor-loop.ps1` + installer with backups to the lane dirs of Luna / WebMoon / Red Hub, applied at an iteration boundary via the existing restart flag. Needs the chief architect's BOARD GO (cross-project files). K prepares the template only after A1-2 GO.

## Acceptance (whole A1)
- 24 h after rollout: zero AUTO-STOP records "блока подряд на одной задаче" on BOARD/guard events; each parked id has exactly one PLAN NEEDED line; Opus picks them up (lane #5 cap 6).
- No change to STOP/HOLD, caps, guard thresholds, auth, args. No secrets in loop-state.json.

## Stop conditions
- The runner file in the primary checkout is being edited by someone else (claim conflict) -> BLOCKER, next task.
- Wiring needs a restart -> stop at READY; restart only through the restart gate.
