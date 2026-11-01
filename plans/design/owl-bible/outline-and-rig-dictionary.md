# OWL Bible — outline and rig dictionary (W103)

Status: production design outline, not finished character art or 3D models. All proportions use one head unit `H`, measured from crown to chin in the neutral front view. Palette values are identity accents; semantic status colours remain separate.

## Shared body and 2D-to-3D rig map

Reference neutral body height is 2.30H from crown to perch plane; maximum width is 2.05H. Head width is 1.72H. Centreline is x=0; perch plane is y=0; positive y points up. Neutral head pitch/yaw/roll are 0 degrees. Keep expressive head rotation within ±6 degrees in normal idle/attention motion; eyes lead gaze and head follows. Do not squash the head or body during flight.

| Rig bone / 2D `data-part` | Pivot and parent | Allowed range |
|---|---|---|
| `root` / SVG root | world origin; parent | translation unrestricted by rig |
| `body` / `torso` | x=0, y=0.75H; child of root | pitch ±8°, roll ±5° |
| `head` / `head` | x=0, y=1.62H; child of body | yaw ±6°, pitch ±6°, roll ±4° |
| `eyelids` / `lid-left`, `lid-right` | each eye centre; child of head | close 0–100%; blink 120 ms close + 160 ms open |
| `pupils` / `gaze-left`, `gaze-right` | each eye centre; child of head | horizontal ±0.12H, vertical ±0.10H |
| `beak` / `beak` | head centre x=0, y=1.04H | open 0–18° |
| `wing-L` / `wing-left` | body x=-0.80H, y=0.78H; 3 segments | shoulder ±28°, elbow ±38°, wrist ±30° |
| `wing-R` / `wing-right` | body x=+0.80H, y=0.78H; 3 segments | shoulder ±28°, elbow ±38°, wrist ±30° |
| `display-panel` / `wing-screen` | child of `wing-L`; offset 0.30H from shoulder | local rotation ±8°; panel size 0.56H × 0.32H |
| `display-content` / `wing-screen-content` | child of display-panel | clip to panel; translate ±0.10H |
| `tail` / `tail` | body x=0, y=0.27H | pitch ±18° |
| `feet-L` / `feet-left` | body x=-0.34H, y=0.13H | leg swing ±16°, toe curl 0–12° |
| `feet-R` / `feet-right` | body x=+0.34H, y=0.13H | leg swing ±16°, toe curl 0–12° |
| `accessory` / `accessory` | child of owning silhouette part | follow parent; no independent locomotion |

Use anatomical L/R consistently; front-view left is viewer right. Each 2D group maps to one 3D bone/control. Existing names remain stable. Any additional mechanical joints are implementation internals and do not replace this public map.

## Character sheet outline (each approved owl)

Create front, 3/4, side and back turnarounds on one sheet, aligned to the same ground line, at 0°, 45°, 90° and 180°. Each view includes a 1H ruler, labelled centreline, silhouette, wing-screen placement and accessory callouts. Body proportions above are the shared base; per-character accessories may extend the silhouette by at most 0.18H. No other silhouette scaling is permitted without a reviewed revision.

| Character | Identity palette / accent | Accessories and fixed distinctions |
|---|---|---|
| Vabes | warm gold; chest compass/blueprint mark | main architect; keep existing gold owl as the reference silhouette |
| Ada | amber; headset and two status LEDs | developer/DevOps; LEDs reflect real state only |
| Evi | violet/indigo; monocle lens and shield glint | reviewer/security; no shield icon implying a security pass without evidence |
| Bytey | mint and white; chest stopwatch | QA/on-call; quick eye poses, no alarm without an actual alert |
| Sofa | parchment and indigo; round glasses, quill-like ear tufts | docs/knowledge; calm posture, paper-like screen glyphs |

These are design labels; confirm current installed SVG themes and identity IDs before drawing. Do not reassign stable IDs, voices, jobs, customer aliases or existing outputs.

