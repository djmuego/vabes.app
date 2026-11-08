# Owner handoff: rebuild the Galaxy map on React Flow

Date: 2026-11-03. Owner direction from live discussion: choose the free MIT-licensed React Flow core for the Vabes Galaxy map; rebuild the cluttered Home map on this foundation; make nodes, connectors, persistence and factual event correspondence work before detailed visual art. The owner will supervise one or two independent working chats outside the live cycles. This document is a copy-ready engineering prompt and does not claim the new map is installed or running.

## Mission

Build a versioned, extensible Galaxy frontend inside Vabes using an isolated React Flow canvas. The user-facing map must accept existing Vabes projects, agents, executors/lanes, ships, coordination hub, independent displays, event badges and connectors. It must show actual work events and results from the functional adapters; adding a visual module must not start a worker. Support future feature packs from other architects through a typed module manifest and event adapter rather than repeated rewrites of the map engine.

Replace the old cluttered Home map presentation after measured feature and state parity. Preserve projects, queues, active loops, saved layouts, history, disconnect choices, controls, logs, preferences and other unrelated Home functionality. Retire old rendering code only after the new canvas passes isolated tests, integration review, rollback and owner visual acceptance. Do not delete operational data to remove a visual component.

The first deliverable is architectural: ordinary readable nodes and links are acceptable while precise ships, owls, hub skins, speech and comedy remain separate visual modules. The first user-visible slice must still identify source, recipient, state, freshness and failure text without relying on decoration.

## Mandatory current-state and authority check

1. Resolve the actual source root and read its CLAUDE.md, current BOARD.md, .dispatch/START-HERE.en.md, source claims, the canonical owner map and plans/galaxy-refactor/01 through 10. At authoring time the source is D:/project/vabes.app and the current desktop workbench is D:/project/vibes.app; never assume the names are interchangeable.
2. The latest checked START-HERE records FREEZE-HOME and a live primary checkout. This owner instruction authorizes architecture planning, read-only inventory and a new isolated prototype now. Before changing affected Home/map sources or integrating into the served page, obtain the chief architect's documented BOARD release under the current coordination rule. Route this direct owner request to the architect; do not re-ask the owner a routine GO. A fresh release supersedes the dated snapshot.
3. Work in a claimed isolated worktree. The primary checkout is live state. Do not stash/checkout/switch/reset/restore/clean/merge/rebase/pull/cherry-pick there. Keep one active writer per shared source and generated bundle; a second chat should own independent review, fixtures or migration checks. Do not create a loop lane or consume the live Codex/Cursor cycles for this task.
4. No server restart, deploy, publication to main, secret inspection, provider call, paid license, --force, --yolo or permission bypass. Use deterministic fixtures and offline/isolated checks. An npm install/build for the isolated prototype may be performed only there with normal permission checks and recorded package/lock versions; never silently change the live primary dependency set.
5. Owner direction to replace the old view concerns presentation. Back up/export original visual state before migration; do not delete the only copy or rewrite append-only coordination files. If the current source/gate cannot safely be edited, continue with the independent foundation and report the exact integration blocker to the architect, not a repeated owner GO request.

## Stage A — baseline inventory and immutable operational boundary

Inventory current module owners and mount/unmount behavior: app/flow-home.js, app/home-connections.js, app/home-layout.js, app/home-layout-presets.js, app/home-route-geometry.js, app/home-link-anim.js, app/home-sphere.js, app/home-agent-skeleton.js, app/home-assistants.js, app/mascot/theme-motion.js, app/index.html and generated-source build scripts. Identify which files are authored source, generated output, live embed and worktree candidates.

Export representative layout/connection fixtures before mapping. Include eight current presets, disconnected tombstones, manually pinned positions, waypoint bounds, history, legacy sphere:main versus architect:main ambiguity, unknown future node types and an empty graph. Record old persisted format and migration checks; never pass unknown new records through a legacy restore function that discards them. Do not silently convert an architect link into a hub link.

Separate Vabes operational entity IDs and authoritative lifecycle events from React Flow view node/handle/edge IDs. The frontend never issues start/stop/deploy/grant/purchase commands as a side effect of dragging, connecting, deleting or animating. The owner’s other functional chats retain scheduler, model, auth, permissions, quota and executor ownership.

