# Frontend audit and bounded remediation prompt

> **SUPERSEDED 2026-11-03 (chief architect):** React Flow is selected. Implementation input = `11-react-flow-rebuild-handoff.en.md` + `20-stage-a-inventory.en.md` + `21-stage-b-schema.en.md`; the running preview is `D:\project\vabes.app\galaxy-preview\`. Text below about extending the old renderer is history. Review and fix list: `Obsidian/40 Работа/Ревью документации 03.11 — главный архитектор.md`.


Date: 2026-11-02. This is a separate audit workstream within the existing Galaxy map refactor, not a new repository or autonomous worker. Source findings below were inspected during planning. They require reconciliation with the current checkout before editing because active lanes may change files. No application behavior was changed by this package.

## Confirmed source findings and their limits

| Finding | Inspected evidence | Consequence and bounded remedy |
|---|---|---|
| Hub/architect alias | `home-connections.js`, `normalizeTarget`: sphere/house become architect, including save/load/restore paths | Independent hub skin/position needs a distinct semantic endpoint. Design typed migration with legacy fixtures; do not globally replace every architect target |
| Hero ID validation differs | Connections accepts dots/underscores/colons and a different length bound than link animation | One typed ID/port resolver must validate both; current numeric-hyphen hero IDs do not alone expose every allowed mismatch |
| Unreachable sphere cases | `home-link-anim.js` SOURCE pattern excludes sphere:main while elementFor/target handling include it | Some sphere packet branches cannot pass the common ID validation. Fix via shared typed identity/port resolver and route tests, not another local whitelist |
| Presentation routing is not execution routing | `home-routing.js` resolves lane roles and localStorage overrides | Frontend may show a role route; it must not claim a task assignment without a backend event. File an adapter request to functional owner |
| Asset/identity references drift | Current registry version 2 has nine, historical approved file has five and marks itself superseded; W110 still points to historical file | Use current registry and explicit aliases. Preserve old jobs/custom names and existing W110 batch scope; additional Adam production is separately scoped |
| Earlier display-name finding resolved upstream | Second review: registry version 2 and BIBLE edition 02.11 both use Bik, stable 02-bid | Do not reopen the old rename issue. Preserve the stable ID and record source snapshot |
| Roster/renderer support differ | Registry now has nine; home-assistants.js has a seven-helper length gate; presets expose 1/3/5/8 | Validate configurable composition and fallback without dropping Adam or assuming nine-actor support |
| Source and served artifacts differ in structure | Home source modules are embedded into index through the build tool | An edited module alone may not affect served UI. Verify source/embedded parity and preserve unrelated root UI patches |
| Release identity needs reconciliation | Inspected package.json says 7.2.1; prior live observation said 7.3.1 | Record build/source identity at validation. This is evidence of a reporting mismatch, not proof every runtime module is stale |
| Existing rig has anatomy assumptions | hand-rig.js builds limbs and replaces wing groups; motion owners also touch transforms | New skins need explicit capability adapters and one pose arbiter. Generic retargeting is not already solved |
| Layout/hub assumptions remain global | sphere:main/main group, fixed variant seats and selectors | Instance-safe IDs, per-node mount/disposal and socket registry needed before many hubs/ships |
| Existing history has bounds and owners | home-layout.js owns 20-step history; connections owns 256 links/32 waypoints and disconnected tombstones | Extend these owners, preserve batching and tombstones. Do not add another unbounded history |
| Unknown records are not safe through legacy restore | home-connections.js restore normalizes/drops invalid records and persists | New schema import needs a preservation boundary before legacy restore; preserve the original and report unsupported entries |
| Source owners differ from generated output | home-link-path.js and home-luna-scene-runtime.js are generated; scene source already has React/Three quality/lifecycle/resource owners | Edit their actual source/build owners after release; do not add a parallel renderer or write generated output as primary source |
| Audience requirement already exists | W104 plan; expected `app/lib/owl-audience.mjs` was absent at inspection | Extend existing task; do not claim implementation or create duplicate age engine |

No heap profile was captured for the proposed refactor; possible leaks and pose contention remain hypotheses until measured. A browser warning about deprecated THREE.Clock does not itself prove the animation failure. A minimized/hidden/offscreen/reduced-motion page can legitimately suspend animation. Diagnose those separately from broken motion.

An earlier operational observation found a live Red Hub runner represented as stopped after a duplicate launcher wrote an exit line to a shared log. That liveness/parser issue belongs to the functional workstream; the map should consume corrected factual status and show source freshness. Do not repair runner scripts from this frontend task.

## Audit prompt for the implementation reviewer

You are reviewing the existing Vabes Galaxy frontend. Read 01-master and the current claims. Own only frontend audit and the bounded source files named in your claim. Do not create an independent renderer, scheduler, audio queue or pose engine if an existing owner can be extended. Another chat owns runtime automation.

First produce an evidence matrix with rows for stable IDs, port resolution, geometry transforms, migration, template preservation, instance lifecycle, asset compatibility, event freshness, replay, pose ownership, accessibility, graphics settings and served artifact parity. For every row distinguish confirmed defect, hypothesis, existing capability and requested extension. Cite functions/paths and a minimal reproduction; avoid treating a feature request as a proven bug.

Choose the smallest coherent remediation slice. Include input/output contracts, exact files, dependency owner, rollback and meaningful tests that would fail before the change. A short code change should not trigger a generic rewrite. A cross-cutting identity migration must not be split into incompatible ad-hoc regex fixes. Keep unknown backend functionality as an explicit adapter gap with a user-visible fallback.

Do not merge historical identity editions by array index. Do not overwrite user localStorage or manual disconnected edges. Preserve unknown import records. Do not re-enable ambient sound or high animation quality after a settings migration. Do not infer work from elapsed frames. When a task is cancelled or an actor is removed, dispose props and release scene leases promptly.

Report the final behavior, evidence, measured limitations and exact unimplemented requirements. A screenshot is visual evidence, not proof that an action controlled a real job. A unit test is not proof of runtime delivery. Preserve the owner's final acceptance stage.

## QA matrix

| Scenario | Expected evidence |
|---|---|
| Legacy scene migration and reload | Node/binding counts, manual waypoints, disabled edges and custom names preserved; migration is reversible |
| Move/zoom/pan/resize/sidebar/drawer | Endpoints within proposed 2 CSS pixels of actual ports; packets use the same route; no control overlap |
| Hub/display/emoji/ship swap | Data source, task IDs, model binding, voice, names and edges unchanged |
| Add specialist from role template | Available skills/models distinguish active, draft and unavailable; saving does not call start APIs |
| Rapid duplicate/out-of-order events | One semantic transition, bounded effects, no duplicate completion or speech |
| Failed attempt followed by retry | Correct attempt status/evidence, no misleading persistent failure or premature success |
| Source lost and restored | Stale/unknown visible; no invented task; decoration does not replay backlog |
| Pair scene interrupted by work | Both actors release; props removed; real work state remains visible |
| Different anatomy skin | Supported motions work; missing limbs use explicit fallback; no broken wing replacement |
| Low-power/reduced-motion/hidden tab | Controls and facts remain; background decorations stop; no catch-up storm |
| Background/theme swap | Pinned layout, identities, bindings, settings and contrast preserved; static fallback works |
| Import malicious/oversized data | Bounded safe rejection, no scripts/unsafe URLs/secrets or lost original |
| Keyboard/touch/mobile | Node discovery, selection and connection alternative; readable state without color alone |
| Repeated detach/reattach | Stable listener/observer/resource counts after warm-up, no duplicate handlers |
| Embedded delivery | Expected source identity matches embedded modules; unrelated index changes retained |

Use isolated fixtures/fake executor bindings. Tests must not launch real provider jobs, alter live loops, play unexpected audio, change credentials or send messages. Validate the relevant pure contracts and actual interaction paths; do not run the whole system repeatedly when focused checks suffice.

## Performance investigation

Measure an empty map, base eight actors, three projects, a burst of events, repeated theme swaps, repeated route edits and a future thirty-node fixture. The thirty-node fixture does not create thirty real workers. Report browser/version, machine, viewport, quality profile, warm-up, duration, frame-time distribution, long tasks, node/effect counts and available heap/GPU evidence. Keep model-process load outside the frontend figures.

Suggested experiment: ten mount/unmount or theme-swap cycles, then compare retained resources after stabilization. Monotonic growth is a signal to investigate, not automatic proof from one noisy heap sample. Verify teardown of RAF subscriptions, event listeners, observers, scene props, audio references and shared versus owned GPU resources. Prefer one shared renderer/scheduler; dispose only resources the instance owns.

Proposed performance gates: no unbounded queue/history/resource growth; hidden/offscreen ambient work suspends; Minimal mode remains operable during heavy backend load; quality upgrades do not change operational state. Establish measured numeric budgets during the first prototype rather than promising a universal RAM/FPS figure now.

## Handoff to functional workstream

Request a versioned read contract for actual agent instances, role/skill/model configuration, capability availability, executor/lane identity, task/run/attempt events, readiness, result/check evidence, freshness and operational permissions. Each request includes current source, desired field, unknown-state UI and an isolated example. The functional owner decides persistence, scheduler semantics and operational controls.

Request a declarative map-composition output interface for the orchestrator (see 05). The frontend validates and applies visual graph patches with undo; the functional owner handles natural-language reasoning, real subagent creation and execution authority. Do not send a message to that chat automatically; this package is the handoff artifact.

The term “self-learning” on the map may show reviewed memory/skill revisions and linked evidence when supplied. It must not claim automatic weight training, universal intelligence improvement or a user's personal growth score. Cost and token estimates remain under G07 and distinguish measured/estimated/unknown.
