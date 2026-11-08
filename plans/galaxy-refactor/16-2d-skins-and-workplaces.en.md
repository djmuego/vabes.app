# Selected 2D skin and workplace contract

Owner decision: 2026-11-03. Status: documented, not implemented/served/accepted animation. This supersedes earlier first-release 2D-versus-3D proposals. First release retains and improves existing JS/SVG 2D motion. No 3D model pipeline or renderer migration, mandatory Rive/Spine runtime or bespoke animation editor is required. Selected React Flow concerns graph editing; existing character motion can remain inside custom visual nodes. Current FREEZE-HOME and file-release gates still apply. Extend W103/W108/W110/W117–W120 rather than a new queue. [Russian counterpart](../../.business/galaxy/2D-скины%20и%20рабочие%20места.md), [desktop/bubble contract](15-desktop-companion-and-brand-language.en.md).

## Source of truth and observed limitations

| Source snapshot, 2026-11-03 | Meaning |
|---|---|
| brand/agents/cartoon-team-v01/art/02-bid.svg:1,12–15 | Existing SVG example uses 320×320 viewBox, named data-part layers, feet and wings. Stable identity remains 02-bid. |
| brand/agents/cartoon-team-v01/cartoon-five.mjs:15–26 | Current parts, geometry overrides and pivots; logical viewBox 320. Reconcile actual hero metadata before artwork production. |
| brand/agents/cartoon-team-v01/build-runtime-art.mjs:4–11 | Reads the registry and SVG masters to generate app/mascot/team-art.js. Generated output is not the editable art master. |
| brand/agents/chibi-team-v01/01-vabes/runtime/rig.json:2–3 | Separate historical 1254×1254 cutout sample; not a universal W110-ready package or replacement coordinate standard. |
| app/mascot/hand-rig.js:6–13 | Fixed shoulder/hip offsets and replacement of wing contents. Improve through skin metadata/contact sockets, preserving accepted motion and original anatomy. |
| app/mascot/team-preference.js:12; widget/VabesWidget.cs:184 | Browser compatibility is finite and native still instantiates OwlAvatar. Arbitrary skins across both surfaces are not already supported. |

Do not edit generated copies, invent universal pivot coordinates or treat a source file's existence as runtime/visual acceptance. Recheck current writers and line references before implementation.

## Stable identity and anatomy adapters

Hero instance identity, personality, voice, role/skills/model/task bindings are independent of skin and optional workplace. Owl is one replaceable skin; dinosaur/alien/frog families are future compatible presentations, not automatically ready assets. Skin SFX may change timbre, not semantic event or voice identity.

Compatible anatomy reuses the motion library through metadata. Different body families share semantic verbs with deliberate adapters: wing reach, hand reach, paw gesture, hover/gaze substitute. Do not force a generic arm replacement onto every animal. Unsupported motion falls back honestly.

Minimum skin metadata proposal: id/version/identity compatibility, source logical size/viewBox, anatomyFamily/capabilities, rest pose, named parts/hierarchy, pivots and transform limits, sockets for hand/wing/feet/seat/gaze/mouth/props, occlusion order/masks, supported actions/fallbacks, mirrored-lettering rules, static/lightweight variant and provenance. Reconcile field names with existing rigs instead of creating a second rig catalogue.

Use separate head/torso, stable shading, ordered occlusion, subtle controlled yaw/gaze and optional authored three-quarter view to suggest depth. Do not promise full back/side turns from one flat illustration. Switching view must preserve contacts and readability.

Keep one pose owner per channel, shared scene clock and prop ownership. Capture a successful baseline scene before rig changes; compare the same actions and skin before/after. Preserve successful motions, fallbacks and cancellation-to-stable-pose. Do not rebuild all art to fix a bounded anatomy offset.

## Persistent hero, optional workplace

Default Add creates a hero presentation with a ready compatible workplace. Galaxy may use a ship; forest may use a branch or thematic transport. The hero remains persistent and can explicitly choose Work without platform, preserving task/identity/voice/bindings.

