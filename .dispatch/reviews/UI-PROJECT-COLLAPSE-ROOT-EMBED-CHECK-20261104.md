# UI project collapse: root embed gap check

Observed at 2026-11-04 13:13:17 UTC (20:13:17 Asia/Bangkok).

- Root checkout is `D:\project\vabes.app`, branch `cursor/W89-LIVE-LIFECYCLE-r3`, HEAD `cb13f11e65e66aa91d551de7ed1d977d7ab0ac1d`.
- The root `app/index.html` embedded handlers at lines 13990 and 14000 still destructure `sectionCollapsed` / `listExpanded` from an object. Its click call sites at lines 14203 pass the bare booleans, reproducing the reported stuck-collapse condition by source inspection.
- The accepted fix is present in the UI worktree through verified HEAD `79275ffea866796e55f8a6c678609e47337bfb21` (includes `c54eff7`), with the matching boolean-or-object helpers and parity coverage. Existing architect decision is SCOPED GO at that exact SHA; no new review is issued here.
- The root `app/project-strip-ui.js` and `app/lib/project-sections-collapse.mjs` also retain the object-only signature. The owner-window primary integration has not been applied in this checkout. Do not infer runtime state from this source check.

Next bounded action: the authorized primary integrator applies only the accepted fix while preserving the active primary drift, then owner-window renderer check clicks collapse and expand twice and verifies `aria-expanded`, visible summary/list state, persisted state, and keyboard focus. This architecture lane does not perform integration or live interaction.