# Reusable art, motion, voice and audience contracts

Status: design and engineering handoff. Scope: map frontend and asset integration. Reuse existing action/voice banks before adding media. No generation service, paid runtime, audio synthesis or backend training job is authorized by this document.

## Identity versus appearance versus ability

The second review found registry version 2 with nine canonical heroes: main Vabes, Bik, Ada, Ori, Evi, Sofa; reserve Pip, Patch, Adam. Stable IDs are `01-vabes` through `08-patch` plus `09-adam`; keep `02-bid` even though the display name is Bik. BIBLE now agrees. The earlier five-plus-three composition is a historical template. Current helper/layout code still has fixed counts, so artwork identity readiness and runtime roster readiness must be tested separately. A dinosaur, owl, crow, robot or future skin carries the same identity/voice/role binding. Another agent instance can use a specialty template without mutating this canonical cast.

Separate four libraries: visual packs; semantic motion/actions; dialogue and local audio; skill/role configuration. Do not call a lightning texture a tool permission or an animation clip a professional skill. The UI may call an effect pack a visual preset; the underlying types must remain unambiguous.

## Efficient asset production for one designer

First prove one representative ship, one hub, one display, one indicator and two anatomically different skins with a small motion set. Validate pivots/anchors/occlusion and runtime cost. Then make variants against the approved template. Producing fifty flattened images before the first compatibility test multiplies rework.

Latest owner visual direction: assemble the map afresh from the owner's redesigned visual set, retaining the existing characters. Old hull art is optional, not a required baseline. Reuse working code/contracts and keep old scenes as compatibility fixtures; validate the new supplied assets before claiming integration. Archive each accepted master with its export, manifest and preview. Never modify the only source image destructively. Keep a visible asset readiness table: concept, layered source, export validated, integrated, motion checked, owner accepted.

### Ship and platform pack

Deliver separately: rear hull, floor, front rail/occluder, emissive engine mask, optional exhaust frames, optional shadow and optional decorative lights. Characters, hub, display text and connecting wires are separate renderables. Provide sockets for seats, feet contacts, hub docking, display docking and connection ports. Art can be opaque where the floor should be solid; exterior canvas remains transparent. Empty seats must still look intentional.

Use the runtime's accepted coordinate space rather than inventing an untested universal canvas size. Record viewBox/logical dimensions, each pivot/anchor and a normalized export view if needed. Manifest adapters convert to world units once. Ship scale must preserve seat contact and safe character clearance. Provide an occlusion mask or explicit front/back layers so the floor does not cover a face and feet do not float in front of the rail.

Future actions: engines idle/thrust, gentle hover, takeoff, transit, turn, approach, dock, inspect a project, depart, return and emergency cancel-to-origin. These are short shared action definitions using per-ship engine/pose anchors. Do not draw a new ship image per action. Flight near a project is cosmetic unless a real operational event supplies the reason. The ship cannot move its functional project binding by physically approaching it.

### Team hub pack

The functional object is a coordination hub. Initial shells: neutral sphere, sun, moon, planet and wise tree. Further ideas: crystal prism, luminous seed, mechanical heart, observatory lens, aquarium/terrarium, orbital reactor, miniature library, mountain shrine, floating garden or an office command desk. Select a small coherent launch set before illustrating all variants.

Each shell supplies base artwork, safe-content/display zone, connection socket ring or named ingress/egress sockets, emissive mask, optional foreground mask and a neutral fallback. No baked-in character or permanent screen message. A tree uses branch/root socket adapters; it still exposes the same semantic channels. A user can recolor the shell or choose separate authored variants. Neither changes routing authority.

Prefer a static transparent base plus lightweight overlay effects before a large video or permanently running 3D shader. Define visual responses to attach, receive, classify, send, success, attention, offline and rest. Use the same bounded effect primitives with palette parameters. A texture that depicts constant fire should not imply constant activity.

### Display and event indicator pack

Display frames: minimal panel, holo plate, round inset, instrument strip, floating card and office monitor. Keep text/interactive content outside the bitmap. Export a safe rectangle/polygon for content, text contrast guidance, stretch rules and frame occlusion. Support a plain accessible frame. Size changes keep readable type rather than scaling an entire screenshot.

Indicators are independently addable modules with their own event binding and socket. Use the owner's existing event graphics first: thinking/public processing, planning, coding, testing, review, docs, result, question, blocked, limit and connection. Include neutral unknown/stale. Define icon viewBox, optical center, baseline and a monochrome fallback. Do not assume a “thinking” icon proves access to a model's private reasoning. The public processing state must come from a validated event.

