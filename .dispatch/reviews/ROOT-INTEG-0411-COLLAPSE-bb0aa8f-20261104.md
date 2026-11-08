# ROOT-INTEG-0411-COLLAPSE review

- Reviewed: 2026-11-04 20:24 +07
- Verified branch: `cursor/ROOT-INTEG-0411-COLLAPSE`
- Verified READY SHA: `bb0aa8fda8de3b7f352bc013abd08f27e968b054`
- Base: `cb13f11e65e66aa91d551de7ed1d977d7ab0ac1d`
- Verdict: SCOPED GO for source integration of the collapse/expand argument fix.

## Evidence

The primary index click handlers pass `PROJECT_STRIP_EXPANDED` and `PROJECT_STRIP_SECTION_COLLAPSED` as bare booleans. The previous helpers destructured object properties, so a `false` value produced `undefined` and toggled to `true` repeatedly. The reviewed fix accepts either the production boolean or the existing object-shaped unit-test API, preserving callers while restoring both directions.

The branch changes only `app/index.html` (embedded production helper), `app/project-strip-ui.js`, `app/lib/project-sections-collapse.mjs`, and focused tests. `git diff --check` passed. READY reports 20/20 focused checks; tests were not rerun. The production embedded assertion is regex-based, so actual renderer click behavior and runtime status remain unverified.

## Acceptance boundary

GO covers source integration at this exact SHA. It does not claim primary checkout integration, deployment, runtime behavior, or desktop/mobile visual acceptance. Integrator must preserve the current SIDEBAR-DOCK/BATCH_UI shell changes and verify collapse then expand through the actual renderer in the authorized owner window.
