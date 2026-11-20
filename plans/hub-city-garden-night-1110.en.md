# Hub city, garden and bounded night work — 2026-11-10

Status: owner-requested implementation handoff and proposed work-package grouping. This is not a promise to finish every package overnight, a replacement for existing task IDs, or permission to launch extra cycles. The current product map contains 20 modules; the 13 packages below group a useful bounded next step from that map and the latest owner requests.

Canonical workspace: `D:/project/vabes.app`. Preserve existing project IDs, positions, actor identities, current preferences, stopped cycles, STOP/HOLD, quotas and file ownership. Never use the deprecated `vibes.app` spelling as a second workspace.

## Ownership and handoff

- Target implementation chat: **Порядок в космосе и экипаже**, thread `01a1988f-d644-7763-8458-62c89e6b5be7`. The owner explicitly requested delegation; root has dispatched the hub scope.
- The target owns the bounded city/garden visual and interaction slices after announcing exact files and checking current claims. Reuse current hub machinery rather than introducing another animation scheduler.
- Root retains **city voice performance, cadence and associated settings UI** until explicit source release. `CityPreferences.tsx` is shared by the appearance and voice controls: coordinate the exact nonoverlapping edits or request a source release before writing it.
- Architect Plan retains the shared backend/readiness integration and existing shared `app/index.html`/monitor ownership. The hub executor may define and test the adapter contract, but must not independently rewrite project readiness in `app/monitor.mjs` or plan evidence modules.
- Existing passport and capture assignments remain with their current owners. A package listed here is not a duplicate assignment.
- Publishing, runtime restart and live provider/microphone/cycle acceptance remain separate from source completion. Prepare reviewable changes and rollback before any action requiring an owner window.

## Six bounded city/garden slices

### HCG-1 — A garden-specific object inspector

Observed defect: [Inspector.tsx](../hub/source/src/components/Inspector.tsx) lines 151–184 offers building styling without branching on `citySkin`; [CityPreferences.tsx](../hub/source/src/components/CityPreferences.tsx) lines 75–82 only switches the global construction/garden appearance. Clicking a plant therefore exposes city-house customization.

Deliverable: use the object's active appearance when opening its inspector. Construction shows building types and construction options; garden shows species and garden options. Project name, progress, team, navigation and working controls remain the same project record.

Acceptance: changing the global appearance and opening the same project gives the correct controls; species changes do not overwrite a saved building style; switching back restores that building. Missing or older preferences migrate to a documented default without changing other projects. Cover RU/EN, keyboard interaction and narrow layout.

### HCG-2 — Independent garden species

Observed coupling: [ProjectConstruction.tsx](../hub/source/src/components/nodes/ProjectConstruction.tsx) lines 28–30 derives garden presentation from hashed building IDs. This is not a persistent, independently selectable plant identity.

Deliverable: a garden species catalogue and stable per-project preference for **cannabis, tomato, berries, tree and wisdom tree**. Cannabis is a decorative visual skin of the same project-progress metaphor; this task supplies no cultivation instructions. The tree and wisdom-tree silhouettes support larger projects without changing progress arithmetic. Keep building style, species, project scale and completion stage as separate concepts.

Acceptance: each species has a recognizable silhouette at comparable progress; selection survives reload and construction/garden switching; existing records get a stable default; a project rename does not unexpectedly change the plant. The large-project tree is visibly larger while keeping walk routes, labels and controls clear. No fixed equation between project importance and verified completion.

### HCG-3 — Legible growth stages, including 34%

Observed mismatch: [construction.ts](../hub/source/src/layout/construction.ts) lines 3–16 uses stage 02 below 40%; [ProjectGarden.tsx](../hub/source/src/components/nodes/ProjectGarden.tsx) lines 39 and 67 renders that stage as three shoots. The owner expects an established small plant/sapling at 34%, roughly one third through the project.

