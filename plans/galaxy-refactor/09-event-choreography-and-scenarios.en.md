# Event-driven choreography and crew scenario catalogue

Date: 2026-11-03. Status: owner-approved direction and documented scenario proposals, not implementation or visual acceptance. Scope: Galaxy frontend. This extends [motion/assets](03-motion-assets-audience.en.md), [event contracts](02-frontend-contracts.en.md) and [acceptance](07-readiness-and-acceptance.en.md). The owner explicitly approved saving the report-transfer concept and developing solo/pair/group/playful scenes. Current operational implementation gates still apply.

## Owner priorities and bounded first delivery

First build truthful event choreography: actual source signal -> matching ship port/button -> actor orientation/reach -> hub/display response -> real outbound destination if supplied. Professional/playful personality and optional social scenes come after this foundation. Illustrative button pressing does not execute commands or authorize work.

The owner clarified the Galaxy baseline as eight heroes: Vabes, Bik, Ada, Ori, Evi and three brothers Adam, Pip, Patch. The current general registry also contains Sofa. Reconcile this difference at integration rather than silently displaying a ninth baseline hero or deleting an existing identity. Recipes bind participant roles and instance IDs, not hardcoded named pairs or a universal eight-actor renderer assumption. Preserve existing names and voices. Roster/runtime compatibility remains a separate acceptance check.

The catalogue contains 64 reusable recipes: 20 work, 8 solo, 10 pair, 8 group, 12 playful and 6 ship/hub. These are scene references prefixed SCN, not new task IDs. Do not implement all of them at once.

First accepted sample: one redesigned ship/console, two compatible skin variants with visibly different proportions, one hub/display, six motion primitives and one report transfer. Cover SCN-W01/W03/W04/W07/W09/W12/W13/S01 using shared components rather than eight separate clips. Test interruption and a missing acknowledgement. Then add one optional pair joke, and only after acceptance extend group choreography. No paid generation, provider calls, server restart or workflow dispatch is triggered by this document.

## Three views over one factual graph

- Full crew: actors, ships, hub, displays and links.
- Hub only: hide actor/ship presentation; show source, recipient, task, evidence, queue and result through the hub/display and accessible list.
- Hybrid: show selected actors and summarize others.

Switching view never changes executor state, assignments, routing authority or subscriptions. Hidden actors keep their logical references; missing artwork is not missing execution. A hub is a presentation of coordination; the architect is the decision-making agent role. Sphere, tree, city, forge and waterfall are shells. No mandatory hub detour may invent a real routing hop.

## Factual milestones and the report-transfer recipe

These are proposed normalized semantic distinctions, not claims that producers currently emit these exact event names. Map only actual producer facts; preserve unsupported distinctions as unknown.

| Distinction | Meaning | Does not establish |
|---|---|---|
| report.available | Referenced report/artifact revision exists | Sent or accepted |
| transfer.sent | A source submitted that transfer | Destination arrival |
| transfer.delivered | Service/transport confirms its defined destination boundary | Recipient consumed/reviewed it |
| transfer.received | Actual recipient acknowledges incorporation/receipt | Review verdict |
| review.started | Confirmed review activity | Completed checks |
| review.completed | Verdict/evidence against a specific revision | Acceptance unless the verdict explicitly establishes it |
| result.recorded | Result with outcome/evidence exists | Owner acceptance |
| result.accepted | Appropriate actor/service explicitly accepted that result | Unreported tests or acceptance of other revisions |

Browser receivedAt is event receipt, never transfer.received. Preserve stream/epoch/sequence, task/run/attempt, event ID and available causation/correlation; extend the existing event envelope with sender/recipient references, transfer ID and artifact ID/revision. Missing source facts cannot be recovered by watching the animation.

Report-transfer phases: orient to actual recipient -> present the referenced card -> optional short fictional utterance -> route/pass -> factual receipt cue if available -> settle. Incoming facts update text/state immediately; animation is best-effort explanation. If receipt/review/result arrives early, skip superseded phases. Visual arrival of a packet is not delivery. Before actual receipt evidence, end travel at an ingress halo outside the inbox; gaze is allowed but taking/placing the report is not. Receipt without review evidence is labelled accordingly. A request-changes reply, accepted result and ordinary reply have separate cues.

