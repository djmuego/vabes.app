# Galaxy frontend readiness and acceptance map

Second documentation review: 2026-11-02, Asia/Bangkok. This file makes the large brief actionable without turning it into a second task queue. R-codes below are requirement references only; use the existing canonical feature/task IDs for execution.

## Start here before claiming implementation

1. Read `01-master.en.md`, fresh BOARD and `.dispatch/START-HERE.en.md` from the verified source root. The second review found real source at `D:/project/vabes.app`; `D:/project/vibes.app` was this desktop session's tooling workspace. Do not globally rename paths or assume plans are copied into worktrees.
2. Observe the chief architect's `FREEZE-HOME` gate. At second review, no release was established by this documentation audit. Inventory, contract design and documentation review can proceed. Affected implementation slices wait for the documented chief-architect release; do not ask the owner a routine GO question or infer release from this file.
3. Preserve primary runtime state. No stash/checkout/switch/reset/restore/merge/rebase/clean in the primary. Source implementation belongs in a claimed isolated worktree after the gate. Coordination notes are append-only or narrow in-place edits, never overwritten from a worktree copy.
4. Choose one bounded deliverable, declare owned files and input contract, and coordinate generated-source owners. Do not start every prompt in 06 concurrently on shared Home files.
5. Confirm the adapter contract with the functional workstream. Missing backend persistence or events become explicit unsupported/draft/unknown views; do not create substitute functional behavior in frontend code.

## Requirements and observable acceptance

Every row is documented, not claimed implemented or runtime accepted.

| Ref | Requirement | Primary specification | Acceptance evidence |
|---|---|---|---|
| R01 | Independent ship/hero/hub/display/badge/background/effect objects | 01, 02, 03 | Swap each individually; IDs/bindings/history preserved |
| R02 | Sphere/tree/other shells with stable ports | 02, 03 | Two shells, identical logical channels, correct socket conversion |
| R03 | Independently placeable information display | 02, 03 | Attach inside hub, detach to canvas, source unchanged, long text readable |
| R04 | Prepared emoji pack as an addable indicator | 02, 03 | Same event badge follows chosen object or independent placement; unknown fallback |
| R05 | User-selectable lightning/beam style and palette | 02, 03 | Effect style swap preserves endpoints and channel meaning; non-color labels |
| R06 | Real cycle correspondence | 02, 04 | Task/run/attempt trace maps actual producer events; no job inferred from motion |
| R07 | Readiness versus topology versus lifecycle | 02 | Saved edge can be unbound; HOLD and cancellation are distinct from failure |
| R08 | Arbitrary validated agent instances and stable cast | 01, 03 | Current nine identities preserved; fixed renderer counts exposed rather than hidden |
| R09 | Specialty templates, add/remove skills | 02 | Instance config summary, conflicts/prerequisites and draft/applied distinction |
| R10 | Per-agent supported provider/model choice | 02 | Actual capability feed, unavailable reason, no implicit purchase/start |
| R11 | Attractive presets and manual composer | 02, 05 | Preview/apply/undo on desktop/mobile; pinned/manual objects respected |
| R12 | Groups and reusable visual blocks | 05, 08 | Declare external inputs/bindings, copy/version behavior; one undo |
| R13 | Port compatibility and route geometry | 02, 04 | Endpoint/particle route tests under drag/pan/zoom/resize/panel changes |
| R14 | Shared motion library and skin adaptation | 03, 06 | Two anatomies, bounded action set, contacts, cancel-to-stable pose |
| R15 | Pair scenes and ship visits | 03 | Partner lease, prop/socket sync, interruption and cleanup; work remains visible |
| R16 | RU/EN/fictional voice identity | 03 | Existing bank mapping, one speaker, captions, quiet defaults; no new paid synthesis |
| R17 | Audience, experience, depth and tone independent | 03, W104 | Adult novice and expert teenager cases, child/gentle substitutions, no permission change |
| R18 | Graphics profiles and resource constraints | 02, 03, 04 | Minimal/Balanced/Beautiful/Custom, shared clock, measured cost and disposal |
| R19 | Background/world themes | 03 | Static fallback, contrast, anchoring, viewport rules, no binding/layout changes |
| R20 | Orchestrator-generated map composition | 05 | Validated revisioned/idempotent patch, visible planned entities, undo and pinned regions |
| R21 | Safe preview and historical inspection | 05, 08 | Live/recorded/fixture modes distinct; previews cannot start/rerun/resume workers |
| R22 | Migration, bounded import/export and recovery | 02, 04 | Old scenes survive, unknown records recoverable, secrets/domain deletion excluded |
| R23 | Accessibility and small screens | 01, 02, 04 | Keyboard/touch/list alternative, reduced motion, readable status without colors |
| R24 | Source ownership and delivery truth | 01, 04, 06 | Authored source vs generated bundle vs served build vs owner acceptance reported separately |

