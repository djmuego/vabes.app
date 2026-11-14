# Vabes module assignment and effort ranges

Date: 2026-11-10. Status: implementation specification; no automatic assignment or cycle launch is authorized by this document. Owner requested a reconciled module map, choosing a module, binding one executor to it, and a rough duration before assignment. November 30 is the working interpretation of the owner's end-November target, not an evidence-based forecast.

## Reuse and boundaries

Use the existing project map, project task rows, guarded cycle controls, planner and terminal. Preserve module IDs, original methodology, active project registry, STOP/HOLD, owner decisions and per-provider budgets. Do not create Vabes as a managed project automatically. The new map and workcards are documentation; they do not make the assignment UI implemented.

Sources: ../.business/Карта Vabes — готовность модулей и выпуск в ноябре.md; project-plan-page-for-cursor.en.md; ../app/lib/plan-model.mjs; ../app/lib/plan-evidence.mjs; ../app/lib/plan-project-tasks.mjs; ../app/lib/chats-terminal.mjs.

## User path

Open project -> select module -> see evidence, remaining outcomes, dependencies and duration range -> choose an executor -> inspect scope/files/context/limits -> save assignment -> separately start using existing guarded action. Show who owns each assigned slice and why a blocked module is not ready. The owner can keep one executor bound to a module until its approved scope is completed, paused, blocked or its budget expires.

Module binding is durable policy, not an infinite unchecked prompt. Work proceeds in bounded iterations with independent review where needed. The agent cannot drift to another module or create new scope silently. Compatible independent slices may run in parallel only with nonoverlapping write ownership and available capacity.

## Required data

Assignment: stable ID, project/module, scope revision, explicit task IDs, executor/cycle, reviewer, state, idempotency key, created/updated time, limits, authorized start policy, context package versions and current checkpoint.

Ready slice: stable unique ID, outcome, module primary owner, dependency IDs and required states, input document, permitted files, acceptance checks, risk, budget, review responsibility. Cross-module references do not duplicate accounting weight. Reject dangling dependencies, cycles and file conflicts.

Durations: low/likely/high active-work range, unit, review/integration/owner-wait components, confidence, basis, assumptions, author/model, timestamp, applicable scope revision, sample count when measured. Unknown values stay null. Distinguish active effort from elapsed calendar time. A model's reasoning setting is not a speed guarantee. Never derive ETA by dividing the remaining percentage by elapsed time.

A cold-start range is a clearly labeled expert estimate, not measured delivery performance. Ask the assigned architect to estimate the first bounded slice after reading its files; refine after accepted comparable slices. Do not fabricate historical hours from READY timestamps or reviews. Review wait, provider quota, memory availability and owner's availability remain visible.

## Readiness prerequisite

Before percentages guide scheduling, repair the separate evidence projection: explicit planned denominator, weighted slices, unknown coverage, one primary accounting owner, revision-bound evidence with reopen/revoke, consistent module/group totals, and standards separate from product completion. Legacy stage values 0/10/25/50/75/100 describe milestones, not elapsed work or remaining time. A module can be selectable by an explicit readiness checklist while percentage remains unavailable.

## Memory and recovery

Owner's current machine has 24 GB RAM and concurrent work causes pressure. Reuse LUNA-FIRST-MEMORY/MEMHOLD rather than add a second controller. Base admission on current measured capacity plus a conservative task reserve; unknown readings do not become unlimited capacity. Initially bound heavy concurrent tasks; exact thresholds must be configurable and calibrated, not inferred from computer count. Provider quota and machine capacity are separate constraints.

Persist task claim, source revision, tests, next step and assignment state before a checkpoint. After power loss, reconcile any existing process, repository state and pending result; never create a duplicate worker. Respect STOP/HOLD and require the configured authorized resume policy. If no safe resume policy exists, show 'ready to resume' and wait. Losing the browser connection does not imply permission to launch another cycle.

## Implementation slices

| ID | Deliverable | Acceptance |
|---|---|---|
| MODULE-ASSIGN-1 | Read-only module workcard projection | Source, review, live and accepted distinct; missing evidence visible; single primary owner |
| MODULE-ASSIGN-2 | Dependency and eligibility validator | Cycles/dangling IDs/conflicting files rejected; reasons displayed |
| MODULE-ESTIMATE-1 | Saved range and UI | Range + confidence + basis; unknown supported; scope changes invalidate stale range |
| MODULE-ASSIGN-3 | Preview and durable binding | Atomic/idempotent write; chosen cycle and bounded scope; save never starts |
| MODULE-ASSIGN-4 | Guarded start and cancellation | Existing protections enforced server-side, including recheck immediately before start |
| MODULE-ASSIGN-5 | Module-scoped continuation | Takes next eligible approved slice only; bounded retries and escalation |
| MODULE-ASSIGN-6 | Resume and acceptance loop | No duplicate worker after failure; evidence attached to current revision; review and owner acceptance remain explicit |
| MODULE-ESTIMATE-2 | Calibrated forecasts | Comparable accepted work and sample size visible; wait separated; no claimed statistical confidence without evidence |

Do not replace the established PLAN-A/PLAN-S task IDs in queues with duplicate jobs; these slice names are refinement headings mapped to existing W143 work before scheduling. The owner controls launch.

## Verification

Use fake executors, isolated fixtures and simulated clocks. Cover repeated click, disconnect/reconnect, stale preview, changed scope, unknown estimate, cross-module link, obsolete approval, unavailable model, quota pause, memory hold, crash before/after durable assignment, revoked permission, same-task concurrent claims and successful return to the exact pending slice. One live canary follows only within the owner's chosen project and existing authorization.

Release gate: owner can identify next useful module, understand range/uncertainty, assign once, start once, see the result, stop it and resume without losing state. Until this is demonstrated, documentation is ready but self-service module execution is not.