Sender and receiver use one scene clock and world-space sockets. Direct pass, shared ship counter and routed ship-to-ship variants reuse the same semantic recipe. If a recipient is busy, hidden or lacks a rig/socket, use the display/inbox/hub fallback. The logical recipient never changes to suit the artwork.

### First sample storyboard

| Beat | Factual trigger/display | Actor and caption | Missing fact fallback |
|---|---|---|---|
| Report exists | Referenced artifact and recipient are visible. | Sender orients to recipient. | Do not show a transfer yet. |
| Sent | Confirmed outbound transfer lights the matching port and route. | Sender presses; optional authored caption says the report is being sent. | Do not claim sent from button motion alone. |
| Awaiting receipt | Packet rests at receiver ingress. | Receiver may look toward it. | Display pending receipt; no take/place/acknowledgement. |
| Received | Recipient evidence updates the state. | Receiver places card in inbox; optional authored reply captions receipt and intent to inspect. | Skip this beat until evidence exists. |
| Follow-on | Review and acceptance require their own producer facts. | Actor settles; later reaction uses the specific outcome. | No success gesture on receipt alone. |

The table orders presentation beats, never delays state reduction. Compress superseded gestures when facts arrive quickly. A busy/hidden/incompatible actor falls back to the display. Preemption clears prop, audio and caption leases without cancelling operational work.

## Reusable action and skin contract

Start with gaze/turn, reach/press, present/offer, receive/place, point and acknowledge/settle. Expand with listen/explain, tool-use, travel, toss/catch, supported expression and stable recovery. A scene composes these actions; do not author every ordered actor pair. Groups use presenter/recipients, relay, fan or two-trios-and-liaisons formations.

A skin declares anatomy family, rest pose, layers/bones, pivots, scale, hand/wing/seat/feet/face sockets and supported actions. An owl, humanoid and quadruped can share action meaning while requiring different adapters. A flattened PNG cannot acquire articulated limbs by changing a filename. Preserve text orientation when mirroring poses. Retargeting must validate contacts, occlusion and reach; identical bone names are insufficient.

Each recipe declares: ID/version, event or explicitly decorative trigger, participant role bindings, required capabilities/channels/sockets, prop/artifact binding, preparation/action/reaction/settle phases, priorities, expiry/coalescing, interruption points, return pose, audio refs and captions, reduced-motion/hub-only substitute, and cleanup. Catalogue rows below are creative specifications under this shared contract, not evidence that a clip is already authored.

The shared arbiter atomically reserves only presentation channels, never workers. One pose owner per channel and one prop owner. Compatible blink or free-hand nod may coexist with work. A busy hand/root is not available for a snowball; fall back to a ship arm, tray, harmless miss in reserved scenery, or skip. Do not hold animation leases while waiting for backend events.

## Character manner and pair dynamics

Use the current `docs/characters/BIBLE.md` and per-character files as identity canon. These are proposed performance bindings for the eight-hero Galaxy baseline, pending visual and voice acceptance. Personality changes gesture, pace, speech turn and eligible joke, never real model capability, result, authorization or job status. Do not designate one hero as intrinsically incompetent for comedy.