## First review deliverable

Use the current source snapshot to produce: a module/owner inventory, graph schema proposal, port/type compatibility table, event mapping table, migration fixtures and an exact file-claim plan. Resolve the hub-versus-architect identity first. Reconcile hero ID validation across modules and the fixed helper count before promising arbitrary cast sizes.

Do not enlarge W110's existing approved hero-production batch to Adam merely because the current registry has nine. Correct its stale lookup reference in a bounded documentation slice; define any additional hero package as separately scoped work. Preserve historical jobs and already accepted deliverables.

## Producer contract to settle before event wiring

For each event source record producer/version, streamId/epoch, sequence scope, stable event ID, task/run/attempt relationships, type-to-state mapping, timestamp semantics, freshness rule and public evidence fields. Define occurredAt (producer), observedAt (adapter) and receivedAt (browser); null means unavailable with a reason. Wall-clock skew must not override a producer's causal order. Deduplication and gap recovery cannot depend on display animation timing.

Required cases: queued, assigned/running where supplied, review, blocked, held, cancellation requested, cancelled, failed attempt, successful retry, completed-but-not-accepted result, accepted result, offline and stale/unknown. Collapse unsupported distinctions into an explicit unavailable/unknown label rather than guessing. A graphical HOLD status is not permission to clear an actual HOLD.

Evidence inspector states: absent, empty, redacted, unavailable and stale differ. Prefer bounded public summaries/references; do not stream full logs, credentials or private reasoning into layout persistence. Use source/target and selected run/attempt to explain a line. No browser-side claim that matching port colors establishes operational compatibility.

## Verification strategy

Documentation validation checks links, source references, current registry and conflicting statements. It does not run app tests or prove runtime behavior. Implementation validation then uses meaningful contract/migration fixtures, interaction checks, resource profiling and served-artifact identity for the exact released slice. Never use real providers, live loop control, surprise audio or another project's state as a test side effect.

Report stage status separately: documented, contract agreed, source complete, isolated tests passed, served integration verified, owner visually accepted. Existing counts such as eight layouts, eight-actor staging, nine canonical identities and number of model processes describe different quantities.


## Extended evidence for existing requirements — 2026-11-03

This supplements existing requirement references rather than adding another task queue.

| Existing ref | Added evidence |
|---|---|
| R06/R07 | report sent, delivered, received, reviewed and accepted differ; visual completion cannot manufacture facts |
| R14/R15 | two-skin directed console/report sample; shared partner/channel lease; interrupted pair/group recovery |
| R16/R17 | independent agent/user language, quiet fictional speech, repeat suppression, compatible professional/playful views |
| R18/R19 | full/hub-only/hybrid share facts; weak-device profile and distinct-asset resource measurements |
| R21/R24 | only accepted clip versions in normal playback; lab/source/runtime/owner states remain separate |

Detailed cases and first-slice sequence: [09](09-event-choreography-and-scenarios.en.md). Candidate graph/animation tools, licensing boundaries and prototype decision: [10](10-foundation-and-animation-options.en.md). No new runtime proof is claimed.
