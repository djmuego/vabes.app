# MODULE-ASSIGN-PREVIEW-1120 — manual independent review

- Head: `1dfea26c153b531e0026cffc1b0671e0793e1f2b` (`fable/MODULE-ASSIGN-PREVIEW-1120`), base `5f97c9c01271607285f67fd26a45d0251ef41116`.
- Author: Claude Code Chat 3 (Fable-manual). Reviewer: a separate Claude Code session, owner-assigned in chat (BOARD NOTE 13:16, CLAIM REVIEW 14:00:50). The reviewer wrote none of this code.
- This is a manual-session review. It is not a queue VERDICT.
- Review worktree: `.worktrees/fable-review-MAP-1120`, detached at the head and clean after the review. Mutations ran on a scratch copy outside the worktree.
- Task source: `plans/project-page-simple-sections-for-cursor.en.md`, execution queue item 2 and the "Claude Code · Fable High" handoff. The owner's request in chat: show the cycles that suit a module and why the other cycles are unavailable.

## Scope against code

| Scope item | Where | Result |
|---|---|---|
| Reuse the existing eligibility checks; no second validator | `app/lib/module-assignment-preview.mjs:18-23` imports `evaluateModuleAssignmentEligibility`; scope check `:180-181`, per slice `:221`, per cycle `:295` | PASS. Every verdict comes from the validator; the preview only adds refusals. |
| Validator change is export-only | `app/lib/module-assignment-eligibility.mjs:10-15` (`isReleasedAssignmentState`, `export canonicalFile`) | PASS. Diff is 7 lines with no logic change; validator test file unchanged. |
| Only the project's own cycles can be offered | `module-assignment-preview.mjs:287-291` | PASS. Other projects' cycles return `unknown-executor-cycle` with `detail: other-project` and no status; their slices are filtered at `:175`. |
| A reason for every cycle that is not offered | `:66-77` (`cycleCauses`), `:279-303` | PASS. Every snapshot cycle id appears exactly once across `eligibleCycles` and `unavailableCycles`. Causes are `busy`, `hold`, `stopped`, `not-running`, `not-available` and `unknown`. A free cycle blocked only by the scope reads `scope-not-assignable`. |
| Exact scope and acceptance criteria | `:252-268` | PASS. Output has slices with their outcome, permitted files and dependency states, the combined canonical file list, blocked slices with reasons, completed slices, and `acceptanceCriteria` per slice. |
| Occupied files (file claims, active assignments) | `:129-173` (fail-closed holders), `:184-199` (directory containment) | PASS. Exact and directory claims both block. An unreadable or unattributable claim blocks the project scope. |
| Fixtures: other project, missing dependency, repeated request, busy cycle | test `:67-87`, `:100-136`, `:304-319`, `:146-158` | PASS |
| Read-only: no I/O, clock or randomness | test `:357-365`; module imports only `node:crypto` and the validator | PASS |
| Today's catalogs (slice ids only) give no data, not "nothing to do" | `:238-242`; test `:408-428` | PASS, confirmed on live data (below). |
| Lane status row to cycle record | `:87-104`; test `:439-476` | PASS. Only a running, idle lane with no red alert, guard, duplicate or pending restart is offered. A reduced row is refused. |

## Tests run by the reviewer at the head

