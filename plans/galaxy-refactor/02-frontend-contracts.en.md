# Galaxy frontend contracts and interaction specification

Status: proposed interfaces, not deployed schemas. Scope is map frontend. Functional services, scheduling, credentials, jobs, roles and account enforcement belong to the other workstream. Adapt field names at the boundary rather than introducing a duplicate source of truth.

## Four kinds of state

Keep domain facts, editor state, presentation preferences and transient animation state separate. Domain facts include actual project/agent/executor/task/run/event IDs and verified results. Editor state includes positions, group membership, ports, waypoints and attachment relationships. Presentation includes theme, skin, accent, display mode and quality. Transient state includes a packet's progress or a character's temporary pose. Reloading an editor must not replay successful jobs or reconstruct operational facts from an idle animation.

The primary graph stores a stable entity reference, not a DOM selector. Runtime adapters translate validated records into a read model. DOM mounts read that model and register geometry. The event-effect queue listens to semantic transitions after deduplication, not every polling repaint.

### Proposed records

| Record | Minimum semantic fields | Invariant |
|---|---|---|
| Node | schemaVersion, id, kind, entityRef, position, size, presentationRef | Moving or restyling cannot change entityRef |
| Port | id, nodeId, direction, channel, anchor, capacity, compatibleKinds | Anchors are stable across supported skins |
| Edge | id, from node/port, to node/port, channel, waypoints, visualStyle, enabled | Directed visual edge is not a job authorization |
| Attachment | childId, parentId, socketId, localTransform, detachPolicy | A display/badge can be reparented without cloning its data |
| Agent binding | agentId, identityRef, roleTemplateRef, skillRefs, executorRef, modelRef, configRevision | A skin is never a credential or model binding |
| Display binding | displayId, dataSourceRef, viewKind, filters, placement | Changing frames preserves the selected data source |
| Event badge | indicatorId, sourceRef, ruleSetRef, iconPackRef, anchor, priority | Event icons have text alternatives and no operational authority |
| Presentation event | schemaVersion, id, type, source, streamId, sequence, occurredAt, observedAt, receivedAt, projectId, runId, taskId, attemptId, correlationId, evidenceRef, freshness | Timestamps/order scope have explicit producer/adapter semantics; unknown fields stay unknown |

Use opaque IDs and adapter-specific entity references; avoid inferring roles from initials or node coordinates. A group is a visual container, not an account permission group. A hub is a view/routing junction bound to existing coordination facts, not a replacement architect process.

### Graph validation

Validate finite coordinates and bounded sizes, unique IDs/ports, existing endpoints, channel compatibility and bounded collection lengths. Avoid self-loops where meaningless. A UI feedback cycle may be valid; a backend workflow cycle requires the functional service's validation and retry bounds. The frontend must not silently reject all cycles or enable executable cycles on its own. Unknown module types render as safe read-only placeholders with the original data preserved for future compatible versions.

New drafts and examples are local until explicitly saved through a supported interface. Distinguish local layout persistence, saved configuration and successfully applied backend configuration. If the backend cannot accept per-agent skills/model overrides, store a clearly labelled draft and show the missing integration; never display it as active.

## Adding a specialist

1. Open Add → Agent. Choose an existing character or an agent-instance appearance; stable cast identity and agent count are different concepts.
2. Choose a base specialty: architect/product, planning, implementation, engineering, QA, review/security, docs/knowledge, design, SEO/content, sales, research or a custom template. Existing named heroes retain their canonical default specialties; overrides belong to this instance/configuration rather than rewriting the shared story registry.
3. Show skills grouped by purpose, with search, short descriptions and provenance/version. Add or remove skills. Explain requirements and conflicts. A sales template does not silently enable customer outreach, mailing, CRM credentials or purchases.
4. Choose the connected provider/executor and then an actually supported model. Show availability, account/connection alias without secrets, subscription/API distinction when provided, tool support and known limitations. Do not claim “free” from an unknown billing source.
5. Show a summary: role, active skills, model, actual binding, readiness, concurrency facts supplied by the backend and missing requirements. Save configuration without starting work. If applying operational changes is unsupported, label this a draft.
6. Add the node at an unoccupied layout slot. Offer relevant compatible ports and a visual connection preview. Starting work is an existing explicit control, not a side effect of dropping the node.

