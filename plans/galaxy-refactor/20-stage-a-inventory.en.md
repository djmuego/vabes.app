# Galaxy rebuild — Stage A: baseline inventory and immutable operational boundary

Date: 2026-11-03. Scope: read-only inventory of a staged snapshot of `D:\project\vabes.app` (`/mnt/user-data/uploads/project/vabes.app/`). No source was changed. Every claim cites `file:line` (or `file:function`) that was read. **UNVERIFIED** marks anything that depends on files absent from the snapshot: `app/index.html` (2.7 MB, not staged), `app/home-ship-model.js` (`VabesShipModel`), `home-fleet.js`, `home-energy-pipeline.js`, `VabesHomeDefaultMesh`, `VabesAgentSettings`, `VabesTeamArt`, `app/mascot/*`, `tools/*`.

Note: `app/README.md:2` names the product folder `D:\project\vibes.app`; the task names `D:\project\vabes.app`. Per handoff 11 §Mandatory-1 these are not interchangeable. Confirm which root is authoritative before Stage C.

## 1. Module table

All map modules are classic browser scripts that install a frozen global. None imports another module; they couple through globals and `document` CustomEvents. The served page embeds these sources into `index.html` (01-master "Source embedding", `tools/embed-home-console.mjs`, UNVERIFIED in snapshot).