| Hero | Default performance accent | Relationship cue |
|---|---|---|
| Vabes | Starts theatrically, compresses to a clear decision and leaves space for a reply. | Ori supplies order; Evi supplies evidence questions. |
| Bik | Cheerful, slightly naive engineer who enjoys buttons but checks the diagram; a round shape belongs to one skin, not every future skin. | Celebrates a working prototype with Ada; asks Patch to inspect the diagram before a shortcut. Comic timing never implies actual lack of capability. |
| Ada | Turns to the next implementable step quickly. | Slows for Evi's review; asks Ori for the priority; answers Pip's prank with one glance. |
| Ori | Orders cards and dependencies before a handoff. | Gives Vabes a short brief and Ada a clear next step. |
| Evi | Points precisely to evidence and withholds verdict until supported. | Gives Ada a specific finding; helps Pip name a reproducible case. |
| Adam | The twins' older brother; turns their discovery into a repeatable check with warm, dry humor. | Separates an overexcited sibling squabble with one gesture and redirects them to the task. |
| Pip | Notices edge cases with quick curious movement. | Shares the observation with Patch and agrees on repeatable conditions with Adam. |
| Patch | Inspects the connection before acting; cosmetic tape can be a joke. | Helps Pip capture reproduction steps; checks the diagram with Bik. |

Pair presentation metadata may set conversational familiarity, first speaker, response pause, supported teasing and preferred supportive gesture. It cannot grant permissions, change task priority or create runtime edges. Audition Ada–Evi, Pip–Patch, Adam–Pip–Patch, Bik–Patch, Ori–Ada and Vabes–Ori–Evi first. All other pairs use respectful neutral turns until approved. Skins do not reset relationships.

Vabes is the lead and mentor: he retains the owner's goal, clarifies one next step, hands a domain question to an available specialist and returns a concise synthesis. His skill/prompt/plugin library is curated input, not automatic proof that advice is correct. Professional, mentor, playful and user-selected cheeky tone change delivery, never respect or factuality. Mentor depth follows observed experience and the user's choice, not age alone. Stable performance verbs across skins: attentive neutral pose; short pause and gaze to display; open-hand point to the relevant route; turn and give a specialist the speech turn; lower the hand at an unknown/blocker; brief nod and summary only after confirmed outcome. Current small hands are acceptable for the concept; gaze, torso, port light and display carry the same meaning until the rig is improved.

A future specialist-call UI can show Vabes offering a topic, highlighting the selected hero, serializing voice turns and summarizing the next step. The owner reports that a Luna-derived voice layer already supports conversation; this document does not claim every specialist call or routing path is implemented. If the specialist is unavailable, show that state without fabricating a reply. Keep functional voice orchestration with its separate owner; the Galaxy subscribes to confirmed call/turn/status events.

The owner revised Ada's hierarchy: she is Vabes's closest technical assistant and senior developer. He supplies the goal; she proposes and verifies a small implementable slice, returns technical status and can explain code with one example. Her brisk cadence and short exact gestures contrast with his deliberate leadership. This role does not override Evi's independent review, the owner's decisions or operational permissions. Both identities, voice manner and semantic gestures survive skin changes.

First Ada–Evi storyboard: on confirmed submission, Ada turns quickly, presents the result card and presses the outbound control; an optional authored caption says it was submitted. Evi may look at ingress but only takes the card after receipt evidence. On confirmed review start, Evi inspects it; playful mode adds a magnifier and Ada briefly freezes with a cup, while professional mode uses a precise quiet gesture. Neither implies a verdict. A confirmed finding makes Evi point to that finding and Ada acknowledge the next revision; a positive verdict permits a small check gesture, while final acceptance remains a separate fact. Missing facts, interruption or hidden actors fall back to the display and release card, audio and bubble leases. The comic beat is their different pace, not an invented mistake.

### Bik, the brothers and owner-facing performance candidates

Bik remains a capable engineer. In work mode, he checks the named port/control, makes one purposeful gesture and inspects the result. Professional speech is sparse and claims a verified connection only when evidence supports it. Playful timing may show him reaching for a tempting large button, pausing to read its label and choosing correctly; no command is issued by this pantomime. A round body is one skin variant, while timing and manner survive a skin change. Do not encode actual incompetence as his trait.

Adam is the older brother of twins Pip and Patch in the owner's eight-hero Galaxy baseline. The twins usually stay near each other; Adam helps turn their discovery into a repeatable check. Candidate beats:

