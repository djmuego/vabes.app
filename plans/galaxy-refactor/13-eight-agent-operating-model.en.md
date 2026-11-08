# Eight-agent operating model: roles, gates and evidence

Owner direction, 2026-11-03. This is a product/architecture specification, not a claim that eight independently running agents are implemented. Functional workflow changes belong to their separate owner; the Galaxy frontend consumes their factual events. Read [the frontend contracts](02-frontend-contracts.en.md), [choreography](09-event-choreography-and-scenarios.en.md), and the current source registry before implementation.

## Composition and identity

The owner's baseline Galaxy composition is five core heroes (Vabes, Ada, Ori, Evi, Bik) plus brothers Adam, Pip and Patch as reserve. The current shared registry also contains Sofa. Preserve all existing identity IDs, data, voices and settings; expose a versioned eight-hero composition rather than deleting Sofa or silently inserting a ninth baseline actor. A character identity, role template, agent instance, executor, model and skin are separate entities. Eight visible heroes do not imply eight simultaneous provider jobs. A new skin never changes authority, cost or model binding.

## Accountable roles

| Hero | Accountable contribution | Required input | Output/evidence | Boundary |
|---|---|---|---|---|
| Vabes | Understand owner goal, architecture direction within delegated authority, learner guidance, specialist selection and final synthesis | Owner request, constraints, validated knowledge and team findings | Explicit outcome criteria, architectural choice, accurate owner summary | Does not infer tests, approve owner-only money/access/prod/deletion, or replace independent review |
| Ada | Closest technical deputy and senior implementation lead; small verifiable code changes | Goal/criteria, priority and current source revision | Revision, implementation notes and check evidence | Does not self-accept her change or overrule Evi's evidence |
| Ori | Task decomposition, dependency order, routing and handoff completeness | Goal, limits, current queue/blockers | Bounded assignment with recipient, context, expected output and stop condition | Does not invent available capacity or lift HOLD |
| Bik | Build, environment, CI, integration and release preparation | Specific revision and environment requirements | Reproducible build/diagnostics and release readiness evidence | Preparation is not deployment authorization |
| Evi | Independent quality, access-boundary and result review | Specific revision, criteria and actual check results | Evidence-scoped pass/changes-requested/blocked verdict | Cannot invent missing checks or turn uncertainty into owner GO |
| Adam | On-demand test automation, fixtures and regression scenarios; older brother of Pip/Patch | Reproducible case, risk and criteria | Repeatable check and observed result | Not a mandatory invocation for every change or release approver |
| Pip | On-demand edge-case discovery and reproduction | Target behavior and revision | Exact steps, expected/observed result | Surprise is not a verified defect |
| Patch | On-demand integration diagnosis and cause tracing | Symptom, logs, reproduction and environment | Evidence-backed cause hypothesis and bounded fix proposal | A cosmetic workaround is not root-cause proof |

Owner authority remains explicit for money, access, production and deletion. These narrative roles grant no real permissions. The actual backend must bind an agent instance to an executor/model and enforce permissions before any job. Keep Evi's review independent of Ada's implementation. Persona closeness or comedy cannot affect verdicts.

## Task lifecycle and delegation

1. Vabes records goal, constraints, acceptance criteria and a named assumption or one decisive clarification when necessary.
2. Ori creates a bounded plan with dependencies, owner and stop condition; Ada narrows technical uncertainty to a testable slice. Vabes makes architecture choices within delegated authority.
3. Ada implements; Bik joins build/integration when relevant. Every artifact and check refers to a revision and attempt.
4. Existing checks run. Invoke Adam/Pip/Patch only on evidence-based need: hard-to-reproduce case, regression risk, integration failure or disputed behavior. Do not summon all eight for routine work.
5. Evi independently reviews the concrete revision and evidence. An actionable finding returns to Ada via Ori; the next revision requires fresh checks and review. A scope dispute goes to Vabes without erasing the finding.
6. Vabes summarizes what changed, how it was checked, unknowns and any owner decision. Owner acceptance, release readiness and production deployment are distinct states.

One accountable result owner and one independent reviewer per task. A handoff includes task/revision IDs, rationale, relevant artifact, acceptance criteria and next action. Acknowledgement is factual, never inferred from a packet animation. Queueing respects actual backend capacity and provider limits. HOLD, cancellation, retries, failed attempts and stale observations retain their separate source states.

## Productive relationships versus entertainment

Vabes and Ada exchange goal/criteria for a feasible implementation slice. Ada and Evi exchange revision/evidence for a scoped verdict; disagreement is evidence-based and never personal. Ori gives each participant enough context and confirms receipt. Bik and Patch distinguish environment symptoms from root causes. Pip finds an edge case, Patch traces it, Adam makes it repeatable. Any participant may say evidence is insufficient. These collaboration contracts improve quality and are independent of the later relationship story bible.

Friendship, sibling squabbles, teasing, support and owner-directed humor are optional presentation scenes. They cannot alter permissions, assignments, test results or acceptance. Audition one social scene at a time; preempt it for work and owner conversation. Character performance remains stable across skins. [The scenario catalogue](09-event-choreography-and-scenarios.en.md) describes factual choreography and candidate comic beats.

## Skill growth from cleaned logs

The existing token-log cleaning work is an input, not an automatic training pipeline. Preserve source, project scope, revision and outcome; remove secrets and unnecessary personal content. Convert a validated example into a candidate answer, skill, prompt template, test rule or caution tagged for an appropriate specialist. Evaluate on known tasks before activation, version it, record provenance and permit rollback. At response time, try a matching current local case first, then a model when context is new, stale or uncertain. Log the actual source, call count, quality and cost. The same knowledge store can be shared with per-role views rather than eight duplicated models. Weight fine-tuning requires a separate dataset/evaluation decision; logs do not improve model weights by mere accumulation.

Communication preference memory (language, chosen tone, teaching depth, humor/mute settings) is separate from professional evidence and cannot be inferred wholesale from raw dialogue. Do not claim permanent learning from a single exchange.

## Voice and Galaxy presentation

Vabes is the conversation front door and mentor. A future specialist-call UI may show a selected hero, confirmed availability, one active voice turn, and a concise Vabes synthesis. The owner reports a Luna-derived voice layer already supports conversation; do not mark per-hero calling complete until the functional owner verifies routing and events. No visual hero response is fabricated on an unavailable route.

Display goal, current owner, revision, tests, review, blocker, result, executor/model availability and source of a reused answer from actual adapters. Full crew, hybrid and hub-only views are presentations of the same work. Small current hands can remain in the first concept pass: gaze, torso, port light and display convey meaning while hand rigs are improved separately. On low-end hardware, drop decorative frames and audio before status or controls.

## Bounded implementation handoff

The first slice covers one real task intake, plan, implementation/worker binding, report transfer, independent review with pass or actionable return, revision retry and truthful owner summary. Exercise an unbound specialist and a missing receipt. Use isolated fixtures without provider calls. Do not change live Home/cycles while their current release gate applies. A frontend-only visual node insertion cannot create a job.

Acceptance evidence: one revision-linked result and independent verdict; returned findings do not auto-approve a new revision; reserve calls obey a stated need and actual limits; local knowledge answer names source/validity; all three map views preserve facts; reduced-motion/text-only still tell the same story. Measure time-to-result, first-pass review acceptance, reopened work, check evidence, model calls and validated cost separately from animation quality.

The follow-up character/relationship specification will expand individual manner, pair/group scenes and owner interaction after this operating model is settled. Existing character documents are inputs, but owner clarifications about the eight baseline and Ada's technical deputy role take precedence for this Galaxy composition.