| File | Responsibility | Public API / global | Mount / dispose | Persistence | Authored / generated | Disposition |
|---|---|---|---|---|---|---|
| `flow-home.js` | Home shell: header, stats, stage, project/executor cards from status, card routes, packets, RAF loop, mounts every other module (L204-229) | `VabesFlowHome.{derive, mount}` (L675); `mount(host,data,options)` returns `{update, destroy}` (L655) | `destroy()` L655-673. Gaps: does not call `mapZoom.destroy()` (mount at L156, absent from L660) → zoom `<style>`/grid leak per remount; two anonymous `vabes-home-fleet-ready` listeners (L219, L228) never removed | Reads `tb6.owlMotion`, `vabes.owl.behavior` (L126-127). No writes | Authored | Keep `derive()` as reference for the read adapter; retire DOM renderer after parity |
| `home-connections.js` | User link store (one target per source), waypoints, tombstones, link templates, drag/click/keyboard connect, object-link SVG render, hit-testing | `VabesHomeConnections` (L1395-1397): `get, getConnection, snapshot, restore, set, disconnect, isDisconnected, setWaypoints, insertWaypoint, moveWaypoint, removeWaypoint, clear, layout, init, linkAppearance, markers, templates, applyTemplate, storageKey, cardEdgePort, svgPortClient, cardConnectionEndpoint, fourPerchesActive, architectRouteMid`, private `_destroy` | Self-loads storage and self-inits at script eval (L1396-1398); singleton. `_destroy` L1338-1357 does not remove the `vabes-home-layout` listener (L1159) or the per-stage `.vfh-object-connections` SVGs (`objectLayers`, L756-765). Document-wide MutationObserver (L1326-1335) | `vabes.home.connections.v1` (L6) | Authored | Keep as legacy store + migration source; retire renderer and hit-testing |
| `home-layout.js` | Positions, scale, hidden, groups, extra lanes, fleet (ships/seats), 20-step undo/redo, editor tools menu, marquee, Delete/Undo keys | `VabesHomeLayout` (L81): `mount, pose, connected, get, seat, craftPose, validateFleet, changeFleet, setScale, setMainGeometry, seatedPose, undo, redo, canUndo, canRedo, beginHistoryBatch, endHistoryBatch, groups, fleet, storageKey, historyStorageKey` | State loads at eval (L3, L6). `mount()` returns `{applyCard, refresh, layoutExtras, editing, organizeControls, destroy}`; `destroy` L79 removes listeners, tools, groups layer, style, wires | `vabes.home.layout.v1`, `vabes.home.history.v1` (L3) | Authored | Keep persistence/history owner until a documented migration adapter replaces it; retire DOM editor |
| `home-layout-presets.js` | 8 arrangement presets + team size 1/3/5/8; computes poses and fleet changes | `VabesMapPresets.{generate, mount, sceneChoices, prepareFlagship, chessFleetPoses, teamSelection, applyCount}` (L369-372) | `mount` returns `{teamSelector, apply, applyCount, refreshTeamCount, destroy}`; `destroy` L359-366 | None of its own; writes via `VabesHomeLayout.changeFleet` and `onApply` | Authored | Port `generate()` as template algorithms; retire mount |
| `home-route-geometry.js` | Pure polyline router that detours an elliptical "well" (sphere) | `VabesRouteGeometry.path(points,{well})` (L82) | Pure | None | Authored | Optional custom-edge path function; else retire |
| `home-link-path.js` | Pure polyline sampling for packets | `VabesHomeLinkPath.{clamp01, copyPoint, samplePolyline, chooseRoutePoints}` (L55) | Pure | None | **Generated** by `tools/build-home-link-path.mjs` (L1); source `app/lib/home-link-path.mjs` (01-master, UNVERIFIED) | Keep source module; do not edit output |
| `home-link-anim.js` | Decorative "social comedy" packets on links; ambient every ~2.2 s; **auto-writes topology** (`ensureSocialMesh`) | `VabesHomeLinkAnim.{mount, storageKey, kinds, kindIds, normalizeKind}` (L419); instance `{send, tick, ensureSocialMesh, kinds, enabled, setEnabled, destroy}` (L388-416) | `destroy` L400-415 | `vabes.home.link-anim.v1` = `'1'|'0'` (L6, L50-56) | Authored | Retire; rebuild as a motion layer that subscribes to facts and never writes topology |
| `home-sphere.js` | Central orb ("Дисплей архитектора", L55), free-owl pool picker, owl drag release, Luna scene hosts, `port()` on orb ellipse | `VabesHomeSphere.mount(stage)` → `{openPicker, fit, port, destroy}` (L286-311) | `destroy` L290-310 complete for its own listeners/observers | None (dispatches `vabes-home-pool`, L149) | Authored; mounts `VabesLunaScene` (generated bundle per 04-audit) | Becomes a hub skin + display; decouple picker |
| `home-agent-skeleton.js` | Frozen action/behavior vocabulary for skins | `VabesAgentSkeleton.{version, actions, social, behaviors, action, socialCycle, skinSafePose, skinOwns, skeletonOwns}` (L37-47) | Pure | None | Authored | Keep (pure registry) |
| `home-assistants.js` | Seven-helper crew renderer, positions, flights, subagent links, eject | `VabesHomeAssistants.{mount, layoutPositions, visibilityStorageKey, buildRoster, officeMetrics, version:5}` (L275) | `mount` → `{layout, notify, tick, reset, setVisible, visible, transitioning, count, mainId, roster, destroy}` (L271). Hard gate `roster.length!==7` (L118) | `vabes.home.assistants.visible.v1` = `'true'|'false'` (L5, L88, L229) | Authored | Skin layer later; retire renderer |
| `home-galaxy.js` | Nebula/stars, sphere HUD, energy-pipeline display ("Входящий поток/Обработка/Ответ отправляется/Доставлено") | `VabesHomeGalaxy.mount(stage,{figure,owl,consoleRig,onProcessed})` → `{layout, pulse, receive, tick, reset, destroy}` (L43) | `destroy` L43 | None | Authored; depends on `VabesEnergyPipeline` (UNVERIFIED) | Retire pipeline text phases (animation-timed); see §4 |
| `home-ships.js` | Ship palette (9 variants), extra crafts (≤16, L17), seat assignment, boarding drag | `VabesHomeShips.{mount, choices}` (L55); instance `{render, select, dropPilot, previewBoarding, boardingTarget, clearBoarding, destroy}` (L53) | `destroy` L53 | Via `VabesHomeLayout.changeFleet` (L14) | Authored | Keep ship data model; retire DOM |
| `home-routing.js` | Presentation route "via" primary heroes (role regex) for card links | `VabesHomeRouting.{infer, read, set, resolve, storageKey}` (L24) | Pure + storage | `vabes.home.routing.v1` = `{[sourceId]: heroId[]}` ≤128 keys, heroIds ⊂ {04-ori,03-ada,05-evi,02-bid} (L3, L6-7, L22) | Authored | Migrate as preference |
| `home-map-actions.js` | Click/contextmenu interception on ships/agents/cards/console → settings panels, crew seats, visits, routing editor | `VabesHomeMapActions.close` (L48) | **Global listeners registered at module eval, never removed** (L48); `<style>` appended at eval (L4). No dispose | None (writes through `changeFleet`, `VabesHomeRouting.set`) | Authored | Retire |
| `home-map-zoom.js` | CSS-transform zoom 0.65–1.8 of stage inside scroll viewport | `VabesHomeMapZoom.{mount, clampMapZoom, roundMapZoom, computeMapZoomScroll, mapZoomTransformStyle, MAP_ZOOM_*}` (L157) | `destroy` L148-153 exists but is not called by flow-home | `vabes.home.map.zoom.v1` = number (L9, L99, L122) | **Generated** by `tools/build-home-map-zoom.mjs` (L1) | Replace by React Flow viewport; migrate preference |
| `project-registry.mjs` | **Server** project/cycle registry (Node fs); not a map module | `createProjectRegistry(...)` → `{status, create, update, remove, importCycle, createCycle, removeCycle, apply}` (L32, L103); `pickProjectFolder`, `cancelProjectFolder` | n/a | JSON file `{version:1, projects[], cycles[], nextLane}` (L34-39), atomic write (L41-45) | Authored | Immutable operational owner; map only reads ids |
| `README.md` | Product notes; documents `/api/*` (L51-52 section "API") | — | — | Mentions `tb6.*` keys for other panels | Authored | Reference |