| Situation | Factual work beat | Optional playful beat |
|---|---|---|
| Pip finds an odd case | Pip presents the actual case, Patch investigates cause, Adam records reproduction conditions. | Twins tug at a blank cosmetic card; Adam sets down a second card. |
| Patch finds a cause | Patch points at supported evidence, Pip repeats the example, Adam suggests preserving a check. | Patch brandishes cosmetic tape; Adam trades it for a diagram. |
| Check fails | All inspect the actual result and choose a next action only when supplied. | Pip hops once; Patch steadies a blank report. No invented verdict. |
| Check passes | A confirmed verdict earns a brief nod; repeatability is stated only if established. | Twins miss a simultaneous high-five; Adam gives a quiet sign. |
| Idle time | No job state changes. | Soft paper-plane contest; planes never represent real reports. |
| Owner returns to a visible map | Long-cooldown optional glance, with no identity or mood inference. | Twins pretend to be busy; Adam gently turns their blank card around. |

Comic sibling squabbles are brief, harmless prop choreography, preempted by work, owner conversation or important notices. They never damage controls, block real work or imply violence. For owner interaction, author professional, supportive and playful variants per character. Support refers to the observed task rather than inferred emotion; teasing targets a hero's own mishap or a light work habit, never the owner's identity, age, ability or setback. Keep the exchanges rare, short, configurable and fully mutable; captions carry meaning without requiring audio. Child-facing phrasing is separately auditioned. Unapproved lines remain in the lab.

## Priority, interruption and lifecycle

Factual state reduction never waits for choreography. Presentation priority: direct manipulation/accessibility/cancel recovery; important notice or explicit conversation; short work cues; explicitly auditioned cosmetic scene; ambient comedy. Deduplicate events, coalesce repeated refreshes, expire superseded decoration and aggregate bursts. Never erase distinct attempts/findings from the inspector just because effects were compressed.

One optional social scene at a time is an initial tuning proposal. Group scenes use small local exchanges, not all-pairs chatter. New urgent work, participant detach/drag, skin/seat change, page hide or reduced-motion change releases every scene lease, prop and audio slot and restores a stable pose. Visual cancellation does not cancel a task. Resume the latest state without replaying a decoration backlog.

An idle hero may appear to distract working colleagues only through an opt-in cosmetic scene with compatible channels. Actual jobs continue. Professional/focus mode omits disruptive antics; playful mode retains factual errors and controls visibly. A joke may not hide a real button, artifact, error or message.

## Quiet speech, repetition and user activity

Agent-to-agent language defaults to original fictional syllables, with separately configurable RU/EN alternatives. User-facing dialogue language is independent. Existing speech settings and voices must be reused. Personality and voice identity survive skin changes.

Use a bank of complete short utterances/reactions, not arbitrary cached-word splicing. Each item has semantic/context ID, speaker, language, emotion/intensity, subtitle where meaningful, duration, provenance, readiness and loudness metadata. Optional babble has no invented translated report content. Actual report meaning remains in a bounded public text summary/evidence view.

One audio turn at a time; a brief response follows the sender only if the chosen scene permits. User conversation and important notices preempt decorative speech. Mouth movement follows actual playback envelope or valid phoneme data, and stops during silence. No audio asset -> captions/quiet fallback; never an automatic paid synthesis call.

Proposed audition defaults, not claimed UX measurements: decorative utterances roughly 0.4-1.5 seconds; at most one short exchange per several minutes in playful mode; no ambient voice in professional mode. Use sparse, adjustable frequency rather than fixed endless loops. Store a bounded recent-history of line/scene/family IDs and timestamps locally; avoid immediate repeats, penalize recent families and choose silence when eligible variety is exhausted. A skin/language change must not replay the same greeting or reset all cooldowns. Do not promise that a finite bank never repeats.

Use visible activity states: map focused, map visible but locally inactive, page hidden. Local mouse/keyboard inactivity does not identify a person or prove physical presence. Returning input may permit one subdued glance after a long cooldown, never a greeting on every pointer move. Default background/offscreen audio policy remains quiet. Owner-requested barely audible idle conversations require an explicit visible-scene/showcase setting and browser audio permission; hidden-page suspension and user mute remain authoritative. Provide separate social-speech volume, frequency, repetition, quiet-hours and language controls; preview loudness only on request.