### Connection effect pack

Owner follow-up: connection/lightning styles are independently swappable. Define an effect preset with ID/version, preview, supported channel, route renderer, optional particle sprite, cap/speed/intensity parameters, reduced-motion fallback and palette tokens. Suggested styles: clean cable, soft beam, electrical pulse, dotted courier, comet, ribbon and circuit trace. Reuse route geometry; a lightning silhouette never chooses new endpoints.

Recommended color policy: stable source/project accent, optionally inherited by agent/ship, plus separate semantic status tokens. Keep accent colors consistent across styles. A style swap changes stroke/particle/glow treatment, not meaning. Let the user select a fixed neutral palette if preferred. Do not encode error by overwriting every project color or demand unique saturated colors for thirty agents. Add labels, icons and patterns.

For raster effects, provide compact transparent sprites or short atlases with frame metadata, not a full-screen movie. For procedural paths, provide appearance references and reusable parameters rather than hand-drawing every possible wire length. Bound glow radius and temporal flashing. Visual presets cannot execute scripts or invoke tools.

### Background and world-theme pack

Backgrounds are first-class swappable presentation packs, not part of ship or hub art. Specify ID/version, static preview, layer files, logical dimensions/aspect, screen-fixed versus world-anchored placement, cover/contain/tile behavior, optional parallax depth and motion caps, palette/contrast guidance, attribution/provenance, transfer size, decoded texture estimates and quality variants. The inspector and live text stay readable on every background.

Deliver a static low-power fallback. Parallax follows the shared scene clock and respects reduced motion, offscreen/hidden suspension and saved quality. No per-layer timers, automatic remote asset downloads or silent video autoplay. Space/office/garden themes adapt the same graph and sockets; a background swap cannot move bindings, change graph edges or reset pinned layout. Asset production begins with one tested background, then variants. Graphics limits are measured at decoded/runtime size, not inferred only from compressed file size.

## Motion independent of skin

The current 2D rig and action catalogue are a starting point, not a guarantee that an arbitrary PNG will animate. A compatible skin needs named parts or a skeletal rig, correct hierarchy, pivots, attachment sockets and capability metadata. A single flattened picture supports whole-object motion only; genuine hand/foot acting needs separate parts or a mesh rig.

Maintain one semantic action definition and renderer-specific adapters: 2D cut-out transforms now; rigged 3D animation/retargeting later. Identical joint labels help but do not make 2D keyframes into valid 3D clips. Future 3D requires rest pose, bone axes, scale, constraints, contacts and clip testing. Keep explicit missing-action fallbacks.

Reconcile W110 cut-out names (`head`, `body`, `armL/R`, `handL/R`, `legL/R`, `tail`, `eyelids`, `beakLower`) with current SVG data-part names through a versioned adapter. Do not silently replace original wing artwork with arms for every animal. Capabilities include arms/wings/feet/hover/tail/mouth/expressions; a floating character can hover and use a gaze reaction when foot walking is unavailable.

### Scene recipe

An action defines ID/version, semantic purpose, compatible capabilities, duration range, priority, channel ownership, phases, props/sockets, partner requirements, interruption points, return pose, audio cue refs, accessibility substitute and disposal. Prefer anticipation → action → reaction/settle → return. Variation changes timing, gaze and intensity within bounds; it does not produce random continuous shaking.

The single pose arbiter owns transform channels. Direct manipulation/reduced-motion policy and safe cancellation come first; explicit work/speech/listening cues outrank optional social and ambient motion. Compatible layers can combine (blink with seated work), but two writers must not fight over head/root/wing transforms. A work state is not a license for constant movement.

### Minimum reusable motion set

| Family | Reusable actions | Needed contacts |
|---|---|---|
| Presence | breathe, blink, gaze, subtle weight shift, rest, doze, wake | Feet/seat/root |
| Communication | listen, acknowledge, ask, explain, point, show a panel, quiet celebrate | Gaze target, hand/display |
| Work illustration | plan/map, analyze/radar, type, inspect, test, review, document, repair | Desk/tablet/tool |
| Locomotion | turn, walk/hover, arrive, sit, stand, take off, land, return | Route and destination |
| Emotion | curious, puzzled, relieved, proud, gentle disappointment, support | No work-state implication |
| Social | wave back, offer/receive coffee, pass paper, toss/catch harmless prop, high-five, synchronized reaction | Two actors and prop sockets |
| Optional comedy | exaggerated dodge, toy/confetti puff, friendly rivalry, failed flourish, shared laugh | Controlled stage and safe audience filter |