## Stage B — one versioned Galaxy presentation model

Define a schema with graphId, revision, schemaVersion, view mode, node instances, typed ports, edge references, placement, z-order/groups, attachment/seat relationships, saved template/pinned overrides and presentation preferences. Nodes reference actual entity IDs; they do not store a second copy of jobs or secrets. Unknown module types survive import/export with an inert placeholder and original data retained. Visual delete never deletes a project, log or worker.

Initial node types: project, agent/persona, executor/connected lane, ship/platform, hub, display and event badge. A ship may contain seats/actors; a display may be attached or detached. The hub is a presentation of coordination and may show sphere/tree/city/forge/waterfall shells later; the architect remains a distinct agent role. Full-crew, hub-only and hybrid are views over the same factual graph, never alternate operational graphs.

Define a module registry with type/version, display renderer, named input/output port schema, capability requirements, configuration/inspector schema, persistence migration, event-source adapter, disposal and explicit unbound/unsupported fallback. New functional packs from other architects can register presentation modules after their backend adapter supplies real capability and events. An unconnected idea may be placed as a planned/unbound visual node with a clear label; it cannot pretend to run. Do not add an arbitrary code/plugin execution loader to the map.

Port compatibility is based on declared types/directions and confirmed capability/readiness, not color. Keep topology (draft/saved/disabled), readiness (unbound/ready/unsupported/unknown), activity (queued/running/review/blocked/held/cancelled/completed/failed/unknown) and freshness independent. Arrow, icon/text and source accent make the path understandable without color alone.

## Stage C — isolated React Flow canvas

Use the official @xyflow/react package, its required React integration and stylesheet, and custom nodes/handles/edges. Pin versions in the isolated lockfile and record the dependency/license list. The public core is MIT; React Flow Pro is not needed for this slice. Do not generate a separate standalone SaaS or duplicate the server.

Build a narrow React mount boundary in the existing Vabes browser UI, with input props/snapshots from the presentation model and explicit dispose. Make map node/edge React props stable; keep per-frame character movement and particles inside their own renderer/clock so graph state does not rerender on every animation frame. Use named handle IDs, convert visible port sockets to the shared world/viewport coordinate system, and update handle internals when size/position changes. One route object should drive visible edge, hit testing, packets and arrow direction.

First canvas fixture: one project, one existing executor reference, one ship with three seats/actors, one independent hub, one detached display, eight named ports and one directional route. Support pan/zoom/fit, drag, keyboard selection, connect/disconnect/reconnect, group movement, undo of a visual transaction, import/export/reload and an accessible list alternative. Save only visual state through the existing bounded persistence owner or a documented migration adapter, preserving history and disconnected links.

No active provider or current lane should be used as a test fixture. Label synthetic fixture mode on screen and keep it separate from live data. The original map stays usable until the replacement can mount safely and retain saved state.

## Stage D — actual events and connector truth

Agree the event adapter with the functional owner. For each observed producer, record stable event ID, stream/sequence/epoch, task/run/attempt, source/recipient/entity refs, occurredAt/observedAt/receivedAt meanings, capability/freshness and public evidence reference. Deduplicate snapshots, tolerate gaps/out-of-order events, and show unknown/stale when evidence is unavailable.

Minimum factual path for the first live integration: registered project -> observed task -> actual existing executor -> agent/hub/display status -> verified check/result when emitted. The visible edge may be saved while operationally unbound. A pulse or button press is presentation only. A transfer animation cannot establish delivery or acceptance; report.available, transfer.sent, transfer.delivered, transfer.received, review.started/completed, result.recorded/accepted remain separate where producer data supports them.

Expose source/target/selected run/attempt and supplied evidence through the inspector. Keep an actionable reason for waiting or blocked states. A future connector appears when its real service supplies capabilities and events; a visual connector alone never accesses a provider, token, model or customer account. Don't copy logs or private reasoning into the layout document.

## Stage E — migration, replacement and future art

After the React Flow canvas, event adapter and state migration pass the bounded acceptance checks, integrate the new view in Home under the architect release. Preserve an accessible fallback and reversible visual rollback while evaluating it. Only then remove old cluttered map mounts/duplicated render paths and unused generated presentation code with a reviewed file list. Preserve unrelated Home panels, voice/chat, settings, notifications, queues and service controls.