Template customization must be reversible. Support Duplicate configuration without duplicate process launch; Reset to template with a diff; version pinning; missing skill fallback; imported template review; and role/model compatibility messages. Model choices may vary per agent instance, but aggregate provider limits remain factual and shared where the backend says so. The map does not invent a per-avatar allowance.

## Module catalogue

“Phase” is proposed presentation priority, not backend availability. Existing functionality is reused only after capability detection.

| Module | Map purpose | Suggested presentation priority |
|---|---|---|
| Project / mission | Goal, scope and actual tasks | First slice |
| Team hub | Ingress, routing explanation and team summary | First slice |
| Agent | Identity, specialty, active work and configuration | First slice |
| Executor / model connection | Actual lane/provider/model binding and readiness | First slice |
| Ship / platform | Seats, attachment sockets and visual grouping | First slice |
| Information display | Task, architect reply, progress, result, quality, budget or logs | First slice |
| Event indicator | Independently placed emoji/icon for observed state | First slice |
| Task queue | Waiting vs running and blocked reason | Reuse existing data |
| Skills workshop | Skill catalogue and assigned versions | Frontend editor, integration-dependent |
| Knowledge library | Relevant documents and provenance | Integration-dependent |
| Test laboratory | Actual check outcomes, count and evidence | Integration-dependent |
| Review gate | Pending review, requested changes, acceptance | Integration-dependent |
| Artifact vault | Verified output references and open action | Integration-dependent |
| Resource console | Known usage, limits and machine telemetry | Integration-dependent |
| Connector portal | Tools/MCP/external service connection health | Integration-dependent |
| Scheduler / timer | Existing scheduled work and next due state | Backend-owned capability |
| Conditional router | Explain a supported routing rule | Backend-owned capability |
| Approval console | Scope, architect decision or owner-only action | Existing authorization source only |
| Observatory | Activity traces and causal chain | G13/G18 data-dependent |
| Team memory | Reviewed knowledge and retrieval provenance | Backend-owned memory |
| Handoff station | From/to, context and acknowledged transfer | Existing handoff data |
| Notification beacon | Quiet, grouped actionable notices | Frontend with existing events |
| Template warehouse | Previewable layouts and role packs | Visual templates first |
| Stop control | Current task/lane/project scope and state | Existing scoped control API only |
| Rest / coffee / prop station | Low-priority ambient/social scenes | Later cosmetic library |

A generic module registry defines type, version, display name, icon, capability requirements, port schemas, configuration view, renderer, serializer and lifecycle. Prefer trusted bundled modules. Importing an art or template file cannot execute arbitrary scripts, fetch unapproved remote assets, or request credentials. Extensibility is architectural; a public plugin execution platform is outside this map task.

## Connection and signal grammar

Separate topology, readiness and activity. Topology: absent/draft/saved/disabled. Readiness: unbound/unsupported/ready/unknown. Activity: idle/queued/running/review/blocked/held/cancelled/completed/failed/unknown when the corresponding evidence exists. Freshness (fresh/stale/unknown) is orthogonal: an old completion record remains historically completed, not a live running task. A deliberate HOLD is not a failure and a requested cancellation is not yet a confirmed cancelled attempt. One flat connected=true flag cannot encode these.

The successful attachment sequence is a short port halo, endpoint snap, line activation and a quiet icon/text acknowledgement. If the source/target cannot actually exchange work, the line is still an editable visual link but is labelled not execution-ready. Reconnecting does not replay old completion signals.

