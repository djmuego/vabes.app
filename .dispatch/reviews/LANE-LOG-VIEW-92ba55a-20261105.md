# Review: LANE-LOG-VIEW-RACE-FIX

- Reviewed at: 2026-11-05T09:30:50+07:00 (Asia/Bangkok)
- READY SHA: 92ba55a1b67541bb08dd26e9a01500bd438b79f3
- Branch/worktree: cursor/LANE-LOG-VIEW / $root\.worktrees\cursor-LANE-LOG-VIEW
- Verdict: **NO-GO** for this candidate SHA.

## Finding

The candidate moves the controller into pp/lib/lane-log-panel-controller.mjs, which has two static ESM imports. 	ools/build-lane-log-panel-ui.mjs tries to remove imports with a single-line regex, then embeds the controller inside an ordinary <script> and an IIFE. The generated pp/lane-log-panel-ui.js and pp/index.html still contain the import declarations inside that IIFE (pp/lane-log-panel-ui.js:92-100; the HTML block starts at pp/index.html:1869). A browser parses this as a classic script and rejects the block before VabesLaneLogPanel is assigned. The offline module syntax check of the generated bundle also fails at line 92.

## Evidence

- Exact READY SHA matches cursor/LANE-LOG-VIEW HEAD; worktree clean; git diff --check clean.
- 
ode --test app/lib/lane-log-panel-controller.test.mjs: 4/4 passed. This validates the controller helper behavior but not the generated inline script. READY reports 33/33 focused log tests and 
pm test 129/130 with a pre-existing PDF failure; the full suite was not rerun.
- No browser, live UI, runtime, or restart checks.

## Next bounded task for K

After an exact file-claim check, make the generated classic-script output free of static ESM imports (or use an embedding approach valid in a classic script), regenerate pp/lane-log-panel-ui.js and the pp/index.html block only in the claimed worktree, and add a regression that parses the generated output as a classic script. Keep the lane-reopen and tab-switch stale-response tests. Root integration remains owner-window gated; do not restart.