# Foundation repositories and animation authoring options

> **SUPERSEDED 2026-11-03 (chief architect):** React Flow is selected. Implementation input = `11-react-flow-rebuild-handoff.en.md` + `20-stage-a-inventory.en.md` + `21-stage-b-schema.en.md`; the running preview is `D:\project\vabes.app\galaxy-preview\`. Text below about extending the old renderer is history. Review and fix list: `Obsidian/40 Работа/Ревью документации 03.11 — главный архитектор.md`.


Research date: 2026-11-03. Status: source-backed alternatives and proposed selection experiment. No dependency installation, migration, generation, purchase or runtime acceptance. Read with [scenario contract](09-event-choreography-and-scenarios.en.md). This supplements 08's interaction references with actual implementation candidates; it does not supersede the existing runtime by declaration.

## Current stack and decision boundary

The inspected Galaxy is modular vanilla JavaScript with SVG/CSS/DOM, raster assets and a separate React/Three scene. The local server is Node.js. It is not built on n8n, React Flow or a universal animation authoring file. JavaScript pose functions cannot simply be opened as Rive/Spine timelines. A reusable skeleton concept exists, but current per-actor directors/pose writers and fixed helper counts need reconciliation.

Distinguish graph editing (nodes/ports/drag/zoom/selection/grouping/history), factual event adapters, motion rendering and editable art production. A repository can replace the first layer while retaining the other contracts. Neither an attractive demo nor poor existing visual polish establishes that a rewrite is necessary.

## Ready repository shortlist

The official sources below were checked for this comparison. License summaries are dependency-selection facts; record exact versions/licenses/notices of chosen packages before distribution. Paid product features do not become free-core features.

| Candidate | Fit and available foundation | Integration cost / decision |
|---|---|---|
| [React Flow / xyflow](https://github.com/xyflow/xyflow) | MIT. Custom React nodes can contain arbitrary artwork/controls; multiple handles and custom SVG edges support ships, displays and signals. [Nodes](https://reactflow.dev/learn/customization/custom-nodes), [edges](https://reactflow.dev/learn/customization/custom-edges). | Strong primary candidate if an isolated React map view is acceptable. Existing Home is not React Flow: port data/lifecycle/history and build integration explicitly. Animation must not update graph/React state each frame. |
| [JointJS core](https://github.com/clientIO/joint) | Framework-agnostic SVG core, MPL-2.0; ports, embedding/grouping and JSON persistence align with current artwork. [Ports](https://docs.jointjs.com/learn/features/ports/), [groups](https://docs.jointjs.com/learn/features/containers-and-grouping/), [JSON](https://docs.jointjs.com/learn/features/export-import/json/). | Closest SVG/vanilla alternative. Many editor widgets are JointJS+; [CommandManager](https://docs.jointjs.com/learn/features/undo-redo/) uses the Plus package. Preserve/adapt Vabes history rather than assuming it is included. Track covered-file modifications/notices for MPL distribution. |
| [Rete.js](https://github.com/retejs/rete) | Framework-independent core with [Lit renderer](https://retejs.org/docs/guides/renderers/lit/) and customization/plugin seams. [Serialization](https://retejs.org/docs/guides/import-export/) is application-defined. | Credible extensibility alternative, but official [licensing](https://retejs.org/docs/licensing/) excludes commercial use of rete-scopes-plugin and rete-structures under CC-BY-NC-SA-4.0. Do not include these stock nested-group features in commercial Vabes. Most other packages are MIT; audit each package. |
| [Drawflow](https://github.com/jerosoler/Drawflow) | MIT, vanilla, custom HTML, ports, reroutes and JSON import/export. | Simple integration reference; its workspace modules are not nested ship groups. Checked official release/commit evidence stops at 2024; recent maintenance was not established. Additional grouping/history/routing ownership remains. |
| [LiteGraph original](https://github.com/jagenjo/litegraph.js) | MIT Canvas2D node editor with typed slots, custom drawing and graph serialization. | Existing DOM/SVG actors need another integration approach. Its execution engine is unnecessary here. Checked original-upstream evidence is from 2024; adoption elsewhere does not establish current upstream maintenance. |
| [PixiJS](https://github.com/pixijs/pixijs) | MIT 2D renderer for sprites/effects; useful only if measured content benefits. | Not a ready graph editor. Adding Pixi would still leave ports, graph/history/accessibility and cross-layer geometry to implement. Do not choose it as a shortcut to n8n-like editing. |

Recommendation is an engineering inference: retain current runtime as baseline; evaluate React Flow for a replaceable map view and JointJS core when minimum framework change is the constraint. Rete is a secondary option after the actual package/license/feature tradeoff is understood. Do not build five competing prototypes.

Official [React Flow performance guidance](https://reactflow.dev/learn/advanced-use/performance) requires careful rerender control; a library label does not guarantee weak-device performance. Rete has [performance guidance](https://retejs.org/docs/best-practices/performance/) too. Group dragging and scene coordinates must be tested with Vabes content.

## One bounded graph comparison

Use one common fixture: one project, existing executor representation, a ship with three actors, independent hub and detached display, eight ports, one animated route and a saved group. Compare current baseline with one chosen candidate first.

Required actions: drag group, move seat/port, zoom/pan, reconnect/detach, undo as one transaction, export/reload with unknown-type placeholder, show source/recipient/evidence, switch full/hub-only/hybrid and low-motion modes. Demonstrate one new inert module type without editing the graph engine. No fake executor starts.

Measure graph interaction latency, frame-time distribution, resource/disposal behavior, import fidelity and total engineering/owner setup time. Keep actor frame updates outside graph model changes. Candidate-specific graph objects are adapters over a versioned Vabes presentation model; operational identities/events stay with current services. Preserve existing layout/history, disconnected links, manual pins and migration backup.

Stop the experiment if port/socket alignment or lifecycle ownership remains unclear. Report source proof separately from served integration and owner visual acceptance. Existing Home release gates apply before any implementation.

## Animation production options

| Path | Good fit | Cost and limit |
|---|---|---|
| Current layered SVG/JS | Minimal runtime change, responsive gaze/press/hand targets | Visual authoring remains limited; angles and rig conventions need work |
| Rive or Spine | Editable timelines/rigs, reusable skins within compatible anatomy | Prepare/export the rig and integrate a runtime; existing code motions do not import automatically |
| Blender to transparent 2.5D atlases | Toy-like rendered look, shared model/rig/lighting for fixed camera views | Every skin/action/angle adds texture frames; precise directional reaches and mouth controls need variants/overlays |
| Realtime low-poly glTF | Continuous view changes and spatial pose/contact | Rig/material/GPU/resource complexity; low polygon count alone does not establish low load |

Official [Rive bones](https://rive.app/docs/editor/manipulating-shapes/bones) support both vector deformation and raster meshes. [Spine skins](https://esotericsoftware.com/spine-skins) reuse animation through attachments and compatible bones/constraints. These mechanisms do not make arbitrary anatomy interchangeable. Retain editable masters and licensing/export requirements for the chosen editor; no paid choice is authorized by this research.

Blender can supply alpha image renders and a separate 3D export path. [glTF exporter documentation](https://github.com/KhronosGroup/glTF-Blender-IO/blob/main/docs/blender_docs/scene_gltf2.rst) covers skinning and animation; arbitrary Blender simulations/material effects are not all portable. If rendered frames are used, pack trimmed atlases with pivots, duration and socket metadata. A fixed 2.5D clip cannot reach every arbitrary target direction without authored views, overlays or a compatible substitute.

Texture cost is distinct from compressed download size. Using RGBA8, 2048 x 2048 x 4 = 16 MiB before mipmaps, approximately 21.3 MiB with a full chain. This is a sizing calculation, not measured Vabes usage. [Three.js texture memory](https://threejs.org/manual/pages/textures.html). Trim/pack frames, load clips on demand, limit resident packs and measure. An atlas is not automatically lighter than a few SVG transforms.

## AI assistance and anatomy limits

AI can assist with concepts/turnarounds, consistent separated-part references, draft meshes/textures, export scripts, atlas metadata and validators. Human review still checks silhouette, deformation, hand contact and timing. Generated anatomy and baked shadows can conflict with the chosen world or rig.

[Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) supports humanoid bipeds; wings, tails and extreme proportions can fail. [Meshy rigging](https://help.meshy.ai/en/articles/16231707-how-to-create-3d-animation-with-auto-rigging) currently distinguishes humanoid, quadruped and fantasy rigs; its documented library limits mean a fantasy rig is not a complete action bank. [Tripo rig](https://developers.tripo3d.ai/en/docs/animations-rig) and [retarget](https://developers.tripo3d.ai/en/docs/animations-retarget) documentation likewise require checking supported motion families. Do not promise owl report passing or usable speech merely because auto-rigging succeeds.

Maintain anatomy-family rigs with shared semantic actions. A generated statuette is input to a production pipeline, not evidence of automatic reusable interaction. Do not use remote generation or upload owner artwork during this research.

## Exemplar rather than an open-ended animation project

Choose one difficult owl, two cosmetic skins sharing one family rig and no more than two camera views. Use 09's six canonical primitives: gaze/turn, reach/press, present/offer, receive/place, point and acknowledge/settle. Idle/blink and restrained talk are compatible overlays, not a second mandatory clip list. Use one paired report transfer with a stable artifact socket. Compare a polished layered-2D version against one short 3D-rendered candidate only if a usable 3D master is available; count mesh cleanup and retries in creator time.

Ship: separate hull, engine emission/flame and optional mechanical arm. Hover can be a bounded transform; flame can be a small independent atlas or parametric effect. No fluid simulation or rerendering every flame state into every hull/character clip. Keep hub pulse and readable display text separate from shell art.

Test eight shared instances for an early limit, then representative distinct final packs before any device-readiness claim. Include muted/reduced-motion, hidden-page pause, asset unloading and hub-only view. Record hand/console contacts, interruption, authoring time and load/decode/texture/frame cost. Promote realtime 3D only when its flexibility solves a demonstrated limitation.

The owner's low-time goal is served by a reusable source template, a small accepted motion set, capability-aware import checks and optional monthly packs. A full in-app animation editor or a whole-app rewrite is not required to test this decision.

## Decision record

Confirmed: modular map, truthful event choreography, independently swappable art, quiet configurable speech and a scene library with an accepted-only normal-playback gate.

Proposed, not selected: React Flow versus JointJS core for an isolated map view; layered 2D versus rendered 2.5D for the exemplar. Keep a reasoned outcome with prototype evidence, dependency/license inventory and owner art acceptance. No declaration that a new repository already works with Vabes.


## Owner selection — React Flow as the Galaxy canvas

The owner selected React Flow for the Galaxy map canvas in the voice review. Treat this as the chosen frontend editor foundation: embed an isolated React map view inside Vabes, adapt current project/agent/ship/hub/display identities to custom nodes, and preserve factual event adapters and operational controls. React Flow owns canvas interaction, ports, edge editing and viewport behavior; it does not provide the worker runtime, character art, motion recipes or automatic backend connections.

First implementation slice remains one project, one ship, one hub, one detached display, visible ports and one real-data route. Port/route geometry, grouped placement, saved layout/history, hub-only view, event truth and resource measurements are acceptance gates. Resolve the fresh Home source claim and freeze before editing affected app files. The selection does not mean the library was installed or the map migrated.
