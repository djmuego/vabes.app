# PROJECT-PLAN-PAGE PLAN-1-FIX review

- Reviewed at: 2026-11-05T01:37:37+07:00 (2026-11-04T18:37:37Z)
- Candidate: cursor/PROJECT-PLAN-PAGE at a26a8a495926213094c01b7c84d9b144301e6b8d
- Scope: PLAN-1-FIX delta in app/lib/plan-model.mjs and app/lib/plan-model.test.mjs.
- Verdict: NO-GO for PLAN-1 malformed estimate handling at this SHA.

## Evidence

- The PLAN-1 contract in plans/project-plan-page-for-cursor.en.md says a broken plan file returns {state: 'no-data', reason}.
- validateModulesDocument now rejects non-object group/module entries and invalid weight maps. The added invalid-estimate test, however, calls buildPlanView directly and expects only view.modules[0].dataState = no-data.
- Reproducible from the source: a modules.json document with a module estimate {pct: 'nope', written: 'bad'} passes validateModulesDocument; loadPlanFromDispatchDir then returns top-level state=ok with a no-data row. Thus the malformed document is still reported as valid and has no top-level reason, contrary to PLAN-1's file-level contract. This is an acceptance gap in the new candidate, not a claim about live runtime.
- git diff --check passed. READY reports 14/14 focused tests and 134/134 npm tests; not rerun. No runtime or integration checks.

## Bounded next task

K: in the same PLAN-1 worktree, reject malformed estimate values at document validation (including non-numeric pct/written when supplied and non-object estimate values); add a loadPlanFromDispatchDir fixture proving {state:'no-data', reason} for those files. Preserve valid Luna, empty modules, and valid optional estimates. Submit a newer READY SHA; do not begin PLAN-3 until review.