Mount points in `index.html` (host element, `VabesFlowHome.mount` call, `options.onNavigate/onSettings/onAddProject`, polling loop, listeners for `vabes-home-add-agent`, `vabes-home-notice`, `vabes-data-offline`): **UNVERIFIED — to verify** in the unstaged file.

## 2. Persisted formats (browser localStorage; no server endpoint stores map state)

No map module calls `fetch`, `/api/*`, `EventSource` or `WebSocket` (grep over the 15 staged map scripts (flow-home.js + 14 home-*.js): zero matches).

### 2.1 `vabes.home.layout.v1` (`home-layout.js:3-4`)

```
{ nodes:  { [id]: { x?: 0..1, y?: 0..1, scale: 0.5..1.6, connected: bool, inSphere: bool, hidden: bool } },  // ≤128 entries
  lanes:  int[],                                   // ≤64, extra executor cards "lane:<n>" (L64-65)
  groups: [{ id, title ≤80, members: ("project:"|"provider:"|"lane:")[], collapsed }],  // ≤32
  ships:  <VabesShipModel.validate output>,        // fields seen: main, mainSeats[], extras[{id, variant, pilot, seats[]}] (L23, L45; home-layout-presets.js:161,201-206). Full schema UNVERIFIED
  connections?: <copy of vabes.home.connections.v1 snapshot> }   // mirrored at L32
```
- x/y are fractions of the stage rect (applied as `p.x*width`, L28), not a world unit. Desktop route box 1000×590, mobile 600×1000 (`home-connections.js:349-352`).
- Node keys seen: `project:*`, `provider:<vendor>|<model>`, `lane:<n>`, `hero:<NN-name>`, `ship:*`, `group:<Date.now()>`/`group:projects`/`group:executors` (L41, L71), and aggregate `more:project|more:provider` cards (flow-home.js:45) via `applyCard`.
- Normalization drops any other node field, clamps values, keeps only the first 128 node keys and drops non-card group members (L3-4). Hero scale max 1.45 (L24).
- `connected:false` hides the card's route and suppresses packets (L27; flow-home.js:383, 593); toggled by "Отключить/Подключить к пульту" (L48, L52), which also calls connections `set(...{kind:'auto'})`/`disconnect` (L52).
- `hidden:true` = visual removal by Delete/"Убрать выбранное" (L45, L62, L77); "Вернуть скрытые карточки" restores (L77).
- `inSphere:true` = hero is in the orb pool (home-sphere.js:124-132).
- **Reset** (L52) replaces state with `{nodes:{},lanes:[],groups:[],ships}` — drops the embedded `connections` copy until the next connection event.

### 2.2 `vabes.home.history.v1` (`home-layout.js:3,5-6,12-20`)
`{ past: State[≤20], future: State[≤20] }`, each a full `normalizeState` snapshot including the `connections` copy. Coalescing by key within 500 ms (L14); batches via `begin/endHistoryBatch` (L16-17). Undo/redo call `restoreHistorySnapshot` (L18), which pushes the snapshot's `connections` into `VabesHomeConnections.restore(...,{silent:true})` — so history is the only place where a prior link/tombstone set survives.

