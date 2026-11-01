# OWL-NAMES-WAKE-WIRE — review

- Reviewed at: 2026-11-01 17:35 Asia/Bangkok (2026-11-01 10:35 UTC; machine clock)
- Candidate: `cursor/OWL-NAMES-WAKE-WIRE`, verified root HEAD `5c4b6abe99d74c1054eda4eeca09f591df6b2594`; claim is released in BOARD.
- Scope: approved Vabes controller call-sign wiring into owl-chat; source only.

## Evidence

- `app/lib/owl-wake-names.mjs` delegates approved aliases to `controllerWakeAliases`, retains legacy owl names, and merges the configured custom name.
- `app/lib/vabes-family-display.mjs` defines the approved RU/EN aliases and filters the ambiguous `Sofa`/`Софа` custom alias.
- `app/owl-chat.js` delegates `wakeNames()` to `VabesOwlWakeNames.buildOwlChatWakeNames`; the exact generated runtime is embedded in `app/index.html` before the owl-chat code.
- Focused tests cover RU/EN aliases, custom names, ambiguous Sofa rejection, source delegation and a mutation guard. READY reports 352/352 tests and a wiring mutation check; not rerun.
- The commit changes `app/index.html`; current embedded `BATCH_UI` and `sidebarSystemMetrics` markers remain. Root source is dirty with unrelated existing changes; nothing was staged. The existing runtime generator was invoked while inspecting its CLI and rewrote its generated file to the candidate source content; that file has no diff against the verified HEAD.

## Decision

SCOPED GO at this SHA for the approved controller wake-name source wiring. This does not complete the broader family identity migration, verify runtime/browser behavior, or establish deployment status. Preserve configured custom names and the single chat/microphone owner.

## Next bounded task for K

After checking exact file claims, implement the W103 display-wing `wing-screen`, `wing-screen-content`, and `accessory` parts in one compatible existing theme with focused source tests. Keep W99/W102 storyboard triggers SOURCE-PENDING until canonical event IDs are verified; preserve existing art and animation names. No generation, runtime restart, or deploy.
