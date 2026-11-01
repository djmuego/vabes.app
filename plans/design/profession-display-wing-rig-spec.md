# W103 display-wing rig contract

Status: design handoff only. No art, application source, asset generation, runtime wiring or paid service work is included.

## Stable 2D contract

Keep existing `data-part` names and animation names unchanged. Add exactly these SVG groups to each compatible owl theme in `app/mascot/theme-art.js` and the matching public `site/public/assets/owl.svg` when that asset is next edited:

- `wing-screen`: the thin display mounted on the owl's anatomical left wing (viewer right in front view); preserve the normal right wing as the interaction wing.
- `wing-screen-content`: child group clipped to the screen viewport; contains only simple bars, code lines, checkmarks or one status glyph.
- `accessory`: profession insignia group on the chest/head silhouette. Existing anatomy remains visible and independently transformable.

The screen group must be nested beneath `wing-left` so current wing transforms move it with the wing. Content must be nested under `wing-screen`; no duplicate screen parts elsewhere. Keep the viewBox and existing part IDs. Colour comes from the owl identity theme, while state uses semantic green/amber/red only for real status meanings. In idle, screen opacity is exactly 0.18; active gesture peak opacity is 1.00; transition duration is 160 ms ease-out and return duration is 280 ms ease-in-out. Respect `prefers-reduced-motion`: opacity changes immediately and no travel animation.

## Gesture event contract

Gesture names are `tap`, `swipe`, `command`. This document defines visual response and event shape only; it does not authorize MCP execution or change dispatch/security boundaries.

| Gesture | Input acceptance | Screen response | Event payload |
|---|---|---|---|
| `tap` | primary pointer up within 8 CSS px of down, elapsed 0–350 ms | one 160 ms white/gold flash, then return | `{type:'tap', owlId, part:'wing-screen', at}` |
| `swipe` | pointer path >=32 CSS px within 100–600 ms; direction is dominant axis | content moves 12 CSS px in the swipe direction over 160 ms, then returns | `{type:'swipe', owlId, part:'wing-screen', direction:'left'|'right'|'up'|'down', at}` |
| `command` | emitted only by an already-authorized real work event, never inferred from pointer input | one 180 ms identity-colour pulse; signal marker travels 24 CSS px over 240 ms | `{type:'command', owlId, sourceEventId, at}` |

`at` is an ISO timestamp. Every accepted gesture has one stable event ID assigned by the caller; retrying the same event ID must not replay the visual or downstream action. UI feedback is not evidence that a command ran. A real command requires a separate existing permission-checked dispatcher and explicit outcome.

## Main engineer button

Only Vabes may show the small button. Eligibility is a real `ARCHITECT DECISION` or `HANDOFF` event while work is active. Show for at most 2,000 ms, no more than once per rolling 120,000 ms, and never for synthetic/demo events. Activation is a single pointer/keyboard action, flashes gold for 180 ms and emits a visual signal for 240 ms. No action is bound unless a downstream permission-checked handler explicitly supplies one. Hiding/expiry emits no work event. Focus remains visible; Enter/Space activate; Escape dismisses; reduced-motion removes travel while preserving the flash.

## Acceptance scenarios for Cursor

1. All existing theme animation names and existing part nodes remain present; the three new names occur once each in a compatible SVG.
2. Transforming `wing-left` carries the screen; transforming `wing-screen` does not move the normal wing.
3. Tap boundaries at 8 px/350 ms are accepted; 9 px or 351 ms are rejected.
4. Swipe boundaries at 31 px and 601 ms are rejected; 32 px and 100–600 ms are accepted with dominant-axis direction.
5. A duplicate event ID produces one visual response; a new event ID produces one response.
6. Command gesture input alone never invokes dispatch; no MCP/network/provider call is introduced.
7. Button is absent for other owls, idle state, synthetic events, and during its 120,000 ms cooldown.
8. Reduced-motion mode produces no translation/rotation animation; keyboard focus and activation work.
9. SVG snapshot keeps viewBox and all prior `data-part` names; inspect current gold Vabes appearance for overlap before authoring new vector paths.

## Ownership and stop conditions

Cursor may implement SVG/theme/test files after checking the active claim and latest root source. This handoff does not authorize editing shared running shell, syncing assets, launching cycles, installing tools, network calls, permission changes, release, main merge or deploy. Stop if a compatible rig part cannot be mapped without changing an existing animation contract; report the missing mapping and propose a versioned adapter instead.