- Focused tests (`module-assignment-preview`, `module-assignment-eligibility`, `assignment-proposals`): 42 tests, 42 pass, 0 fail.
- Whole app suite inside `app\` on Node 24, in the machine slot (`vabes-fable`): 1602 tests, 1598 pass, 0 fail, 0 cancelled, 4 skipped.
  - The control list `.tmp\audit\probe-app-2200-fail.txt` is empty, so the result is 0 net-new failures.
  - This matches the author's READY counts.
- Reviewer mutations: 12 mutations on a scratch copy, all 12 killed. The restored copy passes 30 of 30. The mutations were:
  - M1: send another project's cycle to the validator.
  - M2: treat `limited` or `stopping` power as running.
  - M3: offer a cycle while the scope is blocked.
  - M4: treat a paused lane as free.
  - M5: drop directory containment.
  - M6: ignore a claim that has no files.
  - M7: pass other projects' slices to the validator.
  - M8: offer an already assigned slice again.
  - M9: include cycle readiness in the digest.
  - M10: read a missing source as an empty list.
  - M11: read an id-only module as blocked.
  - M12: ignore a red alert.

## Live-data probe (read-only)

I fetched `GET /api/status` from the running board at 14:01 and ran each lane row through `assignmentCycleFromLane`.

| Project | Lanes | Offered | Not offered |
|---|---|---|---|
| Luna | 5 | 0 | all stopped or stuck with red alerts |
| WebMoon | 5 | 0 | all stopped or stuck with red alerts |
| Red Hub | 3 | 2: 11, 13 (both idle) | 12 stopped (off) |
| Pulsatoria | 4 | 2: 14, 19 (both idle) | 15 stopped, 20 at cap |
| Vabes | 7 | 2: 16, 1002 (both idle) | 17 and 1000 working, 18 and 1001 at cap, 1003 hold |

I also ran the real `.dispatch/modules.json` of Vabes (20 modules, slices are id strings) together with the live cycles:
- Result: `state: unavailable`, blocker `scope-unavailable`, no eligible cycle.
- Every own cycle keeps its own status. Idle cycles show `scope-not-assignable`; busy, cap and hold cycles show `executor-unavailable` with causes.
- This matches architect NOTE 13:49.

## Findings

None of these blocks this read-only, unwired slice.

1. **P2, policy, before the UI calls a cycle "подходящий" (suitable).** Lanes are not filtered by role or bound module. On live data, Pulsatoria lanes 14 («Внешний вид панели (Composer)») and 19 («Модуль 9a — Telegram текст») are offered for any Pulsatoria module. Vabes lanes 1001 (`reviewer`) and 17 («ревью + план») would be offered as soon as they become idle.
   - Roles are free text, so a keyword rule would misclassify the module lanes.
   - Fix: an explicit lane capability or bound-module field, set by the architect, and checked in the preview or at the latest at confirmation.
   - Until then the UI should label the list "free cycles of the project", not "suitable".
   - Chat 3 flagged this in INPUT BLOCKERS (4).
2. **P2, policy.** A stopped cycle is never offered, although the plan separates saving an assignment from starting a cycle.
   - On live data, Luna and WebMoon would offer nothing.
   - This is inherited from the reviewed validator (MODULE-ASSIGN-2) and needs an architect decision. Chat 3 flagged it in INPUT BLOCKERS (4).
3. **P3, wording.** For `power: limited` (provider limit) or `stopping`, the cause list contains `not-running`, yet the process is alive.
   - The true state is in `status` (`provider-limit`, `cap`, `hold`), so the UI should name the reason from `status` and use `causes` only as structure.
   - Optional: add a distinct cause for these cases.
4. **P3, display.** `scope.permittedFiles` holds canonical lower-case paths with backslashes, which are right for comparison. The per-slice `permittedFiles` keeps the original text, and the UI should show that list.
5. **P3, integration.** `projectKey` is compared to `lane.key` case-sensitively, while `resolveProjectRecord` in the monitor is case-insensitive. The route seam must pass the registry's canonical key; otherwise every own cycle reads as `other-project`.

## Not covered

- Owner acceptance and live use. Nothing is wired: there is no monitor route, no UI and no assignment store.
- Real sources for slices, active assignments and file claims do not exist yet (INPUT BLOCKERS 1-3).
- Confirmation and start are later slices and need their own review.

VERDICT: GO (manual-session review, not a queue verdict) for `1dfea26c153b531e0026cffc1b0671e0793e1f2b` as a source-ready, offline-tested read-only preview. Findings 1 and 2 must be decided before the UI presents eligible cycles as suitable.