## Comic captions for fictional crew speech

In playful mode, a short fictional utterance may have a comic bubble with a human-readable translation. This is an authored scene caption, not a translation inferred from random syllables: each approved utterance has a semantic ID, concise localized caption and eligible context. A work exchange captions only the evidenced action; exact task details stay in the display/inspector. Jokes cannot obscure operational status.

Anchor one bubble to its speaker for the speech turn, avoid faces, controls, links and important notices, and serialize turns instead of stacking dialogue. When the graph is dense, fall back to a compact caption in the event panel. Offer always, on hover/selection, and off settings; captions remain accessible when sound is muted. Professional mode suppresses ambient chatter without hiding work facts. Bubble rendering never advances workflow state.

## Production quality and monthly additions

Keep stages concept -> layered/rigged source -> validated export -> lab audition -> integrated -> owner accepted. Only approved recipe/asset versions enter normal map playback; unfinished scenes stay in the lab. A missing/unaccepted clip uses a neutral pose/card, not an embarrassing random substitute.

For one monthly pack, reuse the approved source template, add art/compatible attachments, audition the representative actions, validate contacts and frame/memory costs, then publish a versioned pack to the local library. Do not schedule monthly reauthoring or require one clip per skin pair. Preserve editable source, not only runtime export.

Do not build a full general-purpose animation editor first. Compare an external authoring editor on the accepted sample; keep a small Vabes preview/binding/quality panel. Current JavaScript motions cannot simply open in Rive/Spine as editable timelines. Authoring migration and runtime adapter costs must be measured; [toolchain comparison](10-foundation-and-animation-options.en.md) documents the separate decision.

## Current code caveats

Inspected 2026-11-03: home-energy-pipeline.js advances transfer/processing/return/acknowledged by animation time and onDeliver is visual completion. home-link-anim.js emits presentation events. The motion director replaces local scenes; existing helper directors and host pose writers do not establish a shared multi-actor lease. Hand sockets currently require conversion from SVG-local coordinates. Extend existing lifecycle/clock/quality owners rather than adding competing perpetual loops. These are source findings, not a newly reproduced live bug.

## Evidence-linked work

| Scene | Motion and meaning |
|---|---|
| SCN-W01 — Incoming signal | Actual ingress highlights; gaze and turn toward the source, reach to the matching button. Aggregate bursts into a count. |
| SCN-W02 — Task received | Task card settles at the console; acknowledge receipt. Assignment, receipt and start each require their own supplied evidence. |
| SCN-W03 — Report sent | Sender orients to recipient, presents report and presses a button; badge follows the actual route. Optional brief fictional speech. |
| SCN-W04 — Report received | On actual receipt, recipient takes the card, places it in inbox and nods. Until then show ingress attention/waiting; review remains separate. |
| SCN-W05 — Clarification requested | Highlight the supplied question, look toward the actual addressee and send a question cue along the confirmed connection. |
| SCN-W06 — Clarification answered | Reply card returns to its bound task; recipient inspects the public summary and settles at the console. |
| SCN-W07 — Changes requested | Reviewer points at supplied findings; author receives a revision marker. Use mild concern, never humiliating treatment. |
| SCN-W08 — Revised artifact submitted | Show the new artifact revision, then illustrate resubmission only when the actual transfer is observed. |
| SCN-W09 — Work started | On confirmed start, face the work surface, perform a purposeful tool gesture and settle into a sparse work pose. |
| SCN-W10 — Checks and tests | Actual check tiles distinguish passed, failed, mixed and unknown outcomes. Do not invent a test count or aggregate success. |
| SCN-W11 — Review requested | Place report at review station; pending, started and verdict are distinct. End the clip while awaiting later evidence. |
| SCN-W12 — Result accepted | After explicit acceptance, show a restrained nod, display cue and brief celebration. Artifact existence alone cannot trigger acceptance. |
| SCN-W13 — Work blocked | Set down tool, display actual blocker and dependency, indicate where help is needed; suppress competing decorative scenes. |
| SCN-W14 — HOLD | Stable quiet pose with a hold label. Do not depict failure or clear the actual hold. |
| SCN-W15 — Cancellation requested | Show cancellation pending while retaining the actual current state until confirmation. |
| SCN-W16 — Cancellation confirmed | Stop work illustration, clear scene props and show confirmed cancellation while retaining historical evidence. |
| SCN-W17 — Attempt failed | Inspect actual error evidence and show attempt identity if supplied. Do not portray a whole-system outage. |
| SCN-W18 — Retry started | Recover pose, show the new attempt reference and restart the work cue without predicting success. |
| SCN-W19 — Unknown or stale data | Mark supplied freshness/unavailability and wait. Missing updates alone do not establish executor offline state. |
| SCN-W20 — Connection restored | One subdued reconnect cue and current snapshot; do not replay accumulated gestures or voices. |