Use one world coordinate system and one invertible viewport transform. Each renderable node exposes port geometry in world units. Route generation is cached and invalidated only for affected endpoints/obstacles/waypoints. The same route object serves SVG rendering, hit testing, arrowheads, packets and ship visits. Screen-space CSS-pixel hit tolerances are transformed explicitly. Batch geometry reads before writes; do not call layout measurement for every particle on every frame.

Suggested channel set: work, result, review, knowledge, control and decorative. Distinguish channel from message type and status. Suggested icon types: planning, analysis, coding, test, review, docs, bug, question, limit, offline, result. Source accent identifies project/team; arrow identifies direction; icon identifies kind; short text identifies state. A color-blind or monochrome user should still read the same causal chain.

The hub sequence is: actual ingress accepted by adapter → bounded travelling signal → matching hub pulse → display/badge update from the same event → outbound pulse only if a real routing/assignment event exists. A local attach celebration is a different event type. If a task has no outbound assignment yet, stop at waiting rather than inventing a destination. Multiple sources are aggregated into a small queue/counter; do not queue minutes of stale fireworks.

## Truthful event adapter

Map each observed field/type to a documented display state. Use producer sequence or another validated ordering key; maintain last-seen versions per stream. Deduplicate stable event IDs; avoid replay on reconnect and on polling the same snapshot. Handle gaps/out-of-order delivery, cancellation, failed retry, resumed task and a new attempt distinctly. A run may contain multiple tasks and attempts; a failed attempt must not overwrite a later verified successful attempt.

Define occurredAt as producer event time, observedAt as the adapter's observation time, and receivedAt as frontend receipt time. Retain null with an explicit reason if producer time is unavailable; never fabricate it from browser time. streamId and sequence scope identify the producer's ordered stream; compare sequences only within the same stream/epoch and record reset/gap semantics. Stage A must settle the actual producer mapping. Use a source-specific freshness rule supplied by the backend or documented by the adapter; “30 seconds” is not universal for a model response. Process alive, provider connected, job running, reasoning available and result accepted are different facts. Never manufacture private chain-of-thought; a public status/summary can support an explanatory display without exposing internal reasoning.

Result links and messages render as text/safe content. Strip executable markup from imported annotations and reject unsafe URL schemes. Do not copy whole logs or credential-bearing payloads into layout exports. Event replay fixtures must be clearly isolated and not sent to live jobs.

## Displays and event badges

A display has a data source, view skill and placement. Initial views: current task, last architect message, progress with a defined denominator, pending decision, result summary, checks, resources and log summary. Empty, offline, stale, unsupported and error views are designed states. Move a display from the sphere into a separate panel without changing its source or creating a second agent. Only meaningful transitions use polite announcements; animated text must not spam screen readers.

An event badge is separate from the display and from the hub shell. The user chooses an existing prepared icon pack, source event rules, size, placement and duration. Anchors may be hub center, display corner, ship mast, agent overhead, project card or free canvas. Dragging changes attachment/transform. A screen-space overlay option remains readable while zooming. Label whether it follows map zoom. Unknown events use a neutral icon with text. The same semantic icon catalogue serves every skin.

## Templates, persistence and migration

Extend current hierarchy/tree/balanced/sphere/compact/flagship/wings/chess presets. Store template ID/version and subsequent user edits separately. Preview a template with the current node count before applying; show whether it moves selected objects or replaces a visual arrangement. Default to preserving entities, bindings and manual disconnected edges. Provide one-step undo of template application, skin swap and attachment changes. Import/export includes schema version and rejects invalid/bounded-overflow records without losing the original file.

Keep per-viewport layout overrides where useful, not different operational graphs. No horizontal scroll trap on narrow screens: fit view, stack/collapse groups, use a selected-node inspector and a list alternative. Pan/zoom must not hijack all page scrolling or prevent ordinary touch controls.

