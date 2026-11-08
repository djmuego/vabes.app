# STATUS-COLOR-TOKEN-SPLIT ? Cursor handoff

Task ID: `STATUS-COLOR-TOKEN-SPLIT` (P0)
Owner decision: confirmed 2026-11-04; evidence `.business/galaxy/?????????? ???????? ???????.md`, ??????????? 04.11.2026?.
Implementer: Cursor K. Reviewer: Codex C.

## Problem and bounded result

The dashboard-site-v2 styling overrides `--ok` and `--okf` with the brand red in `app/index.html` around lines 336?350 and 599?615. Existing green semantic states (connected/healthy, active or working badges, and status indicators) therefore render red. Restore independent green semantic tokens for those states while retaining the red brand accent and its error/down semantics. Keep the existing five-state model; do not introduce a new palette or state.

## Owned files and constraints

- Work in a dedicated worktree from the current verified `loops-main` base.
- K may edit only `app/index.html` and focused existing UI test/fixture files needed to cover this token mapping. No server, runtime config, registry, or coordination-file edits.
- Preserve current root `SIDEBAR-DOCK` and `BATCH_UI` changes if preparing any later integration. Never copy an older full `index.html` over current primary state.
- The primary file has a PRIMARY-DRIFT guard. Source acceptance does not authorize copying it into the live checkout; integration waits for the owner window and per-file hash/backup manifest.

## Implementation contract

1. Trace every use of `--ok` and `--okf` in the two identified override regions and map each to its semantic role before editing.
2. Give healthy/connected and active/working states dedicated green values independent of the red accent token. Keep error/down states red. Keep warning amber, idle gray, and provider-limit amber unchanged.
3. Ensure the underlying text or existing icon/state label continues to identify status without relying on color alone. Do not alter state transitions, labels, behavior, or unrelated colors.
4. Make the narrowest token/cascade change; do not redesign the theme or broadly replace colors.

## Acceptance scenarios

- Static/style-level coverage proves the red brand accent remains red and is not aliased into the healthy/active green tokens at either override site.
- Check representative connected, working, down/error, warning/limited, and idle selectors: green, green, red, amber, and gray respectively; no selector changes its status meaning.
- Verify text or existing icon/label remains present for each representative status, so meaning is not color-only.
- Review at desktop and narrow viewport using the available renderer during the authorized owner window. Record screenshot/evidence; do not claim live/runtime applied before that check.
- Run the focused existing checks and report exact commands/results. No live server restart or production/deploy action.

## Stop conditions and handoff

Stop if the identified cascade has materially changed, required selectors are now owned by another active claim, or a safe independent green token cannot be separated without changing status behavior. Report the exact file/selector conflict and return the task to C. READY must include commit SHA, changed-file list, focused checks, screenshot/evidence path when available, and explicit `source-only / runtime-unverified` status.
