# MINI-CYCLES-STRIP - Cursor handoff

Task ID: `MINI-CYCLES-STRIP` (P2)  
Decision ID: `OWNER-CYCLES-GLANCE-20261104`  
Implementer: Cursor K. Reviewer: Codex C.  
Status: spec-ready, queued behind the prerequisites and current higher-priority work below.

## User result

When the existing project overview opens, its lane filters remain first. Immediately after them, show one slim, read-only strip with exactly one segment for each registered lane. Inside each project card, show the same strip component limited to that project's lanes. Each segment communicates one of the owner's five states: working, waiting, paused, limited, or needs help.

The overview uses its existing `/api/status` snapshot. The strip is a status view: it does not start, stop, restart, or otherwise control a lane. The current project-power strip and its interactive numbered lane buttons remain separate and unchanged.

## Evidence and existing structure

- The owner registry restores `MINI-CYCLES-STRIP` as an open item (registry dated 2026-11-05, entry naming the restored task). The runtime manifest currently has the stable task ID and acceptance notes but no spec path.
- The clean reference worktree `.worktrees/cursor-UI-PROJECT-COLLAPSE` was inspected at HEAD `79275ffea866796e55f8a6c678609e47337bfb21`. Its `app/index.html` reads the existing `D.lanes` snapshot, renders global filters before project cards, and groups card lanes by project key. Its project-power strip already has small interactive lane controls; this task must not duplicate or alter those controls.
- `app/monitor.mjs` supplies lane fields including `n`, `key`, `project`, `lane`, `vendor`, `model`, `state`, `power`, and `alerts`; the overview already polls `/api/status` through its existing tick/render path.
- `plans/galaxy-refactor/23-team-view-v1.en.md` defines the same five meanings and calls for an all-lanes strip plus a project mini-row. The Galaxy chat owns `galaxy-preview/**`; this handoff does not edit that tree. It publishes a reusable component contract for a later Galaxy consumer.
- These source observations are architecture evidence only. They do not verify the current served page or claim runtime delivery.

## Owned files

Implement the component and its real overview call sites in one bounded branch slice:

- `app/lib/mini-cycles-strip.mjs` - safe, shared renderer and lane-to-state mapping.
- `app/lib/mini-cycles-strip.test.mjs` - focused `node:test` coverage.
- `tools/build-mini-cycles-strip.mjs` - build/embedding step that exposes the same renderer to the existing classic-script shell, following the established marker-based build pattern without changing `tools/build-project-strip-ui.mjs`.
- `app/index.html` - mount the all-lanes strip after the existing filter controls and a project-scoped copy in each existing project card. Preserve current `SIDEBAR-DOCK`, `BATCH_UI`, project-strip behavior, and all other unrelated root changes.
- Generated `app/mini-cycles-strip.js` may be emitted by the build step; do not edit generated output by hand.

The renderer's public input is the existing lane array plus display language and an optional project key. It returns the same markup and semantic classes for both call sites, escapes every displayed field, and contains no API or filesystem access. Galaxy may consume this source after it is accepted and reaches its authorized base; Galaxy integration is a separate owner/task claim.

## Status decision

Use one state class per lane, in this precedence order:

1. `needs-help`: `state === 'stuck'`, `power === 'down'`, or an active red/orange entry in `alerts`.
2. `limited`: `state === 'provider-limit'`, `state === 'cap'`, or `power === 'limited'`.
3. `working`: `state === 'working'`.
4. `waiting`: `state === 'idle'`.
5. `paused`: `state === 'pause'`, or an intentional `state` of `hold`/`stopped` paired with `power === 'hold'` or `power === 'off'`.
6. Any other or contradictory record stays visible as neutral `no-data`; never guess a fifth-state mapping from a missing field.

Keep the exact backend reason available as a short visible/accessibility label when it is already a safe enum (`HOLD`, stopped, daily cap, provider limit, and similar). Do not place task text, raw log excerpts, or provider output in hover text. `needs-help` takes precedence over a simultaneous limit so a red/orange guard condition cannot disappear. A provider-limit lane without a higher-severity alert remains `limited`.

Use only the already approved semantic color tokens after `STATUS-COLOR-TOKEN-SPLIT` is accepted. Do not add a sixth color, a new status, or a hardcoded palette. Visible text and accessible labels must distinguish waiting from paused even if the existing palette uses the same neutral tone for both. `no-data` uses the existing neutral token and is not a new colored state.

## Dependencies and dispatch gate

Do not start implementation until all of these are true:

1. Exact `C0`, `C1`, and `C2` prerequisite completion is visible in BOARD evidence. Do not infer completion from age or nearby tasks.
2. `STATUS-COLOR-TOKEN-SPLIT` has a reviewed source GO and its semantic tokens are available.
3. The current higher-priority sequence in `.dispatch/START-HERE.en.md` allows this P2 task to advance, and K has released any active claim that overlaps `app/index.html` or the listed files.
4. K verifies the exact current worktree HEAD and file claims before creating or editing source. Work only in the isolated claimed worktree; never checkout or run Git mutation commands in the primary runtime checkout.

If any prerequisite is absent, leave this spec queued and take the next eligible task. Do not ask the owner to restate this task and do not bypass the active P0, safety, or owner-window gates.

## Acceptance scenarios

- Empty lane array renders an explicit localized empty state. A missing or malformed lane status remains visible as `no-data`, never as working or waiting.
- One input lane produces one segment, including duplicate-number records; never silently deduplicate or invent a lane.
- Tests cover the five owner states, all mapping precedence cases, intentional HOLD/off versus unexpected down, red/orange alerts, provider and daily limits, and unknown states.
- The global strip always represents every lane in the current status snapshot, regardless of selected lane filter or project search. A project card strip contains only lanes whose `key` matches that card. The detail cards keep their existing filter behavior.
- Every segment has an accessible localized name with lane number/name, project, executor/vendor, and model where available. Displayed values are escaped. Do not expose task text, logs, secrets, or hidden telemetry.
- Segments are passive and make no `/api/control` request; no lane state or preference is written.
- Focused tests pass. Review the actual renderer at 1440, 1024, and 390 px with all five states visible; the page has no horizontal overflow, while a long strip may scroll within its own region. The filters remain visible before the strip.
- Run the existing build step and verify both overview call sites use the same renderer. Do not restart a server or exercise a real provider.

## Rollout, rollback, and truthful status

The branch result is source-only. Record the full READY SHA, changed-file list, exact focused checks, renderer screenshots, and `runtime-unverified` status. Do not copy, merge, tag, publish, or restart from this task. Any later primary integration must pass the current owner-window and PRIMARY-DRIFT gates.

Rollback is a source revert of this branch's owned files and mount calls; there is no data migration or persisted preference. Preserve the existing project controls and current root patches. Do not report the feature as served or live until a separately authorized renderer check confirms the actual served revision.