Deliverable: a garden-specific stage projection and species-specific silhouettes. Suggested visual sequence: prepared bed/seed, sprout, established small plant or sapling, branching/fruiting canopy, mature project. Use the agreed progress source; visual interpolation does not certify the number. At 34%, every species must read as established growth rather than an ambiguous cluster of tiny shoots. A tree may be a small sapling; tomato/berries/cannabis retain their own proportions.

Acceptance: fixture comparisons at 0, threshold boundaries, 34, 50, 75 and 100%; unknown progress has an explicit neutral state rather than 0% or fake growth. Stage changes are monotonic for increasing verified progress, and a real scope/evidence revision can legitimately reduce readiness. Reduced motion removes growth flourish while retaining state. Stage thresholds are a visual design decision, not a claim of linear effort or time remaining.

### HCG-4 — Restrained crane/manipulator for construction

Reuse [groundCrewMotion.ts](../hub/source/src/components/groundCrewMotion.ts) lines 205–217, [groundCrewTools.ts](../hub/source/src/components/groundCrewTools.ts) lines 61–99, and [BuildingActivity.tsx](../hub/source/src/components/nodes/BuildingActivity.tsx) lines 139–169. Existing machinery and event effects are the integration points.

Deliverable: one compact articulated manipulator/crane with a small, readable repertoire: pick up a piece, turn toward the building, place/attach it, retract. Vary phase and orientation per object so adjacent projects do not move as copies. Keep decorative idle movement subtle; active construction choreography follows actual project/agent activity. Do not make a stopped or blocked project appear to be completing work.

Acceptance: no obscured project labels or actor routes; no full-scene constant shake; pause when the hub is hidden or motion is reduced; activity stops or changes truthfully for idle/error/wait states. Compare large and small objects and multiple simultaneous projects. Character, machine and building contact points align.

### HCG-5 — Garden service actions and readable cause/effect

Observed integration gap: [GroundCrew.tsx](../hub/source/src/components/GroundCrew.tsx) lines 476–496 routes garden action feedback through a dropped notice; arrival and completion guards exist around lines 796 and 898. Use these guards rather than treating a click as immediate completed work.

Deliverable: bounded garden equivalents for work: approach the plant, position at an available side, water or inspect it, show a brief plant reaction, then leave. Reuse the existing cloud where useful; a watering mechanism/hydrant or a small water carrier is an option, not a requirement to add every prop at once. Wind/leaf movement, a short watering arc and a gentle canopy response should remain visually quieter than important project events.

Acceptance: action begins after the actor reaches its slot; canceled/replaced work cannot apply a stale completion effect; workers do not all cluster at one edge; inactive characters do not impersonate real executors. At most a controlled amount of simultaneous effects is visible. Plant care does not increase the real project percentage by itself. Fictional chatter, sounds and frequency remain under root's shared audio coordinator and saved user preferences.

### HCG-6 — Readiness evidence contract, owned by Architect Plan

Observed data loss and semantic defects:

- [app/monitor.mjs](../app/monitor.mjs) lines 469–476 projects a numeric readiness value while dropping provenance.
- [plan-standards.mjs](../app/lib/plan-standards.mjs) lines 259–269 can substitute standards/estimate information as verified progress.
- [plan-evidence.mjs](../app/lib/plan-evidence.mjs) lines 292–302 omits slices without evidence from the denominator.
- [adapter/types.ts](../hub/source/src/adapter/types.ts) line 193 and [statusAdapter.ts](../hub/source/src/adapter/statusAdapter.ts) line 493 currently carry a number without sufficient proof state.

Deliverable: agree an additive readiness projection containing value-or-null, basis, scope revision, evidence/check timestamp and unknown coverage; preserve the full planned weighted denominator and distinguish source written, tested, integrated and owner-accepted facts. The hub consumes that projection for its number and growth/construction stage. It does not calculate a competing percentage or turn an animation into evidence.

Acceptance: one accepted slice cannot complete an entire module; absent evidence stays visible; repeated work is not double-counted; scope changes and revoked evidence invalidate stale readiness; all screens use the same backend result. At 34% verified readiness the visual stage is legible, but an unverified legacy 34% must not acquire a verified badge simply by entering the new adapter. Use fake status fixtures first; backend source is coordinated with Architect Plan before integration.