### 2.3 `vabes.home.connections.v1` (`home-connections.js:6,148-160`)
```
{ [sourceId]: { target: Target, waypoints: [{id, x:0..1, y:0..1}] }  |  { disconnected: true } }
Target = {kind:'card', cardId} | {kind:'agent', heroId} | {kind:'ship', shipId} | {kind:'architect'} | {kind:'auto'}
```
- Source id grammar (L7-10, L31): `(project|provider|lane):[A-Za-z0-9._:|+/-]{1,128}`, `hero:[A-Za-z0-9._:-]{1,80}`, `ship:[A-Za-z0-9-]{1,64}`, `architect:main`, `sphere:main`; ≤160 chars.
- One outgoing link per source (Map keyed by source). Max 256 records incl. tombstones (L11, `slice(0,256)` L203/L335); max 32 waypoints (L12, L121-133); waypoint ids `wp-<base36 time>-<seq>` (L116-119).
- Card→card cycles and self-links rejected (L135-146, L209, L234-239).
- Legacy input accepted: bare target without wrapper (`raw?.target ? raw : {target: raw}`, L206/L338); target kinds `sphere`/`house` rewritten to `architect` (L37-38).
- **Tombstone** = `{disconnected:true}` per source (L151, L317-322). It blocks silent auto-links (`set(...,{silent:true})` returns `reason:'disconnected'`, L232). It is cleared by any non-silent `set` (L241), by "Авто" in the menu (`set(id,null)`, L1102), by `clear()` (L324-329), and by **`vabes-home-routing` events** (flow-home.js:616 `routingChanged` → `clear(sourceId)`).
- Link templates `direct|elbow|step|bypass-low|bypass-high` only generate waypoints (L62-76, L77-93); the template id is not stored.

### 2.4 Other keys
`vabes.home.routing.v1` (§1), `vabes.home.link-anim.v1`, `vabes.home.assistants.visible.v1`, `vabes.home.map.zoom.v1`; read-only `tb6.owlMotion`, `vabes.owl.behavior`.

### 2.5 The 8 presets (`home-layout-presets.js:7`)
`hierarchy` (Иерархия), `tree` (Ёлочка), `balanced` (Симметрично), `sphere` (Вокруг сферы), `compact` (Компактно), `flagship` (Один флагман), `wings` (Два крыла → `compact` geometry, L259/L309), `chess` (Шахматная → `balanced` formation + `chessFleetPoses`, L32-43). Team counts 1/3/5/8 (L14-22, L118). Trigger: `vabes-home-arrange` event only — "Arrange button removed" (L110, L351-352); team selector change → `applyCount` (L347).
- Application rewrites fleet (`changeFleet`, L241, L252, L271) and node poses (`onApply` → home-layout.js:68, `save()`), inside one history batch (L220-224). Then `VabesHomeDefaultMesh.apply(stage,{forceLayout:true})` runs (L343; module UNVERIFIED — may write connections).
- **The applied preset id is not persisted**: only `stage.dataset.arrangement` (DOM, home-layout.js:68) and `stage.dataset.teamCount` (L213). Template output and later manual edits are indistinguishable in storage.

## 3. `sphere:main` vs `architect:main`

