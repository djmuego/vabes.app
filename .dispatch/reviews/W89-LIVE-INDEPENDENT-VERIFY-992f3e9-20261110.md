# W89-LIVE-INDEPENDENT-VERIFY review

Reviewed at: 2026-11-10T15:31:53+07:00
Candidate: W89-LIVE-INDEPENDENT-VERIFY, branch cursor/W89-LIVE-LIFECYCLE-r4
Verified READY HEAD: 992f3e9b3cbe0f853eea2ece3c9c88b554fa3b99
Worktree: D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4

## Verdict

NO-GO, scoped to the source candidate. The W89 playback ownership helper and dispatch finish gate are present in the generated embed, but the regeneration replaces the shared asset span and removes the current Home Console bundle.

## Evidence

- Exact full READY SHA matched branch HEAD; worktree clean; HEAD diff check passed.
- The latest commit after b15a91f adds only an ancestry and test-manifest guard. It does not change app/index.html, app/sync-owl-assets.ps1, or tools/embed-home-console.mjs.
- The W89 focused suite passed 113/113: bind, deferred cancellation, runtime/index parity, clean-READY, and independent-verify checks.
- The independent home-root-embed parity suite passed 4/6. Two checks failed because the candidate app/index.html has no VABES_HOME_CONSOLE_START/END block.
- The prior embed at b15a91f had fourPerchesActive, formatFourPerchSlotLabels, and layoutFourHomePerches; candidate 992f3e9 retains flow-home call sites but not the required Home bundle exports. The existing Home source modules remain available in app/home-four-perches-ui.js, app/home-owl-idle-scheduler.js, app/home-atom-motif.js, and related files.
- app/sync-owl-assets.ps1 replaces the full VABES_OWL_ASSETS span from its narrower $parts list. It omits the Home source sequence that tools/embed-home-console.mjs maintains, so the two generators overwrite each other's bundle boundary. The Home parity test confirms the resulting regression.

## Bounded next task for K

After an exact claim check, reconcile app/sync-owl-assets.ps1 with tools/embed-home-console.mjs so regenerating the W89 asset block preserves or rebuilds the complete VABES_HOME_CONSOLE block and module order before flow-home. Add a regression covering both generated blocks. Submit a clean full-SHA READY with home-root-embed parity 6/6, the W89 focused suite 113/113, and git diff --check. Keep this source-only: no root integration, runtime activation, provider calls, restart, deploy, or main changes.

## Runtime status

Source-only. The candidate has not been integrated into the primary checkout or verified in the served runtime. No provider, microphone, runtime, restart, deploy, or main action was performed.