Existing canonical work: W143 / plan-api. The completed parser correction at [BOARD.md](../BOARD.md) line 3763 is useful but does not close the denominator contract. [Current module map](../.business/Карта%20Vabes%20—%20готовность%20модулей%20и%20выпуск%20в%20ноябре.md) line 17 explicitly documents the remaining problem. Do not create a duplicate percentage project under a new ID.

## Thirteen proposed night packages

These are bounded work groupings, not thirteen equally sized jobs, thirteen extra workers, or a claim that all can finish in one night. Preserve original task IDs and current claims. Before beginning, reconcile the latest BOARD state because other chats can finish a package while this document is being read. Packages12–13 were added by the owner during execution; main Chats TTS is already applied and remaining runtime acceptance must not be confused with new implementation.

| # | Package | Current state and bounded next step | Evidence / current responsibility |
|---|---|---|---|
| 1 | Building animation | New owner design request. Implement HCG-4 with existing event/motion facilities, then visual acceptance. | Target hub chat; exact files above. |
| 2 | Garden identities and growth | New owner request. HCG-1/2/3/5: separate inspector, species, visible growth and service actions. | Target hub chat; shared preference edits coordinated with root. |
| 3 | Audited project readiness | Implementation remains incomplete despite the parser fix. HCG-6 refines existing W143 rather than creating a new counter. | [.business/modules/plan-api.md](../.business/modules/plan-api.md):20; [BOARD.md](../BOARD.md):3763; shared backend owner Architect Plan. |
| 4 | Main Chats voice and message actions | Main TTS integration applied to served HTML; 67 focused checks pass. Remaining work is real voice acceptance and review of exact W89/message-action candidates. Do not recreate released source. | [main-chats-tts-1110.en.md](main-chats-tts-1110.en.md); BOARD:3825, 3827, 3829. No monitor restart was needed. |
| 5 | Durable conversation passport | Shared source integration released by its owner and preserved by the TTS patch. Confirm runtime behavior through its existing acceptance route; do not reimplement released source. | [conversation-passport-integration-1110.en.md](conversation-passport-integration-1110.en.md); BOARD:3819. Existing owner retains shared files. |
| 6 | Browser/image capture into chat | Existing bounded implementation is CLAIMED, not proven ready by this audit. Finish and deliver its integration evidence. | BOARD:3810, `CHAT-BROWSER-CAPTURE-1110`. Its proposed integration document was absent from canonical plans and the referenced worktree path during audit; do not cite it as a delivered artifact. |
| 7 | Usage/cost accuracy | Exact-SHA review of G07 candidate `fa4292dd714a4b2491457ac388013003a8803b18`; preserve unknown totals and verified pricing provenance. | BOARD:3706; [.business/modules/token-quality.md](../.business/modules/token-quality.md):13. Earlier NO-GO is not closed by READY alone. |
| 8 | Module workcard and assignment | First bounded slice: remaining scope, dependencies, range, eligibility and assignment preview. Saving must not start a cycle. | [vabes-module-assignment-estimation-1110.en.md](vabes-module-assignment-estimation-1110.en.md); [.business/modules/project-plan.md](../.business/modules/project-plan.md):20. |
| 9 | Source-to-runtime release package | Reconcile reviewed changes with installed build; prepare backup, focused canary and rollback. Reuse completed completion-gate/MCP status source. | [.business/modules/engine-integ.md](../.business/modules/engine-integ.md):20; BOARD:3816, 3818. Real restart/installation needs applicable owner window. |
| 10 | One customer-path acceptance | Prepare selected project → methodology → executor → result → evidence/acceptance and one MCP-client boundary test. Real job/client acceptance remains distinct from fixtures. | [.business/modules/project-onboarding.md](../.business/modules/project-onboarding.md):20; [.business/modules/mcp-connectors.md](../.business/modules/mcp-connectors.md):20. |
| 11 | City voice cadence and performance | New/current owner request, retained by root: make the saved speech-frequency control govern observable, nonoverlapping conversation; balance audibility, quiet periods, responses and event relevance. Investigate actual scheduler/playback before choosing intervals; no invented promise that the slider already produces the desired cadence. | [CityPreferences.tsx](../hub/source/src/components/CityPreferences.tsx):125–129 exposes the frequency control; [cityVoiceBank.ts](../hub/source/src/live/cityVoiceBank.ts) supplies local recordings. Root owns audio performance and associated settings UI until release. |
| 12 | Local system event voice bank | Thirty short factual Russian recordings, quiet cartoon companion direction, deduplicated confirmed-event mapping and no browser fallback. Generation is delegated; runtime integration and owner listening are reported separately. | [system-event-voice-1110.en.md](system-event-voice-1110.en.md); chat Генерация деталей карты owns assets. |
| 13 | Map-targeted playful actions | Replace the target dropdown with action → map target or random target. Recognizable whip/gingerbread tools, a bounded cursor-ribbon flourish, existing actor approach/performance. These actions never control real cycles. | Root and map_play_tools; CrewPopover.tsx and cityPlayTool.ts. |

