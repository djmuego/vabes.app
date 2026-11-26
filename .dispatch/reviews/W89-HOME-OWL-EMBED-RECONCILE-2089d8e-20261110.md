# W89-HOME-OWL-EMBED-RECONCILE review

Reviewed at: 2026-11-10T16:15:52+07:00
Candidate: W89-HOME-OWL-EMBED-RECONCILE, branch cursor/W89-LIVE-LIFECYCLE-r4
Verified READY HEAD: 2089d8e3436d2963cced730b6ad93b2d10bd90e6
Worktree: D:\project\vabes.app\.worktrees\cursor-W89-LIVE-LIFECYCLE-r4
Previous reviewed candidate: 992f3e9b3cbe0f853eea2ece3c9c88b554fa3b99

## Verdict

NO-GO, scoped to the embed-reconciliation acceptance gate at the verified READY SHA above. The current candidate index contains the Home Console block inside the owl asset span, and the generator source contains preservation and reinsertion logic. However, the new regression does not exercise the generation path, so it does not prove the defect fixed by this slice stays fixed.

## Evidence

- Exact full READY SHA matches the branch HEAD; the worktree was clean before and after the focused run.
- Compared with the prior reviewed SHA, the candidate changes app/sync-owl-assets.ps1, tools/embed-home-console.mjs, app/index.html, and adds app/lib/sync-owl-home-embed-regression.test.mjs.
- The candidate app/index.html has both asset markers and the Home Console markers in the asset span. Existing parity checks also pass for four-perch/idle/atom ordering and the sidebar metrics / batch-control shell.
- The new test reads the generator and index as text (sync-owl-home-embed-regression.test.mjs:8-24). Its mutation guard only checks that flow-home.js is absent from the owl parts list (:33-45). It never invokes either generator or asserts their generated output. Removing the actual $scripts += $preservedHomeConsole / $scripts += $preservedFlowHome insertion at sync-owl-assets.ps1:61-63 while leaving the source strings and checked-in index unchanged would not be caught by this test.
- Focused command passed: node --test app/lib/sync-owl-home-embed-regression.test.mjs app/lib/home-root-embed-parity.test.mjs app/lib/voice-live-owl-chat-bind.test.mjs app/lib/voice-live-runtime-parity.test.mjs app/lib/owl-chat-speak-deferred-cancel.test.mjs app/lib/voice-live-clean-ready.test.mjs app/lib/w89-live-independent-verify.test.mjs — 122/122 tests passed. This confirms the current static bundle and voice suite, but not regeneration behavior.

## Bounded next task for K

After an exact claim check, strengthen the embed regression so it exercises the production generation path in a temporary fixture (or a shared pure builder called by the production script). Assert one VABES_OWL_ASSETS block and one VABES_HOME_CONSOLE block, the Home Console exports and flow-home exactly once in the required order, and that removing the actual insertion of the preserved blocks fails the test. Retain the existing shell-preservation checks, run home-root parity 6/6 and the focused W89 bundle, then submit a clean READY with the full matching SHA. Keep this source-only: no primary integration, runtime, provider, restart, deploy, or main changes.

## Runtime status

Source-only. No primary checkout integration, served-runtime verification, provider call, restart, deploy, or main change was performed.