## Expression library: 8 named atelier moods

All face poses use the shared rig and remain readable at 96×96 CSS px. Eye direction change is at most 0.12H per axis; head change stays inside the ±6° normal-motion envelope.

1. `attentive`: pupils toward current real focus; lids 12% closed; 220 ms settle.
2. `explaining`: pupils forward; beak 0–12° in 160 ms speech beats; brow asymmetry <=4°.
3. `curious`: one brow lifts 6°; head roll +3° over 240 ms.
4. `thinking`: pupils up-left 0.08H; lids 20%; hold 700–1,400 ms, then return.
5. `working`: pupils on wing screen; screen 1.00 opacity only during real active work; idle 0.18.
6. `concerned`: lids 28%; head pitch -3° over 260 ms; reserve semantic amber/red only when a real state warrants it.
7. `delighted`: lids 8%; pupils centered; two body bobs of 0.025H, each 140 ms, only for a real success event.
8. `sleeping`: lids 100%; head pitch -4° over 500 ms; wake over 700 ms after a real wake trigger or user input.

No continuous random mood changes. An expression changes only on an explicit interaction or state event and returns to neutral within the stated hold/transition.

## Pose library and timing

- `perch`: neutral base, both feet planted; enter 320 ms, exit 260 ms.
- `tap-display`: wing reaches panel in 180 ms, contact 80 ms, retract 220 ms; one `tap` event.
- `swipe-display`: reach 180 ms, traverse 160 ms, retract 220 ms; displacement 0.10H; one directional event.
- `command-signal`: show approved engineer control for 2,000 ms max; press 120 ms, gold pulse 180 ms, signal travel 240 ms; event gate/cooldown per rig contract.
- `fly`: crouch 120 ms, take-off 180 ms; flap cycle 360 ms (down 120 ms, up 240 ms), body lift <=0.12H; no head/body squash.
- `land-flare`: descend 180 ms, feet extend 100 ms before contact, body settle 220 ms, tail damp 180 ms.
- `argue`: turn attention 220 ms, one wing gesture 260 ms, return 300 ms; no collision/contact between characters.
- `high-five`: approach only when both are explicit participants; arms meet at 0.12H gap, no forced body overlap; contact 100 ms, separate 220 ms.
- `sleep`: lids close 300 ms, body sway ±1° over a 2,400 ms cycle, motion stops under reduced-motion preference.

Reduced-motion disables translation, rotation loops and bobbing; preserve static state, focus and immediate opacity changes. Never play sound or synthesize speech from a pose transition.

## Storyboard inventory

Storyboard pages are reserved for W99 scenes 01–16 and W102 matrix rows. Each frame record must contain: `sceneId`, `frameIndex`, `durationMs`, `characterIds`, pose/expression IDs, camera angle, screen content state, trigger event ID, expected visible result, and reduced-motion equivalent. Frame durations must be integer milliseconds; scene total is the sum of frames. No storyboard may invent a BOARD or runtime event: use the real trigger IDs from the current W99/W102 canonical specs when those specs are available. Until those sources are checked, label the corresponding storyboard rows `SOURCE-PENDING` and do not fill them with invented choreography.

## Cursor build gates

1. Verify theme IDs and all existing `data-part` / animation names in `app/mascot/theme-art.js` and `site/public/assets/owl.svg` before editing.
2. Build the display-wing groups first in one existing theme, with no new character art; preserve all prior DOM parts and reduced-motion behavior.
3. Add tests for the rig mapping, boundaries, timings, duplicate event IDs and no-dispatch visual-only behavior from the companion display-wing contract.
4. Only after review of the one-theme test, apply the same contract to other compatible themes and separately design Bytey/Sofa themes.
5. W99/W102 storyboards remain blocked until canonical source trigger IDs and row definitions are inspected.

This is a planning handoff. It does not authorize concept-art generation, paid 3D jobs, asset sync, runtime restart, main merge, release or deployment.
