# Home executor batch controls — owner-requested P0 slice

Status: SPEC READY, not implemented or running. Extends the existing owner resource/control requirement (W23/G01–G04), not a competing roadmap. Latest owner placement: Home near the main actions; Cycles may link to the same controller.

## Trigger and result

Owner selects Cursor, Codex, Sonnet or Opus and a clearly labelled Start / Pause action, across all registered projects or one chosen project. Only the verified matching existing lanes may change. Four small groups, each with eligible/working/paused/blocked counts; no ambiguous toggle for a mixed group. Keep Projects, Questions and orchestration controls usable. Provider and model are distinct: Cursor/Codex are providers, Sonnet/Opus are configured model families within Claude. Do not assert every Cursor lane runs Composer.

## Existing source and missing contract

- app/monitor.mjs: laneSet around 551 currently prioritizes lane, then project, then vendor; project+vendor does NOT intersect. Do not compose existing fields assuming it does.
- startLane around 521 clears ordinary STOP; HOLD is preserved. A generic bulk start must not silently clear owner's protected pauses. stopLane around 528 clears pendingRestart and writes STOP without forced termination.
- Existing POST /api/control is authenticated; keep page-token, Origin and server validation. Existing legacy callers expect arrays of strings; preserve that contract.
- app/index.html renders per-lane/project/all controls; app/flow-home.js owns Home composition. No verified global four-group UI currently exists. Read current code and single-writer claims before edits; line numbers are navigation hints.

## Small implementation boundaries

One Cursor implementer owns this slice; request source release for monitor, Home and embedded index before editing. Do not modify owl animation/theme/audio. First provide a pure selection/eligibility helper plus server adapter, then Home UI using that same helper contract. Do not introduce a generic scheduler, rewrite all controls or execute model CLI calls to test.

For a bounded extension of control, support an explicit batch request containing action start|stop, an array of stable numeric lane IDs, normalized provider/model-family/project selector, snapshot revision and request ID. Resolve/validate the selector against current registered config; IDs must match the confirmed snapshot and selector. A changed registry/selection requires a fresh preview; never silently widen. Keep the legacy request/response contract unchanged; batch responses identify each lane's outcome (applied, already-in-state, protected, not-found, failed) and any unattempted lanes. Server revalidates permissions/limits, not only UI disabled state. Client preview can derive from read-only status, but execution is authoritative and rechecked.

Explicit bulk Start requires a short confirmation showing scope, number and protected exclusions. Default skips owner STOP/HOLD, provider/manual pause, not-before and quota/reserve blocks. Resuming a manually stopped lane needs an explicit named resume action and must still respect all stronger restrictions. Claude automatic pause remains protected until the owner explicitly resumes it under current policy; reaching a date or quota reset is insufficient. Missing or unknown quota cannot clear an owner-reported exhausted provider's pause. Missing lanes remain missing, not created. Do not change caps, billing/auth mode, model choices or other projects' files. Soft stop may address selected registered projects through the existing control layer only when the owner clicks; no live controls in this task's tests.

Batch Stop clears pending restarts for the exact verified selection and schedules stop after the current iteration, preserving stronger HOLD/reason evidence. No process kills. Idempotency/in-flight dedup prevents double dispatch; failures are reported per lane, not hidden behind a green group result. Polling reflects stopping separately from off and does not restart anything.

## Acceptance with isolated fixtures/fake executors

1. Mixed Cursor/Codex/Sonnet/Opus across four projects; project scope intersects group; no other lane receives a command.
2. No Vabes Cursor configured -> count 0, unavailable explanation, no implicit creation.
3. Sonnet action excludes Opus and vice versa; unknown model gets no guessed classification.
4. Registry changes between preview and click -> conflict, no widened action; malformed/duplicate/unknown IDs are rejected safely.
5. Protected owner pause/STOP/HOLD/not-before/quota/reserve remains protected on Start. A date/reset/poll does not erase it.
6. Soft Stop clears pendingRestart, does not kill current work, repeated click produces no duplicate effect; partial failure is visible.
7. Cross-origin/missing-token requests denied; legacy one-lane and project controls retain behavior.
8. Keyboard/focus, RU/EN, 390px and 1366px layout with four groups, no overlap with owl/chat; reduced motion respected.
9. No model calls, Telegram, production changes or real lane control. Provide focused meaningful test evidence and screenshot fixtures.

Rollout: source-reviewed UI behind an explicit off-by-default integration switch until the owner reviews fixture screenshots. Then bounded integration under the existing approval/source-release policy; no automatic deploy/restart. Rollback restores only this slice, preserving owner stops, registry and in-flight tasks.
