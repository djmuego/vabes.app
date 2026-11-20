# Embed drift probe — 2026-11-14 (AUD-18B read-only)

Worktree: `cursor/AUD-18B` at baseline `9c0c85b78777c49f41fcda56b0e6c5d43396412d`.  
Method: run each bundle generator that writes `app/index.html` markers; `git diff --stat` and `git diff -U0`; then `git checkout -- app/index.html`. No embed committed.

## Summary

| Bundle marker | Generator | `index.html` changed | Line delta (insert/delete) |
| --- | --- | ---: | ---: |
| `VABES_PROJECT_PLAN_LAUNCH_START` | `tools/build-project-plan-launch.mjs` | yes | +18 / −28 |
| `VABES_CHATS_HUB_START` | `tools/build-chats-hub.mjs` | yes | 0 / −14 |
| `VABES_PLANNING_OWL_REQUEST_START` | `tools/build-planning-owl-request.mjs` | no | — |
| `VABES_LIBRARY_COMPANION_START` | `tools/build-library-companion.mjs` | no | — |

Other markers present in embed (`VABES_OWL_ASSETS_START`, `VABES_HOME_CONSOLE_START`) have no matching `tools/build-*.mjs` in this repo snapshot (not regenerated here).

## `VABES_PROJECT_PLAN_LAUNCH` — differing functions

| Function | Embedded (live) vs generator output | Which looks newer |
| --- | --- | --- |
| `renderProjectAlertsPanel` | Guard hint copy + `safety-guard` classes | **Embed** — matches applied product copy (AUTO-STOP/HOLD wording, batch pause) ahead of generator source in branch |
| `renderPlanningMessageBlockHTML` | Embed keeps `ratable` on assistant rows | **Source** — generator drops `ratable`; embed has manual follow-up |
| `renderPlanningChatsComposeOverflowHTML` | Source adds orchestrator settings menu item | **Source** |
| `renderPlanningComposeActionsHTML` | Chats-vsc mic vs project dictate split | **Source** — aligns with chats-vsc shell |
| `renderPlanningComposeBarHTML` | Compose tool layout (attachment/overflow order) | **Source** |
| `renderPlanningPanel` | Thread id (`activeThreadId` vs forced `PROJECT_ARCHITECT_THREAD_ID`), chat rail, companion naming | **Source** — generator reflects post–AUD-05 planning UX |

## `VABES_CHATS_HUB` — differing functions

| Function | Change | Which looks newer |
| --- | --- | --- |
| `renderChatsHubPage` | Removes terminal cycle hint paragraph | **Source** — embed still shows hint string |
| `planningPromptRows` (+ helpers) | Removes `clipPlanningHistoryText` / `clipPlanningHistoryRows` | **Source** — embed still ships history clip helpers inlined |

## Notes

- Regenerating either bundle would replace live UI blocks with older generator snapshots for several planning functions; do not run generators on primary until AUD-18 reconciles sources (see AUD-01 review, 2026-11-14).
- Drift did not cause the AUD-18B test failures triaged as stale expectations; BATCH_UI failures were patch substring mismatch against an already-extended `open()` body.