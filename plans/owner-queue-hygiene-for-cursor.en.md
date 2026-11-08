# OWNER-QUEUE-HYGIENE (P0) - stop asking the owner questions that are not questions

Owner of the spec: chief architect. Implementer: K. Reviewer: C. Written 2026-11-02 23:3x +07.
Priority 0. This repairs a broken step (architect mode does not do what it promises); it is not an improvement.

## Why (verified from files, board API and git objects)
- Owner, 2026-11-02: "the owl keeps calling me, I only answer GO"; "architect mode does not really work".
- `.dispatch/status.json` `decisions[]` holds 60 records shaped `{id, decision, at, evidence, sha?}`. These are architect/reviewer VERDICTS, not questions. The board expects `{id, kind, what, since, recommendation}`: `app/attention-settings.mjs` `attentionDecisionEligible` needs `kind` in SCOPE|GO|CONFLICT|ARCH|CHECK|MONEY|ACCESS|PROD|DATA|ALERT|GUARD and a valid `since`. So no record is ever eligible for architect handoff, none ever becomes "escalated", and every one counts as "waiting for the owner" until a line matching `monitor.mjs` `answeredDecision` exists: `- YYYY-MM-DD HH:MM · ОТВЕТ (ВЛАДЕЛЬЦА|АРХИТЕКТОРА) · <id> · text`.
- 12+ architect answers in `OWNER-ANSWERS.md` are written as `ARCHITECT ANSWER` or `REVIEW ANSWER` (date only, or with time) and are NOT parsed.
- `app/owl-dashboard.js:254` (`(data?.decisions||[]).filter(item=>!item.answered)`) and `app/owl-brain.mjs:115,147` treat every unanswered decision as owner-pending and ignore `escalated` and `kind`. The owl then flies/speaks (attention idle 60 s, repeat 300 s, max 3 calls) for verdict records.
- Measured result in 36 h: 49 owner answers, 41 of them a bare GO, 29 within one minute (2026-11-02 22:01) and 36 within one minute (23:25, a re-ask after the state revert of 23:19:57). A bare GO was stamped on records whose verdict is NO-GO (W89-LIVE, W91-WIRE-FLIGHT-ROOT-INTEG, BOARD-INCIDENT-SLA-1, W107-HOME-CYBER ...): an ambiguous approval that an agent could misread as an override.

## Target rules
Q1. Only an open owner-only question (kind MONEY|ACCESS|PROD|DATA, unanswered) is an owner question. Verdict records are history: kind RECORD.
Q2. The owl calls the owner only for (a) open owner-only questions and (b) incidents ALERT/GUARD that were not resolved inside the SLA ladder of BOARD-INCIDENT-SLA. Everything else is a silent counter or a daily digest line.
Q3. Architect answers in every known spelling count as answered, with distinct authorship; an architect answer is never shown as the owner's.
Q4. A bare GO / ДА / го on a record whose latest verdict is NO-GO or unknown is refused with a plain-Russian hint; GO with a reason is accepted and stored as an explicit override. Bulk answers over 3 ids must list the ids in the confirmation.
Q5. `status.json` stays small: `decisions[]` = open owner questions only; verdict history goes to `.dispatch/decision-log.jsonl` (append-only); `goal` and `blocker` strings capped at 4 KB; `whatsNew` capped at 10 entries.

## Slices (one slice per claim; pure module + node:test + fixtures first; wiring only where stated)
- QH-1 `app/lib/decision-model.mjs` (pure). `normalizeDecision(d)`: legacy `{decision, at, evidence, sha}` -> `{id, kind:'RECORD', what, since, record:true}`; keeps `kind` when present. `parseAnswerLine(line)`: accepts `ОТВЕТ ВЛАДЕЛЬЦА|ОТВЕТ АРХИТЕКТОРА|ARCHITECT ANSWER|REVIEW ANSWER|ARCHITECT DECISION`, date with optional time, returns `{id, at|null, by:'owner'|'architect', text}`. `ownerPending(decisions, answerLines)` returns only open owner-only items. Fixtures: the 60 decisions of `.dispatch/status.json` and every line of `OWNER-ANSWERS.md` (mask secrets). Expected: `ownerPending` is empty; parser covers 100% of architect lines.
- QH-2 wire QH-1 into `app/monitor.mjs` (`answeredDecision`, `waitingOwner`, `delegatedN`). Shared file: additive edit, re-read before write, BOARD claim and record. Records never produce "Ждёт тебя".
- QH-3 owl filters in `app/owl-dashboard.js` `classifyNotifications` and `app/owl-brain.mjs` open lists: exclude answered, escalated, record and non owner-only. Owl files have one writer (chief architect): claim on BOARD, minimal diff, no visual or audio change.
- QH-4 bare-GO guard in `answerDecision` (monitor.mjs) with unit tests and plain-Russian message.
- QH-5 writer rule + one-time tool `tools/compact-status.mjs` (dry-run by default; writes `status.compact.json` beside the original and appends history to `decision-log.jsonl`; never rewrites BOARD.md or OWNER-ANSWERS.md).

## Acceptance
- With the live data of 2026-11-02 the board counter "Ждёт тебя" is 0 and the owl has no pending-decision call. A synthetic MONEY item raises exactly one call and respects `attentionMaxCalls`.
- Bare GO on a NO-GO record is refused; GO with a reason is accepted and recorded as an explicit override.
- Existing tests stay green. Runtime verification by C with a screenshot of the board and the owl after the restart gate (R5). Report source and runtime separately.

## Out of scope
Home page and map, owl visuals, voice/dialogue (separate spec OWL-DIALOGUE), deploy, caps, STOP/HOLD, permissions, git operations.

## Stop conditions
Claim conflict on monitor.mjs or the owl files -> append `BLOCKER <slice>` to BOARD and take the next slice. Never run git stash/checkout in the primary checkout (see START-HERE hard rules).