| Where | What happens |
|---|---|
| `home-connections.js:9` | Both ids are valid **source** ids. |
| `home-connections.js:34-38` `normalizeTarget` | Target `{kind:'sphere'}` and `{kind:'house'}` → `{kind:'architect'}`. Runs on load (L339), restore (L207), every `set` (L233). Persist (L148-160) writes the normalized form, so the original kind is erased at the next save. |
| `home-connections.js:378`, `elementForTarget` | `architect` (and the dead `sphere` branch L377) resolves to `.vfh-console,[data-main-figure],.vfh-center>.vfh-figure` = **main ship / console figure**, labelled "Главный корабль" (L749, menu L1079). |
| `home-connections.js:493-559` | Dropping on the sphere surface is ignored (`onSphereSurface`, L527) but the aura and a padded hull box are magnets that return `{kind:'architect'}` (L528, L546-551, L557-559, L571). |
| `home-connections.js:684, 773` `objectSources`/`layout` | Only `architect:main` is registered as an object source (main console). No DOM element is ever registered for `sphere:main`; a stored `sphere:main` link is never painted. |
| `home-connections.js:1201` `armHull` | Clicking the console hit area arms source `architect:main`. |
| `home-connections.js:839-841, 894` | `architect:main → {kind:'architect'}` is a self-"coupled" link rendered with opacity 0, no lamps. |
| `home-link-anim.js:10` | `SOURCE` regex accepts `architect:main` but **not** `sphere:main`. |
| `home-link-anim.js:62, 71, 302` | `elementFor('sphere:main')` → `[data-owl-sphere]`; `resolveTargetId({kind:'sphere'})` → `sphere:main`; `send()` then rejects it (L244-248) — unreachable path (confirms 04-audit). |
| `home-link-anim.js:215-234` `ensureSocialMesh` | **Writes persisted links**: every visible hero without a link and `architect:main` → `{kind:'sphere'}` (hub intent), every project/provider card → `{kind:'architect'}`, all `silent`. After normalization both become `architect`. Runs at mount (L385), when no social pairs exist (L306-308), and on `vabes-home-fleet-ready` (flow-home.js:226). |
| `home-sphere.js:50-56` | The orb is `data-ship-group="main"`, aria "Дисплей архитектора"; clicking it opens the sub-agent picker (L242-245). |
| `home-map-actions.js:36` | Main-ship panel sets `connectorSource='architect:main'` and opens settings of the lead mascot (`01-vabes` default), not of an architect-role agent. |
| `flow-home.js:383, 400, 403` | Card routes handle `sphere` (dead) and `architect` (start from console port). `home-routing.js:9` maps role "architect/planner" to hero `04-ori`, a different concept. |

Conclusion: in storage, `architect` means "main ship/console", and it absorbs (a) user drops on the hub aura, (b) legacy `sphere`/`house` targets, (c) auto-generated hub links from `ensureSocialMesh`. The three cannot be told apart from a current `vabes.home.connections.v1` value. Every `{kind:'sphere'}` branch downstream (L237, L386, L411, L416, L834, L868, L897; flow-home.js:400; home-link-anim.js:198) is dead code.

## 4. Factual data vs decoration

Fact inputs (all via host-supplied snapshots; polling cadence and fetch site in `index.html` **UNVERIFIED**):
- `VabesFlowHome.mount(host, data)` / `update(next)` (flow-home.js:110, 558). `derive()` (L12-62) reads: `data.projects[].{key,name,icon}`, `data.lanes[].{key,project,vendor,model,n,state,role,letter}`, `data.decisions[].{key,project,id,since,n|laneNumber|lane,answered,escalated,what}`, `data.attentionPolicy.{mode,enabled,afterMinutes}`. These match `/api/status` from `monitor.mjs:status()` (L439-490; lane fields L251-261).
- Diff rules in `update()` (L563-576): new unanswered decision id → `question`; lane `n` newly `state==='working'` → `work` on provider and project cards; new `answerKey` → `answer`. First snapshot only sets the baseline (L566, L569, L576). Dedup sets are in-memory (`answersSeen` ≤512).
- `vabes-data-offline` → "НЕТ СВЯЗИ С ПУЛЬТОМ" (L614, L618). `vabes-home-notice` `{n,key,id,what}` (L615; producer UNVERIFIED).
- `home-routing.resolve` and `home-ships`/solar podium read `getData()` lane roles/models (presentation only).
- `home-map-actions.js:39` reads a page global `D` or `VabesHomeData` (defined in `index.html`, UNVERIFIED).

Purely decorative (no producer fact behind it):
- "activity" packets every 3.4 s (2.0 s playful) to any card with `working>0` (flow-home.js:508) — cadence synthesized from a count.
- Social comedy packets every ~2.2 s with replies (home-link-anim.js:289-312, 363-366); packet completion of question/answer fires `vabes-home-link-anim` from `architect:main` (flow-home.js:529).
- Connection edits emit a "Подключение обновлено" packet (flow-home.js:616).
- Galaxy HUD phases incl. "Доставлено" are advanced by animation time in `VabesEnergyPipeline` (home-galaxy.js:41; 09 §Current code caveats). This text currently asserts delivery that no producer confirmed.
- Packet event ids fall back to `node.id|kind|performance.now()` (flow-home.js:599) — not stable across reloads.
- Idle scheduler, owl hops, perches, atom rotors, lamps.

## 5. Immutable operational boundary

