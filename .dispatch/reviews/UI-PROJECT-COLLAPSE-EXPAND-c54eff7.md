# UI-PROJECT-COLLAPSE-EXPAND review

- Reviewed at: 2026-11-03 19:41:51 UTC
- Candidate: `cursor/UI-PROJECT-COLLAPSE-FIX`
- Verified HEAD: `c54eff716cedcf1298bd589d55907ef52b639eee`
- Verdict: scoped GO for the source fix in this branch; integration and live runtime remain unverified.

## Evidence

- `app/index.html` passes `PROJECT_STRIP_SECTION_COLLAPSED` and `PROJECT_STRIP_EXPANDED` as bare booleans to the respective helpers.
- `app/lib/project-sections-collapse.mjs` and generated `app/project-strip-ui.js` now accept either a boolean or the legacy object form and invert the current state.
- The updated unit cases cover collapse then expand and list shrink then grow. The READY reports focused and npm checks passed; they were not rerun in this review. `git diff HEAD^ HEAD --check` is clean.
- No application runtime, server, or deployment action was performed.

## Boundary and next step

K: integrate this exact SHA through the approved integration path while preserving current primary UI changes; then verify collapse and expand clicks in the owner window at desktop and 390px, including persisted state. Until that evidence exists, report source fix only, not live delivery.