Packages 1–8 and 11–13 admit bounded source, fixture and review work. Packages 9–10 can be prepared offline; their real runtime, microphone/provider or first-job checks require the applicable authorization and owner availability. Shared-file writers remain serialized even when independent artwork/tests can run in parallel.

The counted total is this proposed grouping only. The [current map](../.business/Карта%20Vabes%20—%20готовность%20модулей%20и%20выпуск%20в%20ноябре.md):15 lists 20 modules, which are not 20 ready overnight jobs. Do not estimate remaining time by dividing progress by elapsed time or treating test counts/READY timestamps as delivery speed.

## Deferred appearance note — record only

The owner wants the light theme a little less white: warmer and/or slightly darker, with comfortable contrast. This is nonurgent future work. **Do not apply a palette change in this slice.** Preserve the current theme while city/garden behavior and voice cadence are addressed; propose swatches and contrast evidence separately when this request is activated.

## Latest owner constraints

Work bubbles describe confirmed software operations, not the decorative service metaphor. A watering action may show a plant reaction while the bubble says review/build/deploy only when the actual event supports it. When exact activity is absent, use a neutral work statement. No planting/watering animation certifies task completion.

The owner approved exactly three future habitat families: City, Garden and Orbit. Orbit is recorded as a later scope, not included in this build or counted as a fourteenth night package. Each hero has an inseparable small personal spacecraft, with no independent vehicle controls/hit target. Project satellites/stations/artificial moons grow from the existing readiness source. Environment-specific catalogues must never display house names for plants or spacecraft. See the user-facing decision record [project habitats](../.business/Миры%20проектов%20—%20Город,%20Сад%20и%20Орбита.md).

## Review and reporting

Delivery update, 2026-11-10 07:20 +07:00: the bounded City/Farm, audio, amenity and map-tool implementation is now installed locally. See [delivery evidence and boundaries](hub-city-garden-delivery-1110.en.md) for the artifact SHA, rollback, 78 focused checks and 21 browser checks. The original package table is an audit/planning snapshot; it does not supersede this delivered state or imply that unrelated packages were executed by this chat.

Use current source line anchors as audit references, not brittle patch coordinates. Re-read files before edits. Cover settings persistence and migration, project isolation, all stage boundaries, cancellation/arrival guards, small/large layouts, several projects, hidden tab, reduced motion, and truthful active/idle/blocked states. Capture a concise before/after view for the appearance changes without starting real work to fabricate animation.

Report task ID, exact source ownership, tests/screenshots, source-ready versus runtime-applied state, remaining issue and next owner. The target chat should report separately which of HCG-1 through HCG-6 it completed and which shared backend portion was handed to Architect Plan. Root reports package 11 independently. No completed source slice is silently requeued as unfinished implementation.
