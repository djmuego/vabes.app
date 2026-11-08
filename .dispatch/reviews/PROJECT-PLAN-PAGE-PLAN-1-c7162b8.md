# PROJECT-PLAN-PAGE PLAN-1 review

- Reviewed at: 2026-11-05T01:30:11+07:00 (2026-11-04T18:30:11Z)
- Candidate: `cursor/PROJECT-PLAN-PAGE` at `c7162b844babf6d116b8042b235c07ea44bb3ea6`
- Scope: PLAN-1 only (`app/lib/plan-model.mjs`, route helper, monitor route and focused tests).
- Verdict: NO-GO for malformed-but-valid JSON handling at this SHA.

## Evidence

- The handoff requires validation and `{state: 'no-data', reason}` for a broken plan file, without a crash (`plans/project-plan-page-for-cursor.en.md`, PLAN-1).
- `validateModulesDocument` checks only that `groups` and `modules` are arrays. It accepts values such as `groups: [null]` or `modules: [null]`. `buildPlanView` then dereferences `g.id`, and `moduleRowFromEstimate` dereferences `module.weight`; these throw. The route has no catch around `handlePlanApiGet`, so such a parseable malformed file can fail the request.
- The existing malformed fixture covers invalid JSON syntax, not invalid document shape. This is a concrete missing acceptance case, not a runtime claim.
- Route access check is visibly tied to `x-loops-token` and a local-origin allowlist in `app/monitor.mjs`; this review did not exercise the live endpoint or restart anything.

## Bounded next task

K: harden PLAN-1 document validation so malformed group/module entries and malformed optional fields return a stable `no-data` reason rather than throwing; add focused cases for null/non-object group/module entries and invalid estimate values. Keep valid Luna and empty-list behavior, stay worktree-only, submit a newer READY SHA. Do not begin PLAN-3 until that SHA is reviewed.

## Limits

Read-only source review; tests were not run. No runtime, server, integration, or visual acceptance.