Migrate sphere:main and architect:main explicitly: an old ambiguous record may reflect the main assistant or the hub. Preserve a migration backup, record the chosen mapping, and test real fixtures before changing targets. Do not reinterpret every historical architect link as a sphere link by blanket substitution. Unknown data stays recoverable. Detach a display without deleting messages; remove a visual node without deleting its project/logs/jobs. Destructive domain operations do not belong to the canvas delete shortcut.

## Performance controls

Proposed starting budgets, to be benchmarked rather than advertised as guarantees:

| Profile | Frame target | Live presentation |
|---|---|---|
| Minimal | Static or up to 15 FPS when active | SVG/plain hub, no bloom/shadows/socials, short signals or state changes only |
| Balanced | Up to 30 FPS | Bounded packets, lightweight glow, sparse idle motion |
| Beautiful | Up to 60 FPS if sustained | Extra visual layers within measured limits; no extra model jobs |
| Custom | User target | Per-effect switches and safe caps |

Expose FPS target, render scale for raster/3D surfaces, shadows/glow, particle density, simultaneous signals, ambient and social motion, engine effects and optional 3D. Reduced motion can replace travel with endpoint pulses or immediate text updates. Stop ambient frames in hidden tabs and when offscreen, retain the latest meaningful domain state and avoid catching up old decorations. Share GPU/render resources and dispose owned textures/geometries/materials/listeners/observers on detach. Resource limits should degrade decoration first, preserve controls and text, and never silently throttle backend work.

A map telemetry view can report known frontend frame time, scene object count and supported memory metrics. If browser GPU/RAM measurement is unavailable, say unknown. Backend CPU/RAM/job concurrency is a separate feed. Do not present an “80% graphics” slider as a guaranteed percentage of system resources.

## Owner clarification — reusable foundation and connector modules

The working extensible foundation precedes additional skin collections. Existing catalogue has 25 proposed module kinds, with seven first-slice kinds; edges, backgrounds and organizational groups are separate editor constructs. Preserve stable identities while growing one capability-aware library of solo/work/pair actions. Skills, tool/plugin connectors and hub presentations must remain distinct typed concepts. The intended n8n-like composition uses explicit input/output compatibility, prerequisites, readiness and safe module lifecycle; executable integrations belong to the functional workstream. This clarification does not install plugins, create a second runtime or claim all catalogue items implemented.
## Owner extension requirement — future process packs

The current frontend runs as local Node.js server plus modular browser UI; the Galaxy v1 reflects existing Vabes processes. Design a versioned module-type registry with type identity, named typed ports, capability prerequisites, view/configuration schema, event-source adapter, serialization/migration, disposal and explicit unbound fallback. This is a compatibility seam for later process packs, not a second execution engine or an arbitrary third-party code loader.

Future example: a Content Factory visual pack can compose brief -> idea/outline -> article draft -> review/check -> illustration slot -> accepted artifact. It can appear as a collapsed group or expanded nodes with factual state, binding each step to existing or later functional executors. Importing a template does not start work or publish anything; external publication remains an operational action under existing authority. v1 acceptance remains the current-process scenario. Test the registry with one inert sample type and a saved/reloaded unknown-type placeholder to prove extension without implementing the content engine now.

## Choreography contract extension — 2026-11-03

[09](09-event-choreography-and-scenarios.en.md) defines report.available, transfer.sent/delivered/received, review.started/completed, result.recorded/accepted as semantic distinctions to map only when supported by the producer. Browser receivedAt and visual onDeliver callbacks cannot establish recipient acknowledgement. Add actual transfer/artifact revision and participant references to the existing event envelope; do not create a second event protocol.

Full crew, hub-only and hybrid views consume the same factual state. A hidden actor is still the same operational recipient. Presentation scene requests declare channel ownership, priority, expiry/coalescing, capabilities and fallback. Scene completion releases resources only. Unknown milestones remain unknown; cosmetic scripts never issue operational commands.