### Everyday work scene bindings

The 20 work recipes above are everyday candidates, not a measured frequency ranking. The following optional caption intents and missing-evidence guards supplement their motion definitions. Each caption must be an approved localized line matched to the actual speaker and event; render silence when no matching line is ready.

| Recipe | Eligible caption intent | Required guard / fallback |
|---|---|---|
| W01 ingress | Notice a signal. | Known source/recipient; coalesce bursts. |
| W02 task receipt | Acknowledge receipt. | Assignment alone is insufficient. |
| W03 report sent | Say it is being sent. | Never claim recipient receipt. |
| W04 report receipt | Say it was received and will be inspected. | No take/place without recipient evidence. |
| W05 clarification | Ask the recorded question. | No invented answer. |
| W06 clarification reply | Acknowledge the answer. | Keep unresolved if reply is not correlated. |
| W07 changes requested | Name a concrete revision need. | No insult, no completed-fix pose. |
| W08 revised artifact | Mark a new revision or resubmission. | Submission requires separate evidence. |
| W09 work start | Announce the start briefly. | No endless typing loop. |
| W10 checks | Say checks are in progress. | Counts and verdicts come only from results. |
| W11 review requested | Mark review pending. | Start and verdict are separate. |
| W12 result accepted | Acknowledge explicit acceptance. | File existence does not qualify. |
| W13 blocker | Ask for help with a known blocker. | Suppress ambient jokes; unknown details stay unknown. |
| W14 hold | Say work is waiting. | Do not auto-clear HOLD. |
| W15 cancel requested | Say stopping is pending. | Do not call it stopped yet. |
| W16 cancel confirmed | Say stopped. | Preserve history. |
| W17 failed attempt | Say the cause is being inspected. | Do not portray global outage. |
| W18 retry started | Say another attempt began. | No success promise. |
| W19 stale/unknown | Say a current update is awaited. | No offline inference from missing data. |
| W20 restored link | Acknowledge restoration once. | No replay backlog of old gestures/voices. |

Select participant IDs, direction and eligible body actions from event references and skin capabilities, not fixed name pairs. A work event preempts a cosmetic scene; preemption releases all participants, props, audio and bubbles without changing operational state. Reduced-motion and hub-only views retain the same route, status and display facts.

## Solo presence

| Scene | Motion and meaning |
|---|---|
| SCN-S01 — Living console | Sparse gaze, blink and weight shift; keep hands, feet and seat contacts stable. |
| SCN-S02 — Focus | Lean toward the work display, pause and make one precise gesture; avoid constant meaningless typing. |
| SCN-S03 — Inspect an artifact | Inspect an available excerpt, rotate the card and point at selected evidence; magnifier is optional decoration. |
| SCN-S04 — Lay out a plan | Arrange only supplied plan steps; current-step highlight follows data, not random animation. |
| SCN-S05 — Desk stretch | Eligible actor stretches gently and restores supported hands; incoming work preempts the motion. |
| SCN-S06 — Small prop idle | Turn a pencil or straighten a badge/cup, one detail per scene. Professional variant uses still posture. |
| SCN-S07 — Rest in place | An eligible idle actor rests; a sleepy pose does not mean model offline. Important state remains conspicuous. |
| SCN-S08 — Return attention | After an opted-in activity cue, one glance or nod. Do not infer identity or trigger a burst of speech. |