Place the owner's ships, owls, hub skins, engine fire, mechanical ship arm, displays and badges as independent skin/rendering layers over accepted node/port geometry. The motion director subscribes to factual scene requests; it does not own workflow routing. Use plans/galaxy-refactor/09 for 64 future recipes and the first report-transfer exemplar; do not make the entire catalogue a prerequisite for the architecture slice. User design approval is a separate gate from source tests.

Quality profiles include readable static/reduced-motion modes, hidden-page suspension and bounded particles. Hub-only view presents the same tasks/results without animated people. Every animation renderer disposes its textures, timers, subscriptions and listeners on detach.

## Acceptance evidence for the first integration slice

- [ ] A new isolated React Flow view mounts/unmounts repeatedly without handler or resource growth; no running loop is restarted or paused.
- [ ] Current project/executor references and one real read-only task signal are shown with source, recipient, status, freshness and evidence; absent facts remain unknown.
- [ ] Named ports and packet geometry remain attached through drag, pan, zoom, resize, group move, detached display and narrow viewport.
- [ ] A visual edge is distinct from an execution-ready connection, and disconnected tombstones survive save/reload/undo.
- [ ] Full crew, hub-only and hybrid views show the same operational facts and preserve bindings/layout preferences.
- [ ] Legacy sphere/architect records and unknown module types have lossless recovery fixtures; import/export is bounded and versioned.
- [ ] A new inert future module can be registered, placed, saved/reloaded, and labelled unbound without editing graph engine code or starting a worker.
- [ ] Duplicate, out-of-order, failed-attempt, retry, HOLD, cancellation-requested and accepted-result facts remain distinct.
- [ ] Keyboard/touch/list access and reduced motion retain route direction, readable status and controls.
- [ ] Weak-device trial records frame time, loaded assets and available memory metrics; no blanket “zero load” claim.
- [ ] Focused tests and build check pass in the isolated worktree; exact source/build/served status and remaining blockers are reported separately.
- [ ] Owner can compare the new functional canvas with current behavior before old presentation code is retired.

## Two-chat ownership option

Chat A owns foundation/schema, isolated React Flow prototype and the exact claimed frontend files after release. Chat B owns read-only source/event audit, migration fixtures, acceptance tests and review; it does not edit Chat A's files. They share this source document and report file claims to the chief architect. A single chat may execute sequentially if file ownership is simpler. Do not let parallel chats edit app/index.html, generated bundles or coordination state concurrently.

Each handoff reports: goal, worktree/file ownership, completed source behavior, schema/migration changes, tests and measurements, live integration status, source/served parity, explicit unsupported backend facts and the next bounded task. Stop with an exact blocker when a required release is absent; continue independent read-only/isolated work without cycling owner questions.

Official starting references: https://reactflow.dev/learn (installation), https://reactflow.dev/learn/customization/custom-nodes, https://reactflow.dev/learn/customization/handles, https://reactflow.dev/learn/customization/custom-edges, https://reactflow.dev/learn/advanced-use/performance, https://github.com/xyflow/xyflow (MIT).

## Owner addendum 2026-11-03 — voice-directed actions and multiple scenes

The owner requires an architect that can take a direct spoken assignment and complete in-app work across pages without a confirmation for every button. This is a future typed-action layer shared with manual UI commands, not coordinate clicking, and is not implemented by this React Flow slice. Keep stable action IDs, scope, idempotency, authorization source (explicit owner command versus passive triage), audit/result, cancellation and visual undo. A direct owner command may authorize a sequence of in-app actions; passive handoff of a question does not enlarge authority. External payment, access grants, publication, and data operations require an explicit matching owner instruction or standing policy. Do not fake task completion from an animation.

The persistence schema must allow one global scene or several named scenes, each storing project references, layout, view mode, theme, camera and visibility. Duplicate-scene copies presentation only; shared project/runner/task IDs remain canonical, and a clone cannot start a second cycle. A separate automation is created only by an explicit operational command through the backend. Full-crew/hub-only/hybrid are view modes inside a scene. First-slice implementation may defer scene UI, but migration/versioning should not block it. User-facing source: `.business/galaxy/Голосовой архитектор и несколько сцен.md`.