Platform drag moves attached passengers. Normal dragging never silently detaches a passenger. Explicit «Пересадить» highlights compatible available seats and explains full/occupied/incompatible states. Cancel preserves the previous attachment; commit is one undoable transaction. Revalidate availability at commit; a race or missing seat keeps the previous valid placement. Do not let a purely visual seat claim reserve operational workers.

Hero bubble: task, conversation and hero settings. Platform inspector: seats, size, engines and visual effects. Scaling artwork does not create seat capacity; the pack defines tested sockets/clearance. Theme/platform changes cannot rewrite personality or capability configuration.

Proposed presentation records to reconcile with existing attachment/graph contracts: platformInstanceId/packRef, seatId/compatibility/transform, agentInstanceId attachment, committed attachment revision and original position for undo. Logical work edges retain agent/project endpoints. A platform supplies only the resolved visual socket. Reseating, moving platforms or theme swapping recomputes route geometry without changing edge/task IDs, enabled/disconnected state, direction, route overrides or executor binding. If a previous waypoint needs adjustment, preserve original data and expose the change rather than silently dropping it.

Current data support for persistent placements/reseating is unverified. Label local-only/draft behavior; never simulate a supported backend configuration. Lightweight mode suppresses decoration while retaining actual job facts, waiting/error states, evidence, controls and accessible list.

## First accepted direction: Ada to Evi

Owner accepted this first storyboard direction, not completed implementation. On confirmed submission Ada turns/presents the report. Before recipient acknowledgement the card remains at Evi's ingress, not in her possession. Receipt permits receive/place; review start permits inspection; finding/verdict/acceptance each require their own evidence. Use one restrained eligible sound. If facts race ahead, update state immediately and shorten superseded choreography. Missing rig/hidden/busy participants fall back to the display. Preserve interruption cleanup and the existing semantic distinctions in 09.

## Bounded acceptance slice

1. One accepted working baseline, one workplace, two proportionally different compatible skins, shared small action set and the Ada–Evi handoff.
2. Compare before/after for contact, gaze, occlusion, readable identity and stable recovery; unsupported anatomy uses its declared substitute.
3. Move the platform with passengers; test normal drag, explicit reseating, cancel, occupied/full/incompatible seat, one-step undo and Work without platform.
4. Swap skin/theme/workplace and retain identities, task/edge IDs, disabled links, model/voice settings and factual state. Route endpoints follow resolved sockets.
5. Interrupt by incoming work, hide, manual drag or participant removal; release props/leases and retain actual state. Quiet/reduced-motion/lightweight and keyboard/list paths remain useful.
6. Record source, isolated fixture, served integration and owner visual acceptance separately. No asset generation, actual playback, provider call, build or restart is part of this documentation slice.

## Owner addendum 2026-11-03 — limb quality and movement catalog

The current JS/SVG rig and accepted motions must be retained. Inventory the existing preview/motion registry before authoring new scenes. Introduce per-skin joint/contact metadata for head, torso, shoulders, elbow/wing bends, wrist/grip, hip/leg/foot support, occlusion order, allowed ranges and idle return; avoid the present fixed shoulder/hip offsets in `app/mascot/hand-rig.js` as a universal template. Use semantic action IDs with anatomy adapters and documented fallback where a skin lacks a limb. Do not force animal/hovering bodies into human joints.

Build one versioned movement catalog with atomics, event-driven scenes and optional social scenes separated. Each entry needs supported skins, contact points, event trigger versus demo-only, duration, interruption/disposal, props, voice/sound permission, quality status and regression evidence. Start with gaze, reach/press, transfer/receive, acknowledgement/wait and return on two different anatomies; compare the accepted Ada-to-Evi scene before/after at small and expanded sizes. Keep unaccepted motions in the lab, not automatic Home rotation. User-facing design and sphere-authoring guide: `.business/galaxy/Каркас героев, база движений и новые сферы.md`.