## Pair interaction

| Scene | Motion and meaning |
|---|---|
| SCN-P01 — Explain the report | Presenter points at report and speaks briefly; listener alternates gaze between presenter and display. Meaning comes from the public summary. |
| SCN-P02 — Review together | One actor points at a supplied finding, the other acknowledges it and returns to work; use shared speech turn-taking. |
| SCN-P03 — Share a reference | Illustrate an actual document/reference transfer; open available preview without claiming a new skill was learned. |
| SCN-P04 — Ask for help | Brief call and point at the issue; partner response requires real evidence, otherwise show waiting. |
| SCN-P05 — Pass a tool | Pass a cosmetic tool hand-socket to hand-socket; use a tray when anatomy capabilities differ. |
| SCN-P06 — Quiet cup handoff | Idle helper places a cup in a free prop socket; working actor gives a compatible brief nod. |
| SCN-P07 — Silent acknowledgement | Gaze, short nod and hand to console; a silent professional variant of the shared exchange. |
| SCN-P08 — Support a colleague | After an observed setback, offer a calm supportive gesture and inspect the issue together; no ridicule. |
| SCN-P09 — Acknowledge acceptance | After actual acceptance, exchange nods or optional high-five; avoid hand contact with incompatible proportions. |
| SCN-P10 — Quiet conversation | Eligible actors exchange one brief utterance and reply, then settle into silence; conversation is decorative. |

## Group formations

| Scene | Motion and meaning |
|---|---|
| SCN-G01 — Briefing triangle | One presents supplied context, two track relevant branches. Operational assignments require separate confirmation. |
| SCN-G02 — Three-role relay | Real implementation, check and review events highlight three stations; any stage may remain waiting. |
| SCN-G03 — Five workstations | Five actors use individual panels; board follows each status independently. One completion does not complete the group. |
| SCN-G04 — Presenter and four recipients | Brief shared orientation, then independently evidenced transfers. Queue voices rather than speaking in chorus. |
| SCN-G05 — Show the evidence | Presenter shows supplied result on shared display; others give restrained attention cues without inventing consensus. |
| SCN-G06 — Shared observatory | Eight is an example formation: the team watches a display; only the event-relevant participant makes a prominent response. |
| SCN-G07 — Two trios and liaisons | Two trios use local panels and two liaisons illustrate actual handoffs; the scene does not create operational teams. |
| SCN-G08 — Shared completion | After a confirmed aggregate outcome, a brief nod ripple; incomplete or unsuccessful participants retain truthful labels. |

## Opt-in playful scenes

| Scene | Motion and meaning |
|---|---|
| SCN-H01 — One-handed snowball catch | Idle actor tosses a soft snowball; partner catches with an available cosmetic channel and sets it down while work state remains. |
| SCN-H02 — Ship arm goalkeeper | Ship arm catches a snowball before the console and drops it in a bucket; passenger gives one surprised glance. |
| SCN-H03 — The fake throw | Wind-up, pause, reveal snowball still in hand; reshape into a tiny snow figure and present it. |
| SCN-H04 — Paper plane courier | Cosmetic paper plane lands in a free tray; partner tracks and returns it. Never present it as an actual report. |
| SCN-H05 — The missing cup | Actor searches for a cosmetic cup; partner reveals it on a nearby tray. Never hide actual controls or evidence. |
| SCN-H06 — Stubborn pencil | Pencil slips, ship arm catches it; actor retrieves it with an exaggerated dignified nod. |
| SCN-H07 — The stubborn crate | Two theatrically push a prop crate; third turns it onto wheels and they move it together. |
| SCN-H08 — The best seat | Two idle actors point to the same cosmetic seat; a second cushion appears and they resolve it with gestures. |
| SCN-H09 — Confetti backfire | A small celebration puff lands on its initiator, who brushes off a few paper pieces and smiles. |
| SCN-H10 — Reaction ripple | Five eligible actors successively notice a wobbling antenna; the last gently straightens it. |
| SCN-H11 — Tiny snow planet | Example eight-actor group: trios pass pieces through two liaisons; final piece tilts and they steady it together. |
| SCN-H12 — Quiet synchronized flourish | Two to five eligible actors perform one short wave or two dance beats, then settle at their places. |

