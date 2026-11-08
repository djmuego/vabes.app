# Interaction roadmap and orchestrator map composition

> **SUPERSEDED 2026-11-03 (chief architect):** React Flow is selected. Implementation input = `11-react-flow-rebuild-handoff.en.md` + `20-stage-a-inventory.en.md` + `21-stage-b-schema.en.md`; the running preview is `D:\project\vabes.app\galaxy-preview\`. Text below about extending the old renderer is history. Review and fix list: `Obsidian/40 Работа/Ревью документации 03.11 — главный архитектор.md`.


Status: proposed frontend capabilities. These are additions to the master brief, not permission to implement a second automation engine. Latest owner request prioritizes useful interaction and reducing one designer's manual workload; marketing and sales claims are outside this analysis.

## Reference comparison

Official documentation checked on 2026-11-02. The applications below are design references, not dependencies to install or claims that Vabes already implements their features.

| Reference | Observed pattern | Proposed Vabes adaptation |
|---|---|---|
| [Node-RED flow structure](https://nodered.org/docs/developing-flows/flow-structure) | Links and reusable subflows reduce repeated wiring | Reusable visual team blocks and explicit portals between project groups; keep backend workflow semantics separate |
| [Node-RED groups](https://nodered.org/docs/user-guide/editor/workspace/groups) | Nodes move/copy as a group; group style can be reused | Group agents/ships/displays, collapse projects, duplicate visual arrangement without starting workers |
| [n8n development data](https://docs.n8n.io/build/work-with-data/pin-and-mock-data.md) | Pinned/mocked inputs support repeatable development without repeated external calls | A clearly labelled local signal-preview/replay mode for artwork and motion; never send fixtures into live tasks |
| [ComfyUI reroute node](https://github.com/Comfy-Org/embedded-docs/blob/main/comfyui_embedded_docs/docs/Reroute/en.md) | Reroute points organize long wires | Visible editable waypoints/bundles and a straighten/restore command using one route service |
| [React Flow subflows](https://reactflow.dev/learn/layouting/sub-flows) | Parent-relative positions support movable groups | Attach displays, badges and crew to containers using stable relative transforms |
| [React Flow accessibility](https://reactflow.dev/learn/advanced-use/accessibility) | Focusable nodes/edges and keyboard operations | Equivalent accessible editing in the existing runtime, including visible focus and text connection alternatives |
| [Rive state machines](https://rive.app/docs/editor/state-machine/state-machine) | Explicit states and transitions organize interactive motion | Reusable action recipes and a pose arbiter, using the established Vabes motion host first |

The recommendation is an inference from these patterns and the inspected Vabes modules: make composition, inspection and recovery easy before increasing the quantity of visual effects. None of these sources proves a particular framework migration is necessary.

## Useful interaction backlog

Priority here orders frontend value, not commercial release dates.

| Priority | Capability | Why it helps a solo creator | Acceptance |
|---|---|---|---|
| First | Scene starter wizard | Pick purpose/team size/theme and get an attractive starting composition | Preview, one application, one undo; no operational side effects |
| First | Quick add at port | Suggest only compatible objects after dragging a connection into empty space | Valid candidates, cancel path and keyboard equivalent |
| First | Snap/align/distribute | Avoid hours of hand positioning | Optional guides, safe spacing, preserve pinned positions |
| First | Groups and reusable visual blocks | Save a successful ship/hub/display/agent arrangement | Clone layout with new instance IDs and explicit unbound executors |
| First | Context inspector | One place for node role, skills, model, skin, ports and state | Source-labelled factual state; changes distinguish saved/draft/applied |
| First | Follow one task | See its causal route rather than every crossing line | Highlight matching task/run/attempt, text trace and clear exit |
| First | Why waiting / why connected | Explain the exact visible state | Actual reason/source/freshness; no invented diagnosis |
| First | Solo/mute visual layers | Focus on projects, routes or one agent without deleting anything | Restore previous view; muting visuals never stops jobs |
| First | Local event preview | Tune art against receive/work/review/error/offline fixtures | Obvious demo banner, no live execution/API mutation |
| Next | Motion audition lab | Compare one action on several skins and profile settings | One shared preview host; missing capabilities reported |
| Next | Asset-pack validator UI | Catch missing pivots/layers/oversized textures before import | Per-file errors and representative contact preview |
| Next | Route tidy/bundle/reroute | Reduce crossing wires and visual clutter | Same semantic endpoints, undo, pinned routes respected |
| Next | Minimap/search/bookmarks | Find objects as the graph grows | Jump to node/task/group with visible focus; optional minimap in compact mode |
| Next | Semantic zoom | Keep overview readable and reveal detail on demand | Distant agents become status/queue summaries without hiding failures |
| Next | Read-only history replay | Inspect what happened in a real run | Timestamped replay watermark, scrub/pause/speed; no job rerun |
| Next | Layout checkpoints/diff | Recover an arrangement and understand generated changes | Visual-only change set, no accidental domain deletion |
| Later | Choreography recipe editor | Compose new scenes from validated motions and props | Timeline phases, partners/sockets and cancel preview; no arbitrary script upload |
| Later | Parametric hub/effect editor | Make many looks from a few masters | Palette/masks/intensity within tested limits, low-power substitute |
| Later | Multiple thematic scenes | Space, office or garden with the same graph | Skin/theme adapter preserves identities, bindings and operational state |

Do not implement every row at once. First combine: one template wizard, one inspector, group/copy/align, real-event trace and local preview. Those remove the most repeated manual work. Motion recipe tooling and thirty-agent spectacle come after an accepted base composition.

## Natural-language orchestrator composition

Owner intent: “I describe a task to the main orchestrator; it chooses suitable specialists and assembles the map.” Frontend requirement: accept an explicit declarative composition proposal from the trusted functional adapter. Natural-language understanding, planning, actual worker creation and permission enforcement remain outside this workstream.

### Composition pipeline

1. The orchestrator describes desired agent instances, their roles/skills/model preferences, module references and graph connections using a versioned schema.
2. The functional service resolves capability/permission/availability and returns actual entity references or explicit planned/unbound placeholders. The map never treats a desired worker as running.
3. The frontend validates a visual graph patch against the current graph revision, known module types, allowed operations, coordinate/size limits and referenced entities. Reject unknown executable fields rather than evaluating arbitrary code.
4. The layout planner applies the chosen template/constraints and finds room without overwriting pinned/manual objects. Preserve the user's selected theme and quiet/quality settings unless the command explicitly changes them.
5. Show a visual diff or apply a reversible patch according to the user's delegated visual-edit preference. Routine visual-only changes need not demand a new owner confirmation every time. Always provide undo, a concise change log and an option to lock regions.
6. Subscribe the new views to the actual supplied bindings. If agent creation fails or is delayed, show planned/unavailable with the exact supplied reason. Never animate “working” just because the node appeared.

### Proposed patch envelope

Fields: schemaVersion, proposalId, source, graphId, baseRevision, correlationId, operations, requiredCapabilities, warnings and entityBindings. Allowed visual operations may include addNode, updatePresentation, moveNode, attachModule, addEdge, updateRoute, groupNodes and selectTemplate. Bound operations/count/serialized size; support atomic validation and a compensating undo snapshot. A stale baseRevision requires rebase or an explicit conflict view, not a blind overwrite.

Idempotency: applying the same proposalId twice must not create duplicates. Deterministic instance IDs or server-resolved IDs support retries. A partially missing backend binding is reported as such. The map can roll back visual changes without undoing an already authorized real operation; the user must see that difference. Deleting a visual preview never deletes a real agent account/project/log.

Operational commands (spawn agent, start/stop lane, grant tool, purchase model, deploy, delete data) are not allowed visual operations. The functional service may offer separately authorized commands. The map can represent their status and expose existing scoped controls, but a composition patch is not a permission bypass.

Example user intent: “Prepare the WebMoon team: implementer, tester and reviewer, using my connected subscriptions; put them around the tree and show results on a separate panel.” The frontend can assemble a tree skin, three agent views, ports, routes and display placement. The adapter must supply actual worker/model bindings. If no tester executor exists, the node says “planned, executor not connected”; no fictional running/test-passed indicators appear.

## Functional interactivity through motion

Prefer motion that explains a state transition: glance toward the source, acknowledgement, receive a task card, point to the relevant project, wait visibly for review, return an artifact, or show a failure location. These reuse a few actions and make the actual workflow clearer. Decorative wrestling or toy antics is a separate opt-in layer and cannot substitute for missing task state.

Efficient building blocks: gaze target, point target, carry/pass prop, turn, short route travel, acknowledge, explain, settle and shared reaction. Parameterize target/direction/tempo instead of drawing left/right/new scene artwork repeatedly. Keep the semantic action independent of skin, world theme and language. Provide a contact/anchor preview in the asset lab so Alex can test a new visual immediately.

## Definition of scope completion

This workstream is complete when the map can compose modular views, reflect actual cycle facts, support the agreed editing/preview interactions, reuse skins/actions, adapt quality settings and consume validated orchestrator patches. The existence of plans, sketches or fixture playback alone does not complete it. Backend gaps remain tracked with a named owner and explicit UI fallback, not disguised as frontend success.


## Scenario and foundation follow-up — 2026-11-03

The owner now prioritizes [event choreography](09-event-choreography-and-scenarios.en.md) before optional humor. The information display must expose the current factual handoff state and referenced report even if a scene is skipped, hidden or still playing.

The later in-app choreography editor remains optional. First evaluate external authoring plus a small local audition/binding panel; current JS motion is not an editable external timeline. [Foundation comparison](10-foundation-and-animation-options.en.md) records ready graph-editor repositories without assuming a migration or adding an execution engine.