Server control surface (`monitor.mjs`): `POST /api/control` (L1020-1024) requires the page token header and a localhost origin; `act()` (L609-660) dispatches `start|stop|restart|fix` via `control()` (L571-590), `project-create/update/delete`, `project-cycle-import/create/remove` (start on `startRequested`, `projectMutation` L608), `cap`, `cap-reset`, `dedupe`, `answer`, `journal`, `open-*`, `logs-*`, `save-*`, `tg-*`, `attention-configure`, `app`, `pult-open`. `POST /api/owl` (L1019).

**Today no staged map file calls `/api/control` or any network API.** Map exits that leave the map and must be checked in `index.html` (UNVERIFIED):
1. `options.onNavigate(...)` from cards/stats/lane cards (flow-home.js:147, 304, 311, 360; home-layout.js:64).
2. `options.onSettings('architect')` (flow-home.js:150), `options.onAddProject()` (L147, L304).
3. `vabes-home-add-agent` `{project}` from "Создать исполнителя…" (home-layout.js:65) — likely leads to `project-cycle-create`, whose `start:true` launches a lane (monitor.mjs:608). Confirm it always requires an explicit confirm.
4. `VabesAgentSettings.open(...)` from map actions/sphere/assistants (home-map-actions.js:17,25,36,37,39; home-sphere.js:167; home-assistants.js:110) — contents UNVERIFIED.
5. `VabesHomeDefaultMesh.apply/applySimple` (home-layout.js:76; presets L343; flow-home.js:225) — UNVERIFIED; may write links.

The new map must never trigger, as a side effect of drag/connect/delete/animate/import/template/undo: any `/api/control` action above; `/api/owl`; project/cycle create/delete; folder picker; log/report/Telegram sends; cap changes; decision answers; provider/model/credential calls. Existing explicit controls stay in their current panels; the map may deep-link to them only.

Wording risk: "Отключить от пульта / Подключить к пульту" (home-layout.js:48, 52) is visual-only but reads as operational.

## 6. Migration risks (what a naive restore drops or corrupts)

1. Legacy restore/load silently skip invalid sources, bad waypoints, cycles and records beyond 256, then **immediately persist** the reduced set (home-connections.js:195-220, 331-347). Layout keeps only 128 nodes and whitelisted fields (home-layout.js:3-4). Export raw localStorage strings before any code touches them.
2. Original `sphere`/`house` target kinds are lost on the first save (§3). Auto-generated hub links are indistinguishable from user links (no origin field).
3. Tombstones are erased by routing changes (flow-home.js:616), "Авто", `clear()`; the connections copy inside layout/history can diverge from `vabes.home.connections.v1` (home-layout.js:32, 52; 18).
4. Card ids are derived display ids, not stable entities: `provider:<vendor>|<model>` changes if a lane's model changes (flow-home.js:10, 17); aggregation into `more:*` depends on viewport (`maxNodes` 8 or 10, L42-47, L445). Positions/links keyed by these ids orphan silently.
5. Coordinates are stage fractions under a non-uniform viewBox (`preserveAspectRatio:none`, 1000×590 vs 600×1000 mobile); positions are not in one world space.
6. Groups drop hero/ship members (home-layout.js:4); preset id and team count are not persisted (§2.5).
7. `home-ships.js:32` auto-unseats occupants whose helper element is absent (roster change) and commits; `home-assistants.js:118` renders only when the roster is exactly 7.
8. Hero id regex differs between modules (`[A-Za-z0-9._:-]{1,80}` in connections L8 vs `[A-Za-z0-9-]{1,64}` in link-anim L8).
9. History snapshots are full copies; importing them through the legacy restore path re-applies the same drops.
10. Unknown future node types have no representation; any non-whitelisted id is dropped by `validSource` (L31).

## 7. Fixtures to export before mapping (read-only capture plan)

Raw JSON of the seven `vabes.home.*` keys, captured before the legacy Home mounts (`ensureSocialMesh` writes links at mount, A§3), from a non-live browser profile; plus synthetic cases: empty graph; each of the 8 presets × team 1/3/5/8; a tombstoned source; pinned node with scale and hidden; link with 32 waypoints; `{kind:'sphere'}` and `{kind:'house'}` raw targets; `sphere:main` source; `architect:main` coupled link; auto-mesh output; a `more:*` key; a 257-record overflow; an unknown id prefix; a history with 20 past entries. Capturing live user storage requires owner/architect approval.