## Ship, hub and effects

| Scene | Motion and meaning |
|---|---|
| SCN-F01 — Thrust and hover | Flame follows engine sockets and hull motion; gentle hover does not imply task execution. |
| SCN-F02 — Hull ingress | Briefly highlight the matching port and console button, then cue passenger; direction is parameterized. |
| SCN-F03 — Arm assists passenger | Arm extends, offers a prop or visually presses a button, then stows. No operational command is issued. |
| SCN-F04 — Short ship visit | Ship follows an allowed cosmetic visit route to a project and returns; functional binding remains fixed. |
| SCN-F05 — Hub-shell change | Sphere, city, forge or waterfall renders the same event with its own effect; logical ports and display source persist. |
| SCN-F06 — Link attached | Port halo, snap and brief pulse show visual attachment. Executor readiness is established separately. |

## Acceptance and delivery order

1. Inspect a trace with sent but no receipt: card/line may animate; no received/reviewed/accepted claim.
2. Supply duplicate, out-of-order, late and early-success facts: factual state is current, effects are bounded, attempts/revisions stay distinct.
3. Pass report between two skin anatomies on one and separate ships; hand/prop/seat contacts hold under zoom/drag.
4. Interrupt a pair/group scene at prepare, transfer and settle; no props, speech, poses or leases remain stuck.
5. Keep a job running during a joke; no dispatch, worker pause or operational command occurs from cosmetic callbacks.
6. Compare full/hub-only/hybrid, mute and reduced motion: same truthful statuses/evidence remain.
7. Simulate visible idle/return input, repeated events and exhausted voice bank: no repetitive greetings, backlog or voice chorus.
8. Benchmark target weak-device profiles with representative distinct assets, not only eight shared instances; record frame times, texture residency where available, loading and disposal. No zero-load guarantee.
9. Owner accepts the exemplar's contact, timing, sound and tone before expanding packs. Documentation approval is not visual acceptance.

Deliver in bounded slices: event contract and static statuses; directed console/report sample; two-skin/contact acceptance; one restrained social scene; group formations; optional new themes/3D. The existing canonical map owns scheduling; this catalogue owns scene definitions.

## Owner clarification — accepted direction and notification boundary, 2026-11-03

First accepted storyboard direction is Ada -> Evi. Approval concerns the concept, not completed code/audio/art. Before actual recipient receipt the card stays at ingress; taking possession, review start, findings, verdict and acceptance require their respective facts. One restrained eligible transfer sound is sufficient; do not celebrate receipt as successful review.

Use [16](16-2d-skins-and-workplaces.en.md) for the selected first-release JS/SVG 2D rig, skin metadata, workplace attachment/reseating and preservation of successful motions. No 3D renderer migration or required Rive/Spine. [15](15-desktop-companion-and-brand-language.en.md) defines one adaptive hero bubble, independent voice/SFX/ambient policy, async speech rechecks and the same current question answered by buttons/text/opted-in voice.

Cosmetic «Кнут»/«Пряник» may gesture at project/hub/ship from place or a short approach only as opt-in interruptible comedy. No worker acceleration, priority/permission change, cycle command or invented success follows. Real functional actions use a separate supported backend command.

Automatic desktop attention flyby and wandering were rejected; required removal is not yet implemented. Ship travel and local scene locomotion in this catalogue do not authorize screen roaming, unsolicited report speech, escalating nags or duplicate presentation across Home/header/native. Pointer movement cancels a gesture without acknowledging/resolving work. FREEZE-HOME and operational boundaries remain unchanged.