Build roughly twelve polished primitives first, then compose scenes from them. Existing action counts and previews are not a quality target: owner acceptance and compatibility matter more than adding another hundred IDs. Review the existing reported 118 scenes before duplicating them.

### Pair and group choreography

Reserve participants with a short scene lease. Establish positions, gaze and throw/catch sockets. Use a single scene clock, prepare/ready/act/react/settle phases, and cancel cleanly on incoming work, page hide, manual drag or participant removal. Props have one owner and a bounded lifetime. A toss follows a shared trajectory to the partner's actual target socket; do not hit arbitrary users' controls. Scenes should not obscure important task status.

Start with passing a note, handing coffee, a small catch and one synchronized reaction. Later add harmless toy/confetti slapstick and ship visits. For child/gentle profiles substitute cooperation and surprises without intimidation. Professional mode suppresses disruptive social scenes; playful mode enables them at a sparse frequency. One social scene at a time is a proposed starting cap; tune after observation, not as an excuse to run constantly.

## Voice, captions and fictional speech

Reuse current `data/voice/` and character text packets after inventory. Separate written lines, auditioned recordings and runtime-ready playback. A text manifest with hundreds of lines is not proof of hundreds of usable audio clips. Each line has a stable semantic ID, speaker identity, language, context, audience/tone flags, duration, subtitle, recording provenance and asset readiness.

Give each hero one voice identity across skins. RU/EN and fictional syllable banks can coexist. Let Alex author the voices and word/syllable bank; avoid generating new audio just because a cache is missing. If no audio exists, show text or remain quiet according to the saved setting. Existing Luna-derived conversational services stay behind their current adapter; a hub texture does not become the language model.

One shared playback queue prioritizes user conversation and actionable notices over decorative babble. Add per-line/event deduplication, cooldowns, caption access, interrupt/resume rules, saved volume and quiet hours. Caption text must describe the real event, not fabricate a completed job for a joke. Mouth motion follows actual playback timing/envelope or bounded phoneme metadata where available, closing during silence. A random jaw loop is not lip sync.

Pointer movement may allow a previously deferred low-priority cue after a cooldown if the user opts in; it must not trigger chatter on every move or claim to identify the user. No camera, microphone recording or behavioral profiling is needed for this map feature.

## Audience, learning level and personality

Extend W104 rather than adding another audience subsystem. Proposed editable axes: audience band, experience by topic, explanation depth, professional/playful manner, humor intensity, language, fictional speech, volume and quiet hours. Keep adult novice and expert teenager as valid combinations. “Young” does not mean incapable; “adult” does not mean expert.

Onboarding can ask who is using the product with understandable bands and a skip option. Persist only the minimum profile needed; do not collect exact birth dates merely to tune animation. Existing W104 suggests bands 6–10, 11–17 and adult; the owner's “smallest children” request does not establish an approved under-six product flow. Document that gap for the account/child-experience owner rather than silently promising universal age support.

For a learner: explain terms, show one next step, offer an example, allow an attempt and provide feedback tied to observable work. For an experienced user: concise status, evidence, direct controls, expandable detail. Mentor mode suppresses background chatter without changing the character's name/voice. Offer a manual override for explanation depth; do not infer intellect, mental health or life progress from logs.

UI profile rules are not enforcement for operational access. Keep parent/account authorization and permission gates in their existing owners. No universal legal compliance claim follows from an age-band selector. Any child-facing launch and data policy need their own reviewed product scope. Map tests use synthetic profiles and fictional records, never children's real conversations.

## Designer and engineering acceptance

Each pack passes dimensions/manifest/parts/anchor/asset-size checks, transparency review, small/large preview, dark/light contrast and compatibility with a representative action set. Each action returns to baseline on interruption. No accidental pose reset when skin or layout changes. No listener/resource growth after repeated mount/unmount. Low-power mode retains clear factual status, captions and controls.

Asset production order: inventory → one complete compatible sample → anchors and manifest validation → small action set → two different skins → another hub shell → visual template combinations → only then larger art/motion/voice batches. This order reduces Alex's manual work and avoids paying twice for an incompatible art pipeline.

## Owner clarification — ship-local motion and optional manipulator

Ships may have independent animation sets and an optional small articulated mechanical arm attached to the hull. It is a ship component, not another agent/character/model process. Examples: visually press a console button while the passenger is occupied, pass a prop, point or type in a scene. These animations do not authorize actual tool/control commands.

