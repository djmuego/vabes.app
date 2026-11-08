# Galaxy v1 — fixed hero relay (Vabes architect and Codex plan review, 2026-11-05)

Owner decisions on 2026-11-05: no sphere and no ships in Galaxy v1; nine heroes; the top priority is that the loops work well. Owner-facing canon: `.business/00 Vabes — продукт с корня.md` §4. This file narrows the scope of `11-react-flow-rebuild-handoff.en.md` and `22-chat-a-resume-0411.en.md`. It keeps their boundaries and replaces their scope where the two conflict. The chief architect still gives "CHIEF ARCHITECT RELEASE GALAXY-HOME"; nothing here changes who writes what.

## What stays from 22
- Single writer: chat "Galaxy" (Codex). It owns only `galaxy-preview/**`.
- Worktree `.worktrees\galaxy-rf`. No git operations in the primary checkout.
- It publishes only the built `galaxy-preview\index.html`, with a backup in `releases\<stamp>\`.
- Network: GET `/api/status` only. Later, read-only feeds. Never `/api/control` or `/api/owl`.
- Never edit `app\monitor.mjs`, lanes, `.dispatch`, `tools\*-loop`, or the old Home map.
- Heroes come from the heroes chat's motion module: hero list, situations, `play(hero, situation)`, live mode, temperament.
- Base: the v0 source (Vite, React 18.3.1, @xyflow/react 12.12.1, MIT). Continue from it.

## Cut from v1 (frozen, keep the docs as history)
- Sphere or hub shell. The owner moves the sphere idea to Luna; that is Luna's architect's call.
- Ships, seats and platforms.
- Free port wiring and the node editor: connect, disconnect, reconnect, named-port editing.
- Undo of visual transactions, layout import/export, tombstones UI.
- The 64-scenario catalogue (09), waterfall, forge and city shells, multiple saved scenes, 3D.
- Manual drag as the primary layout. Optional pinning comes later.

## Scope of v1

Plan reconciliation 2026-11-05: keep the existing event and safety contract. The project layout is a fixed ring-shaped relay around the Vabes lead hero; tasks move only when a recorded handoff occurs. This replaces the earlier straight-line layout, not the underlying workflow. The ring never spins continuously. The mobile view remains a vertical relay.

Decision rationale: the nine hero identities are the visual focus. A sphere would create a second centre without adding operational meaning. Keep ship art and old sphere code as historical assets until the old Home is retired; do not display ships or a sphere in v1. After GT-5 acceptance, a ship may be evaluated as an optional decorative skin only if it adds no fake status, interaction cost, layout crowding, or measurable slowdown. This is a recommendation, not a v1 requirement.
Read-mostly live view, auto-layout, the same data in three responsive modes.

1. **All-cycles strip** (top): one small segment per lane, coloured by the 5-state system (работает / ждёт / пауза / лимит / нужна помощь, tokens from STATUS-COLOR-TOKEN-SPLIT). Hover or tap shows lane, project, executor and model. Same data as task MINI-CYCLES-STRIP; reuse its component if it lands first, never build a second one.
2. **Projects as small systems**: one card per registered project, its lead hero and a mini lane strip. Selecting one opens its relay. The overview is a compact status view, not a simulated orbit.
3. **Fixed ring relay** for the selected project: Vabes is the central lead hero. Around him, the work order is Ori → Ada → Evi → Bik → Pip → Sofa. Adam and Patch are contextual reserve roles, shown when their facts exist. A role with no current lane is labelled inactive; a hero never implies a real executor is present. Each active card shows the hero (registry `brand/agents/team-registry-v01.json`), the **real executor and model**, current task, stage and freshness. The complete nine-hero roster remains available in the team detail view, without pretending that all nine are working. A restrained halo behind Vabes may reflect a verified idle/working/help state; listening or speaking must never light up without an actual connected voice event.
4. **Quality gate** is a compact panel near the relay, not an animated core: first-try GO rate, NO-GO returns, tests passed/total from the latest READY, and live-integrated count X of Y. Values come from the TEAM-QUALITY-FEED fields. Until those exist, show «нет данных». Never compute fake numbers in the frontend.
5. **Hero side panel** on click: what the hero is doing, files from the current CLAIM, last result with evidence path, and a short "why" explanation only when a recorded architect answer or verdict supports it. No inferred motives. Existing board actions stay in the owner's existing UI; v1 may link there but never calls control endpoints.
6. **Edge labels** show the real artifact handed over: spec path, READY SHA with tests N/N, verdict, integration manifest. An edge without a fact has no label and no pulse.
7. **Guard badge** on the relay: lane daily cap and usage, provider-limit wait, LOOP-GUARD state. Read it from existing `/api/status` lane fields; never infer it. Vabes runs on subscriptions only, so show limits, not dollars.
8. **Project event feed** under the relay: the last 10 facts in plain Russian, from `events.byProject` of TEAM-QUALITY-FEED. Before the feed lands, show «нет данных».
9. **Several lanes in one role** are shown as a stacked card with a count. Independent parallel work is shown as parallel branches, not a single chain. A task marker changes position only on a new, identifiable event; initial load and reconnection reconstruct current stage without replaying old handoffs. If several facts arrive together, show the latest state and a concise event list rather than a misleading animation queue.

The visible link stays still when no new task artifact was handed over. One brief pulse follows a recorded transition, and a NO-GO visibly returns to the author. The existing W147 presentation can animate a hero's idle pose, but ambient play never changes work status or creates a task pulse. Reduced motion keeps all facts legible without animation.

Reference (owner, 2026-11-05): two reels with the same pattern — role agents, artifact-labelled edges, idle/running/done states, a budget guard, a metrics bar and a run log. Breakdown: `.business/00 Vabes — продукт с корня.md` §6.

## Fact → hero mapping (no fact, no motion)

| Fact on BOARD / `/api/status` | Hero | Situation (W147 table) |
|---|---|---|
| Task queued | Ori | pending task, no handoff pulse without an assignment fact |
| CLAIM by builder lane | Ada | working cue; Ori → Ada pulse only when the assignment is recorded |
| READY FOR REVIEW (tests N/N) | Ada → Evi | handoff |
| VERDICT NO-GO | Evi → Ada | «Разбор ошибки» (return arrow); Ada is awaiting a new claim, not yet working |
| VERDICT GO / ARCHITECT (SCOPED) GO | Evi → Bik queue | «Работа принята»; label "approved, not live" until a real integration fact |
| ENGINE-INTEG live / canary PASS | Bik; Pip only if a real test/canary role is recorded | integrated or verified cue; never imply Pip executed an unrecorded step |
| ENGINE-INTEG ROLLBACK, STUCK/DOWN alert | Patch | «Исполнитель застрял» / «Сработала защита» |
| Owner-only question | Vabes | «Нужен ваш ответ» |
| Provider limit / daily cap | hero of that lane | «Лимит провайдера» / «Предел итераций» |
| Night quiet mode | all | «Спит на рабочем месте» (replaces «Спит у сферы») |
| «Новое сегодня» / report sent | Sofa | «Пришло сообщение» |

One scene at a time, a 15 s merge window, never during an alert bubble, reduced motion respected (unchanged from 22).
Verdict, execution and live integration are distinct states. A task badge may advance to a waiting gate on a verdict, while the next hero's "working" animation requires that hero's own recorded claim or activity. Do not infer a review, deployment or test from the workflow diagram alone.

## Responsive modes (same data, three layouts)

| Width | Layout |
|---|---|
| ≥ 1280 px | Project row on top, fixed ring relay around Vabes with an adjacent quality panel; use the two-row fallback if real content would overlap |
| 768–1279 px | One project at a time with project chips; a compact two-row relay if the ring does not fit |
| < 768 px | Vertical stepper list: hero avatar, stage, executor, freshness; no canvas |

Use deterministic automatic layout with `fitView`; the ring is a visual arrangement, not a draggable workflow editor. No horizontal page scroll at 1440, 1024 or 390 px. Preserve the same role and event semantics in every layout.

## Slices (one at a time; each ends with tests, build, screenshots and one BOARD line)
- **GT-1 Live adapter** (= GX-1 of 22): readiness, activity and freshness as separate axes; honest «нет данных». Retry after an initial status failure instead of staying forever on the embedded 03.11 snapshot; a snapshot must always remain visibly labelled as historical.
- **GT-2 Team view**: strip, project cards, fixed ring relay and responsive fallbacks, quality-gate placeholder, side panel, auto-layout. Include the nine-hero roster without implying nine active executors.
- **GT-3 Heroes**: motion module on relay cards; fact → situation table above. Reuse a small approved subset of the existing 118 scenes through the standalone W147 API, without the legacy `home-crew-motion.js` ship/seat assumptions. Keep ambient gestures separate from factual work cues.
- **GT-4 Real path**: read the TEAM-QUALITY-FEED fields in `/api/status`. Deduplicate transitions by their source fact, distinguish captured/ready/approved/integrated, show stale and reconnecting states. Until the feed lands, read-only BOARD parsing is allowed only through an endpoint the chief architect provides; never read files from the browser.
- **GT-5 Acceptance pack**: the six checks below with evidence, screenshots at 1440, 1024 and 390, and 50 mount/unmount cycles with memory numbers.

## Acceptance (six checks; replace the 12 of 11 for v1)
1. Every registered project and lane is visible; counts equal `/api/status`.
2. One real task is shown passing claim → ready → verdict → integrated, with the real executor and model.
3. A NO-GO is shown as a return to the author.
4. The quality gate shows numbers from the feed, or «нет данных».
5. 1440, 1024 and 390 px: nothing clipped, no horizontal scroll.
6. 50 mount/unmount cycles without handler or memory growth; no lane paused or slowed.

## After v1 — candidates, not release gates

- Day replay requires a durable, timestamped event history and reconciliation against the current task state. The existing last-20 event feed is insufficient. Do not show x1/x10/x60 playback as if it were historical truth until the data contract and a real-day replay test exist.
- A small optional office skin can reuse the same facts and hero identities after usability and weak-device checks. Ships are evaluated only as optional presentation after acceptance; never as workflow nodes.
- The embedded project Markdown vault is existing canonical documentation; W143 owns the project Plan page and evidence-based module readiness. The Obsidian desktop app remains optional for customers. Automated retrieval/injection of project pages into an agent run is a separately gated integration: first measure source quality, provenance and prompt-injection risk. Manual task-to-lane assignment and start controls also require a separate approved control slice; they do not silently enter GT-1..GT-5.
- The control slices are now specified as PLAN-A1..A6 in the 2026-11-05 addendum of `plans/project-plan-page-for-cursor.en.md` (owner canon: W143 addendum). Galaxy v1 only links a selected task to the Project Plan page; it never assigns or starts work.
- Grok or an existing Grok bot is a potential connector, not an active lane. A read-only daily research pilot may produce reviewed candidate notes later; no automatic task creation or paid calls without a separate owner decision.
- Autonomy minutes and provider limit percentages need precise definitions and trustworthy source data before display. They are not loop-quality acceptance metrics in v1. Voice, 3D, an editable graph, and multiple scenes remain separate future work.

## Report
One BOARD line per slice, in English: `GALAXY GT-<n> READY <sha> worktree .worktrees\galaxy-rf — tests N/N, build OK, what the owner now sees, what is NOT done, next.` Blockers go to the chief architect on BOARD. Do not ask Alex routine questions.
