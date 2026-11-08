# Galaxy map frontend refactor master brief

> **SUPERSEDED 2026-11-03 (chief architect):** React Flow is selected. Implementation input = `11-react-flow-rebuild-handoff.en.md` + `20-stage-a-inventory.en.md` + `21-stage-b-schema.en.md`; the running preview is `D:\project\vabes.app\galaxy-preview\`. Text below about extending the old renderer is history. Review and fix list: `Obsidian/40 Работа/Ревью документации 03.11 — главный архитектор.md`.


Date: 2026-11-02. Status: planning package; implementation is not started by saving this document. Latest owner scope: this workstream owns the Galaxy map frontend only. Another chat owns automation and backend functionality. This scope supersedes the broader automation implementation language in earlier voice brainstorming.

## Mission and product intent

Refactor the existing Vabes Home map into a composable visual orchestration canvas. User-facing name: «Галактика проектов». Keep the product's playful team identity while making the canvas useful, readable, resource-conscious and truthful. A user should select an attractive ready-made layout, add a specialist, choose a supported role/skill/model configuration, connect modules, and immediately understand which visual connections exist and what actual work is occurring.

The map visualizes a virtual IT department and can later visualize other teams, including sales, research and content. It must not implement a second job scheduler, agent runtime, permission system, billing engine, or training system. Provide explicit frontend interfaces for those services and hand off missing backend capabilities to their owner. A glowing edge is never evidence that a job ran.

The target experience is a node editor with the approachability of templates, the connection clarity of n8n, and the character charm of a quiet animated crew. Keep skins, functional identities, workflow topology, screen arrangement and execution authority independent. The product must remain useful in a plain low-motion theme without ships or jokes. The owner's later eight-hero Galaxy composition and role hierarchy are specified in [13](13-eight-agent-operating-model.en.md); the persistent voice and local TTS pilot are in [14](14-voice-identity-and-local-tts-pilot.en.md). These documents do not transfer backend ownership to this frontend workstream.

## Read before editing

Resolve the real checkout and current claims before implementation. At authoring time the inspected source is `D:/project/vabes.app`; this session's writable workspace is `D:/project/vibes.app`. Do not rename either path. Verify source root, served artifact and active writer instead of replacing directory strings globally.

Read `CLAUDE.md`, the canonical map `Obsidian/00 Главное/00 Карта исполнения vNext.md`, the owner registry `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md`, and current BOARD claims. Reuse SHIP-MAP-20261101, SOLAR-ORBIT-20261102, HOME-GRAPH-AURA-20261102 and W94 Home where relevant. Motion/voice extensions belong with W103/W108/W110/W117–W120; audience configuration belongs with W104. Capability configuration relates to G19/G20; factual events to G13; progress/evidence to G18. These references group work, not a declaration that all underlying features are complete.

Resolve the current registry `brand/agents/team-registry-v01.json`, not the historical five-character file. At the second review it is version 2, `vabes-nine-heroes-v1`: six main heroes including Sofa, and reserves Pip, Patch and Adam (`09-adam`). The owner subsequently selected an eight-hero default Galaxy composition: Vabes, Ada, Ori, Evi, Bik, Adam, Pip and Patch. Implement this as a composition setting without deleting Sofa, silently creating a ninth visible baseline hero, or mutating existing identity IDs. BIBLE now consistently says Bik; preserve stable `02-bid`. Read `docs/characters/BIBLE.md`, `plans/owl-team-scenario-bible.en.md`, `plans/w110-rig-contract-for-cursor.en.md`, `plans/owl-age-modes-for-cursor.en.md` and this folder. Preserve names, custom names, references, job IDs and voices. W110 still points at the superseded five-character registry and needs a bounded reference correction before hero production. Registry membership is not proof of renderer support for every hero.

## Existing stack and reusable work

The inspected UI uses vanilla JavaScript, SVG/CSS, embedded Home modules in `app/index.html`, and a local Node server. `package.json` does not establish a React Flow application. There is also a Three.js scene runtime; it is not proof that all character assets are rigged 3D models.

Inspect and evolve these existing owners instead of creating parallel systems:

| Concern | Existing entry points |
|---|---|
| Ships, seats, fleet | `app/home-ship-model.js`, `app/home-ships.js`, `app/home-fleet.js` |
| Layouts and presets | `app/home-layout.js`, `app/home-layout-presets.js`, map zoom/actions modules |
| Connections and route geometry | `app/home-connections.js`, `app/home-route-geometry.js`, `app/home-link-path.js`, `app/home-link-anim.js` |
| Hub appearance and signal effects | `app/home-sphere.js`, `app/home-energy-pipeline.js`, `app/home-galaxy.js` |
| Identity, skin and action abstraction | `app/home-agent-skeleton.js`, `app/home-assistants.js`, `app/home-crew-motion.js` |
| Rig, props and scenes | `app/mascot/hand-rig.js`, `app/mascot/theme-motion.js`, `app/mascot/action-props.js` |
| Existing visual routing | `app/home-routing.js` — a presentation mapping, not a task dispatcher |
| Shared frame ownership | `app/flow-home.js` and the existing motion host |
| Source embedding | `tools/embed-home-console.mjs`; verify current supported checks before use |
| Generated route helper | Author `app/lib/home-link-path.mjs`; `tools/build-home-link-path.mjs` generates `app/home-link-path.js` |
| Embedded scene source | `app/mascot/luna-scene/entry.tsx`, `app/mascot/luna-scene/source/SceneStage.tsx`, `app/mascot/luna-scene/source/frame-driver.ts`, `app/mascot/luna-scene/source/quality-policy.ts`, `app/mascot/luna-scene/source/resource-metrics.ts`; `tools/build-home-luna-scene.mjs` generates the runtime bundle |

The first output must distinguish source presence, isolated test evidence, served runtime verification and owner visual acceptance. Old reports are useful evidence with a date and scope; do not convert them into a fresh end-to-end PASS.

The top-level Home is vanilla JS/SVG, but the embedded scene has React/TSX source and existing quality/lifecycle owners. Do not confuse the root package.json with the full scene build or edit generated bundles as if they were primary sources. Inspect build dependency resolution before invoking scene builds. The current helper renderer expects seven helpers and layout presets expose counts 1/3/5/8; nine canonical identities do not establish nine-actor runtime readiness.

## Current implementation gate

At second review, BOARD and `.dispatch/START-HERE.en.md` record `FREEZE-HOME` (2026-11-02 23:40 +07): affected Home/map/sphere/cyber/display-wing slices require the chief architect's documented release. This package does not lift it. Documentation, inventory and architecture review can proceed; do not queue/start source implementation from these prompts until the applicable release is present. Read fresh state rather than treating this dated snapshot as permanent. No Git state mutation in the primary runtime checkout; implementation uses the existing isolated-worktree process. Specifications may remain untracked and absent in worktrees: read verified absolute spec paths from the real source root, do not invent duplicate plans.

## Required frontend behavior

1. **Independent modules.** Project, agent, executor connection, ship/platform, coordination hub, display, event badge, knowledge/skill/tool module and visual group have stable instance IDs. A ship owns seats and artwork, not the specialist's identity. A hub has ports and visual state; the architect remains an agent role. Sphere, sun, moon, planet, wise tree and other hub looks are interchangeable skins. An information display and event-emoji indicator are separately addable, movable and attachable modules; they can live inside the hub or elsewhere.
2. **Templates before manual arrangement.** Offer previewable presets that adapt to viewport and content. Extend the current eight layouts. Include a minimal pipeline, one flagship, split ships, five primary plus three reserves, three-project team, orbit layout, compact/low-power layout and a future office theme. Changing visual composition does not create projects or start jobs. Preserve manual edits, support undo/redo and safe reset, and keep imported examples explicitly marked as demos.
3. **Specialist editor.** Provide base role templates and allow adding/removing compatible skills. Cover coding, QA, review, design, docs, SEO, sales and custom roles without changing the canonical cast. Distinguish a named character from an agent instance and an executor binding. Per-agent provider/model selection uses the actual capability catalogue supplied by the functional workstream. Show unavailable/not connected/unsupported reasons. Never imply a model is installed or paid for merely because it appears in a template. More than eight agent instances is an extensibility requirement, not permission to spawn thirty processes.
4. **Real cycle correspondence.** Render project → hub ingress → classified event on the display/badge → actual selected specialist/executor → review/result → return path when supported by real events. Keep stable task/run/attempt/event IDs. If only a process heartbeat exists, show liveness; do not infer thinking, coding or successful tests. Missing/stale/disconnected data is visible. A frontend adapter may consume existing events; a new scheduler or fabricated successful backend event is out of scope.
5. **Connections with acknowledgements.** Connection drag shows valid targets, cancellation and incompatible reasons. Saving a visual edge gives a short acknowledgement. Execution readiness has a distinct status from visual attachment. Endpoints reach real ports and particles sample the same route used by the visible path. Reconnect, move, zoom, viewport resize and opening drawers must preserve endpoints. Disconnected overrides stay disconnected until an explicit reconnect.
6. **Color and message grammar.** Each project/team can have a user-selected accent/lightning color. Direction uses arrows/motion; event type uses an icon or pattern; status uses a label and separate token. Never overload one red/green scheme with identity, direction, urgency and success. The hub may briefly tint toward the incoming source, then show the classified signal and send a bounded outbound impulse. Lightning is subtle and optional, not continuous full-screen flashing.
7. **Swappable appearances.** Replace ship, hero skin, hub shell, display frame, badge pack and background independently. Retain node IDs, ports, selections, poses, task bindings, custom names, voice and history. Missing/incompatible art uses a readable fallback and explicit reason rather than a broken actor. Pack assets should not carry executable code.
8. **Motion library.** Reuse the shared rig and action library with capability-aware mappings. A single pose owner arbitrates work, speech, drag, social choreography and ambient idles. Growing action packs work across supported skins; unsupported anatomy uses a deliberate fallback. Two-person scenes reserve both actors, share contact/socket geometry, clean up on cancellation, and never steal a busy agent. Ship engine/hover/docking effects and future project visits use the same scene model.
9. **Speech and behavior settings.** Keep language RU/EN, fictional babble, seriousness/humor, voice volume, quiet hours, learning style and visual intensity independent. Reuse existing line banks and playback contracts; do not generate or purchase audio in this slice. One audible speaker at a time, captions, cooldowns and no startling startup sound. Local pointer activity is not proof of a person's identity or permission to interrupt them.
10. **Audience and expertise.** Extend W104: onboarding may ask for an age band with a skip option; exact date of birth is unnecessary for map behavior. Configure audience, skill level and explanation depth separately. Children get clear staged explanations and gentle scenes; experts can choose concise professional language at any age. User-selected humor remains independent within permitted profiles. Avatar changes and audience selection never grant tool permissions. Backend/account protections remain with their owner.
11. **Game-like graphics controls.** Minimal/Balanced/Beautiful/Custom presets control FPS, resolution/effect density, glow, shadows, packet counts, ambient/social motion, ship effects and optional 3D. Provide estimated effect cost and a reset. Quiet/reduced motion and hidden-tab suspension are supported. Separate display quality from backend job concurrency; map settings must not secretly stop real tasks.
12. **Accessible editing.** Keyboard selection, focusable ports or an equivalent connection list, text alternatives to colors, reduced motion, touch editing, readable text, grouped project collapse, independent drawer/side-menu bounds and a non-spatial list view are part of acceptance. Decorative motion must never obscure controls or become necessary to find a task.

## Frontend delivery stages

| Stage | Result | Acceptance gate |
|---|---|---|
| A — inventory and contracts | Current module/registry/asset map, compatibility matrix, frontend/backend boundary | Every required state is mapped to an actual field/event or marked missing; no invented telemetry |
| B — independent graph model | Stable modules/ports, legacy migration and unified route service | Existing scenes and manual disconnected links round-trip; sphere is not normalized into architect |
| C — usable composer | Module palette, agent editor, display/badge placement, templates, history | Attractive defaults at desktop/mobile, keyboard path, swap/import/edit without job side effects |
| D — real-event presentation | Adapter, truthful statuses, ingress/hub/display/outbound/return effects | Fixture replay, reconnect and duplicate events produce correct bounded behavior; missing backend features are reported |
| E — art and character integration | Validated layered packs, reused motions, coherent ownership | One representative new skin and one new hub pass compatibility; existing skins remain usable |
| F — tuning and release review | Graphics presets, disposal, accessibility and source/served parity | Measured resource report and known limits; owner visual acceptance separate from technical readiness |

Work in reviewable slices. Each slice names exact files, single writer, input contract, tests and rollback. A strong available model should review A/B and difficult choreography design; economical available models can implement bounded slices. Check actual availability and existing subscriptions. Saving this plan does not launch new model work or approve paid services.

## Guardrails and completion

No server restart, deployment, main-branch publication, secret reads, new subscriptions, permission bypass, real provider jobs in tests, arbitrary process killing or destructive data cleanup. Keep the currently working loops and their STOP/HOLD/quota guards unchanged. A graphical Stop module may reflect existing scoped controls; it does not gain authority from its artwork.

Deliver a file inventory, state/adapter mapping, migrated fixtures, test evidence, desktop/mobile captures and performance measurements. Identify exactly what is source-complete, tested, served, and awaiting owner review. Report backend requests separately with example payload, missing capability and fallback. Do not announce the whole virtual IT department as implemented because its visual mock-up is complete.

## References and how to use them

- [n8n workflow concepts](https://docs.n8n.io/build/understand-workflows.md): inspiration for connectable functional nodes, templates and visible executions. Do not copy its branding or assume its engine is installed.
- [React Flow handles](https://reactflow.dev/learn/customization/handles): reference for explicit named connection handles. This is not a mandate to migrate to React.
- [Rive state machines](https://rive.app/docs/editor/state-machine/state-machine): reference for states, transitions and layered motion logic. Reuse the existing runtime first; no purchase or new runtime is authorized here.

Read `02-frontend-contracts.en.md`, `03-motion-assets-audience.en.md`, `04-audit-and-handoff.en.md`, `05-interaction-and-map-composition.en.md` and `06-production-checklists.en.md` as companion specifications. They describe proposed contracts; implementation must reconcile them with the current checkout. In particular, 05 adds the owner's latest request for natural-language orchestrator composition, and 03 defines independently swappable lightning/effect packs.

Second-review companions: [readiness and acceptance](07-readiness-and-acceptance.en.md), [additional analogue review](08-analog-review.en.md). Start with the readiness gate and requirement matrix rather than handing all production prompts to agents as concurrent tasks.

## Latest owner clarification — visual rebuild

The owner explicitly wants to assemble the Galaxy visuals anew, retaining the characters. New ship designs should include distinct engine fire, thrust/glow and convincing hovering/flight behavior. Preserve modular hull/emission/exhaust/occlusion/socket contracts and low-power variants. Do not force old ship artwork back into the composition under a reuse-first rule. Existing tested source behavior may still be reused. Owner-reported new art is not yet a verified imported pack. Frontend scope and the chief-architect implementation gate remain unchanged.
## Owner scope clarification — existing Vabes processes first

The first usable Galaxy slice consumes only already registered Vabes projects, lanes/executors and verified local events. Seed the scene from the real registry/read adapter; visual node insertion or attachment never starts a process. Queue, checks and results may first be display/inspector views of existing data rather than separate executable node engines. Demo fixtures are visibly separate from live state.

The 25-kind catalogue is a future extensibility map, not a launch checklist. No new external plugin, account or connector is required to make v1 useful. Add later integrations only when an existing functional service supplies a validated capability and event source. First acceptance scenario: one real project, observed task, existing executor, actual hub/agent transition, evidence-backed check/result if emitted, and honest waiting/unknown otherwise. Bound effect/event work so the map itself remains lightweight. This amendment narrows any broader examples in this package.

## Owner-approved choreography direction — 2026-11-03

The owner approved documenting event-linked console reactions and report handoffs first, followed by configurable fictional speech, pair/group interaction and opt-in comedy. Use [09](09-event-choreography-and-scenarios.en.md) for 64 proposed scene recipes, receipt/review semantics, three view modes and the accepted-only playback gate.

A ready repository is explicitly requested for research, not yet selected for migration. [10](10-foundation-and-animation-options.en.md) compares React Flow, JointJS core, Rete, Drawflow and LiteGraph, plus animation authoring paths. Keep graph editor, factual adapter and animation authoring decisions separate. One bounded exemplar precedes mass asset or architecture work. Existing source-release rules still apply.


## Selected canvas foundation — 2026-11-03

The owner selected React Flow after reviewing the ready repositories. The implementation target is an isolated React Galaxy canvas integrated into Vabes, with custom visual nodes/edges over the existing versioned Vabes presentation model and actual producer events. Preserve operational authority, identity, layout migration and animation ownership. Complete the bounded compatibility slice and current Home release checks before migration; the choice is documented, not installed or implemented.


## Owner-requested independent React Flow build prompt

The owner asked for a copy-ready prompt for one or two independent working chats, outside the live cycles, with architecture/connectors/factual events before art and eventual replacement of the cluttered legacy map. Use [11](11-react-flow-rebuild-handoff.en.md) as the bounded implementation handoff. Fresh architect release and file claims still govern affected Home source integration; the explicit owner request is sufficient to begin independent inventory, contracts and isolated prototype work without a new routine GO question.

## Owner decisions: desktop, brand, 2D and workplaces — 2026-11-03

Authoritative first-release clarifications: [15 desktop notifications/brand/dialogue](15-desktop-companion-and-brand-language.en.md) and [16 selected 2D skins/workplaces](16-2d-skins-and-workplaces.en.md). Product is Vabes/vabes.app; owl is one replaceable skin. Preserve technical Owl identifiers. Selected React Flow handles the editor; keep existing JS/SVG 2D motion and improve rig metadata. Earlier optional-3D controls and 2D/3D comparisons are future/reference material, not first-release requirements. No required 3D renderer migration or Rive/Spine runtime.

Required behavior change, not completed work: remove automatic desktop attention flyby/wandering and unsolicited report speech. Use stable anchor, one small eligible cue then unread badge, shared presentation/audio ownership, existing 23:00–08:00 quiet schedule and asynchronous policy rechecks. One adaptive hero dialogue bubble supports the same current question through text/buttons/opted-in voice; received/heard/submitted/applied remain distinct. Cosmetic «Кнут»/«Пряник» never invokes functional controls.

Persistent agents are independent of optional workplaces. Default add offers hero plus workplace; moving a platform moves passengers, explicit reseating is undoable, and Work without platform preserves task/identity. Logical edges belong to agent/project; visual sockets can follow the platform. First accepted storyboard direction is Ada to Evi with evidence-gated receipt/review and one restrained eligible sound; it is not implementation acceptance.

The owner's next portal work is visual design of existing sections, not backend changes. [Russian planning addendum](../../.business/galaxy/Оформление%20разделов%20портала.md): move language to Settings, add chat-drawer button by bell, redesign drawer, preserve green success with red branding. Current Home is not asserted migrated. Future mobile control/calls remain roadmap only. FREEZE-HOME and source-release rules still apply; these amendments neither modify runtime nor dispatch work.