Define base/segments/joints/end-effector parts, pivots, passenger/console/prop sockets, stowed pose and action capabilities. Reuse the shared clock and scene arbiter; coordinate hull/thrust, passenger and arm channels. Actions: extend, aim, press/offer, retract/stow, cancel and low-power fallback. Preserve contacts and avoid obscuring the passenger/display. Handle no passenger, seat changes, ship swaps and interrupted handoffs. The arm is optional per ship pack; no new autonomous worker or permission boundary is created.
## Owner concept selection — city, lighthouse and forge

The owner likes the city/street hub and explicitly selects a forge/blacksmith station for further design. Lighthouse is a positively received provisional candidate. Reject the transformer cube from the selected collection. Jellyfish is parked at the lowest/later priority only. This is concept direction, not authority to generate paid art or implement during the Home freeze.

City ports sit at the perimeter; paths continue as lit streets toward a central plaza and then the actual destination. Lighthouse uses fixed base/ring ports and a directional lens/beam for a selected real transition, preserving visible topology. Forge uses a task-as-workpiece motif, optional mechanical hammer/arm, bounded sparks and result dispatch. Keep the display independent, actual-event semantics, stable graph endpoints and static/low-power fallbacks.
## Owner selection — energy waterfall

The owner selects the energy-waterfall hub for further design. Fixed ingress ports sit on the upper platform; a bounded signal follows a chosen flow into a central basin, then exits along the actual destination channel. Keep waterfall art, ports, display and event badge independent, with a readable display backing and static/low-power fallback. Decorative flow never fabricates operational progress. This joins the city and forge directions; lighthouse remains provisional, transformer cube rejected and jellyfish last-priority. Documentation only; no generation or implementation triggered.
## Owner clarification — synthesized phrase reuse

Minimize repeated synthesis through a local archive/cache of authorized generated utterances. Use complete verified phrases and a versioned key containing exact/appropriately normalized text, stable voice identity, language, synthesis model/version, relevant delivery settings and audio format. Preserve integrity/provenance metadata and a text/caption fallback. A skin swap does not invalidate the voice cache; a voice/model/settings change must not return mismatched audio. Do not splice arbitrary cached words into unnatural or misleading new speech. This is audio reuse, not model weight learning.

The map frontend may expose known cache/library readiness and playback preferences. Actual synthesis/cache persistence belongs to its existing audio/service owner, with bounded storage/retention and clear failure states; a missing asset cannot trigger a paid call automatically. No API calls or audio generation are performed by this documentation amendment.

## Owner-approved scene expansion — 2026-11-03

Use [09](09-event-choreography-and-scenarios.en.md) as the detailed scenario supplement: 64 reusable recipes for solo, pair, group, work, playful and ship/hub interactions. Begin with factual report transfer and directed console contact, then one optional joke. Group examples describe formations, not new fixed roster counts.

Agent-to-agent fictional/RU/EN language is configured independently from user dialogue. Local activity cues, bounded repeat history, sparse cadence, quiet showcase settings and accepted-only normal playback are specified there. Do not reset cooldowns on skin changes or generate paid audio for missing clips. Authoring choice and 2D/2.5D/realtime-3D tradeoffs are in [10](10-foundation-and-animation-options.en.md).

## Selected first-release override — 2026-11-03

Apply [16: selected 2D skin/workplace contract](16-2d-skins-and-workplaces.en.md) and [15: desktop/dialogue/brand contract](15-desktop-companion-and-brand-language.en.md). Keep existing JS/SVG 2D motion; no 3D model/renderer migration or required Rive/Spine in the first release. Earlier 3D sections describe possible later work only. Use current cartoon SVG parts/pivots and metadata; generated team-art.js is not the source master, and the historical 1254×1254 cutout is not a universal W110-ready pack.

Stable hero identity/voice survives owl, dinosaur, alien or frog skins; themed short SFX can change timbre. Different anatomy families need semantic adapters, not forced limbs. Improve fixed hand-rig offsets from metadata/contact sockets while preserving accepted motions and before/after baselines. Depth comes from head/torso layers, shading, occlusion and controlled yaw; full turns from flat art are not promised.

Default add offers hero plus optional ready workplace; platform movement carries passengers. Explicit reseat/cancel/undo and Work without platform preserve identity/task/edge IDs. Logical endpoints remain agent/project-owned; only visual sockets move. Current source-data support remains unverified. First accepted storyboard direction: Ada to Evi, evidence-gated possession/review/result and one restrained eligible sound. Automatic desktop flyby/wandering is rejected and required to be removed; manual scene recipes cannot reintroduce it through notifications. Documentation is not implementation or visual acceptance.
