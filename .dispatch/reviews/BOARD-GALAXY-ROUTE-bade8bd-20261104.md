# BOARD-GALAXY-ROUTE review

- Reviewed: 2026-11-04 09:05 +07 (system local clock); candidate: `cursor/BOARD-GALAXY-ROUTE` at `bade8bd819037a0d3b6a2d191ee134bfbf43b732`.
- Scope: `plans/board-galaxy-route-for-cursor.en.md`; branch diff against `loops-main`; no tests rerun and no runtime actions.
- Decision: scoped GO for source-only route integration.
- Evidence: `matchGalaxyPath` accepts only the three named paths after rejecting encoded characters, traversal markers, backslashes and doubled slashes. The fixed preview path is derived from repository root, not request input. The handler limits serving to GET, reads the one HTML file on each request, returns no-store HTML or a short 404, and does not inject the control token. It is wired before Home; `/` handling remains textually unchanged. No `galaxy-preview/**` files are changed.
- Limits: readiness-reported checks (6/6 focused, 103/103 npm) were not rerun. Source review does not establish served runtime behavior or owner-window acceptance. File deletion between existence check and read can enter the monitor's existing 500 handler; this is a narrow race, not a traversal or arbitrary-file exposure.
- Next bounded task: after K releases the current route claim, take the manifest's `KEEP-AWAKE-MODES` KA-2-FIX follow-up at `D:\project\vabes.app\plans\keep-awake-ka2-child-error-followup-for-cursor.en.md`; no restart/runtime claim.
