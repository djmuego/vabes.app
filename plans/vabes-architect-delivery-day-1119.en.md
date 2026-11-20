# Vabes architect delivery day

Date: 2026-11-19. Execution brief for manual sessions and the Vabes architect. This is a proposal for sequencing and acceptance. Consult the current BOARD, active exact-file claims, queue, applicable owner rulings, and applied baseline before dispatching. Confirm candidate revisions at dispatch time.

Use concise English for agent-to-agent prompts, internal implementation plans, review notes, BOARD entries, and handoffs. Include concrete evidence, blockers, and next actions. Write owner and team documentation, user guides, and the owner's summary in Russian. Preserve existing document and interface languages when editing.

## Outcome and boundaries

Primary owner scenario: call main Vabes, discuss a project/module, interrupt and continue, turn the result into one reviewable task, and see the outcome. Keep the existing project architect as the accountable plan owner. A project call, the main call, and a cycle are distinct execution contexts. Project history and the role survive a provider switch. Preserve one project-architect conversation with a compact Plan view and a full Chats view; that UI consolidation can follow this slice.

## Owner decisions for product behavior

- Develop in complete, usable modules. A roadmap can show the whole scope and dependencies. Implementation proceeds one module at a time until its acceptance, then the next begins. Parallel execution is an explicit exception for independent modules with separate write ownership and no shared migration, contract, or release dependency. A shared prerequisite may be its own bounded module with a user-visible acceptance condition.
- The owner selects models manually only for conversations with main Vabes and project architects. The accountable architect picks models for execution, independent review, and supporting roles from the project's allowed provider/model pairs. Higher-capability models produce the plan and acceptance criteria; economical models implement from a prepared brief. If an implementation fails the same criterion repeatedly, improve the brief or escalate that piece to a stronger model with the reason recorded.
- In Plan, the owner selects a ready module to begin. Show the candidate tasks, dependencies, profiles, and release target before enabling the action. If the module lacks an acceptance rule or is blocked, show the missing prerequisite. A launch is an explicit action and must deduplicate double clicks. Queueing and starting a cycle must remain observably distinct.
- End-to-end sequence: scoped plan → implementation → independent review → fixes → local build and tests for the reviewed revision → deploy to the approved target → post-deploy smoke → accepted. Record build and deployment evidence separately. If the published smoke fails, leave the module open with a concrete blocker and recover using the approved procedure. A sign-off on a different revision cannot close the module.

Deliver one reviewed candidate, with focused checks and detailed evidence. One day is a timebox. The full streaming, multi-provider MCP, and orchestration rollout may span further reviewed candidates. Backend launch, provider changes, use of paid API keys, real cycle commands, and applying the candidate need their respective existing owner controls. Use local fixtures for failure and quota cases. Do not replace active worktrees, touch live configuration, or stop running cycles as a side effect of preparing the candidate.

## Current inputs to reconcile

- The BOARD records `rc-aud-5` as READY. Read the current applied baseline before selecting a base. Confirm the conversation service and page wiring under the intended feature flag.
- `VOICE-1` was returned for unintended forwarding of stop words, deaf listening after a sphere tap, and unsaved settings. A reworked head is READY. Re-review that exact head. Reuse it instead of writing a second interruption controller.
- `ARCH-CHOICE-1A/B` first heads failed review: model choices leaked to fallback providers, actual chat IDs were omitted, and the UI opened the wrong chat's selector. These are prerequisites for reliable per-chat selection. Rework before inclusion.
- `ARCH-SCOPE-1` obtained a GO in review. Verify integration and installed status separately. `ARCH-EQUAL-1` is a plan for giving more routes the same local read tools and a bounded task writer.
- The current Work/Advice chip can be rebuilt as Advice while the request still reads the stored mode. Confirm in a page test, then synchronize the new element with the active chat's mode. Keep separate from provider and permission changes.
- `OWNER-CMD-1` was returned because ordinary speech could be swallowed as a command. Keep voice cycle commands outside this pilot. Explicit status queries and task drafts are sufficient.

## Project maps and portfolio review

Each active project architect maintains the project's own canonical map. Use the project's existing plan and module inventory. Record the goal, product areas, named modules and dependencies, current owner, implementation, independent review, release and owner acceptance separately. Attach current evidence and dates, the next eligible module with its acceptance criterion, and the specific decision or dependency for blocked work. A cycle status describes execution; an audit by itself is not a release or acceptance receipt. During the first pass, request read-only maps with source links before modifying project documents.

The chief architect checks each map against its actual project plan, BOARD and live cycle data with the authorized MCP scope. Return specific discrepancies and corrections to the responsible architect, preserve one canonical plan per project, and report portfolio dependencies and next eligible work. Collect maps for Vabes (Adam), Katusha Help (Eva), WebMoon (Ada), Red Hub (Big), and Luna (Sofa). Luna remains in scope for mapping and review. Schedule its implementation when capacity is available. Sofia has already reported. Project architects keep their own scope. Chief review can request corrections without starting a cycle or changing release state.

## Work order and writers

| Order | Unit | Writer / independent review | Required outcome |
| --- | --- | --- | --- |
| 1 | Baseline, claims and `VOICE-1` re-review | Codex integrates evidence; Fable reviews the interruption contract. The owner names a manual implementation writer or the current queue writer resolves the exact blockers. | Confirm the compatible candidate; synthetic speech/delay tests and real acceptance checklist.
| 2 | Work/Advice chip and per-chat route correctness | One UI writer, ordered behind active `app/index.html` ownership. Cursor can reproduce the chip bug and check the page wiring before changes. | Two named chats under one project retain independent engine/model settings; selected mode remains visible and matches the request. Provider model IDs never cross into another engine.
| 3 | First sound and interruption | One voice writer integrates stream events with the existing voice controller. A separate reviewer verifies cancel and echo cases. | Measure stages; play the first complete phrase before the full answer completes. Stop audio and invalidate old-turn events on interruption; preserve the user's next phrase.
| 4 | MCP read parity | One adapter writer owns the first missing route; another agent reviews the declared tool boundaries. Reuse `ARCH-SCOPE-1` and `ARCH-EQUAL-1`. | Compare the same project status across Claude, then Codex, then Cursor. Detect missing tools, invalid routes and scope mismatch clearly. No provider-dependent mutation in the pilot.
| 5 | Conversation to one reviewable task | One queue writer in an isolated test project; separate reviewer. | Draft includes project, module, acceptance and evidence links. Idempotent enqueue, exclusive claim, independent review bound to a result revision. Result appears in main Vabes and the project plan.

Manual split proposed to the owner: Codex owns integration and the call/UI fixes that the owner assigns for the manual sprint. Fable reviews role, storage, routing and failure behavior independently. If the owner assigns Fable implementation, give it one backend slice in a separate worktree and assign a different reviewer for that slice. Cursor retains the existing lane's claims and can inspect the UI or implement a separately assigned unit. The standing automated lane allocation in `LANES-RUN.en.md` remains the workflow for automated cycles. Record a manual ownership change before two agents edit product code. Generated output and its source belong to the same writer. Standard report: base, exact files, outcome, head, focused checks, risks and remaining owner acceptance.

### File ownership starting points

- Voice/stream: `app/lib/chats-voice-controller.mjs`, `app/lib/chats-voice-integration.mjs`, `app/lib/chats-tts-client.mjs`, `app/lib/conversation/`, and the relevant focused tests. Claim `app/index.html` and `tools/build-chats-hub.mjs` only for the actual integration, after existing claims are released or assigned.
- Chat mode/model controls: `app/lib/architect-cli-mode.mjs`, `app/lib/planning-architect-cli.mjs`, `app/lib/chats-hub.mjs` and current `ARCH-CHOICE` scope. Use the reviewed exact file list and serialize overlap with voice and MCP. Verify the normal form and generated embed, plus browser behavior with a stubbed transport.
- MCP: `app/lib/architect-mcp-config.mjs`, `app/lib/planning-architect-cli.mjs`, `app/lib/vabes-mcp-builtin-server.mjs` and exact tests from `ARCH-EQUAL-1`. Add the task writer as a distinct unit based on the existing action and queue conventions. The source identifies likely areas; expand claims only after inspection.

## Model policy and speed

- The owner defines the allowed provider/model pairs and picks the model used in main and project architect chats. The architect assigns the task profile and model for subordinate roles and cycles and records its reason. **Architecture** uses a stronger model for design/spec and hard tradeoffs, **Implementation** uses a lower-cost model for bounded work with explicit acceptance, **Review** uses an independent appropriate model, and **Call** prioritizes a fast first response. Subordinate roles do not require manual model selection from the owner.
- Each provider shows its own compatible models; route, model, and supported reasoning effort are validated together at save and submit time. Hide unsupported effort controls. An optional preference for fast conversation controls the call profile, concise spoken output and streaming. It must not claim to change a vendor's latency. Iteration pause and timeout are separate cycle settings.
- Fallback chooses the next provider's own model and effort. Keep the same project, chat, role and permitted tools. Record the attempted route and actual model. Do not retry a completed effect. Reused task/request IDs must be idempotent. If every allowed subscription route is unavailable, show a reason and keep the draft and conversation.
- Baseline: current Cursor planning adapter pins Composer 2.5; Claude/Codex planning calls use defaults in the checked route, and managed Codex cycles can already store a model. The main chat's provider dropdown is insufficient evidence that arbitrary model or effort controls are shipped. No paid API fallback without a separate owner decision.

## MCP live acceptance, ACP sessions and Code Mode

Owner discussion on November 20. Three complementary layers: Vabes owns chat and project identity; ACP is an optional interactive client-to-agent session transport; MCP exposes authorized tools. Code Mode is an optional tool discovery and composition pattern on top of the same MCP/tool boundary. Adopting the pattern does not require hosting private Vabes data on Cloudflare.

1. **MCP live acceptance first.** Scoped read candidates for Claude, Codex and Cursor have independent offline GO entries in BOARD. Installed Claude previously called a fixture MCP; the integrated live chat routes still need acceptance. Start in the Katusha Help project's architect chat in Advice on Claude. Ask for the current cycle states from the board and compare each state and timestamp with the direct board snapshot. Require the actual tool trace, not a plausible answer based on chat history or a stale project status note. On the same project chat verify a harmless read of another project is refused, then confirm the chief can read both authorized projects. Repeat on Codex and Cursor. Cursor's fixture GO does not verify the installed client's isolation from the user's global MCP servers. Prove that before relying on the project boundary. Keep this pilot read-only.
2. **ACP pilot for one interactive architect.** Keep the existing CLI route available during the pilot. Add an opt-in transport adapter for one supported client and tie a session to the Vabes chat, project, registered folder and permitted MCP endpoints. Prove prompt submission, incremental text and tool updates, cancellation during a reply, a clean next turn, isolation and truthful fallback. Persist Vabes conversation ownership and restore only compatible agent sessions. Measure time to first text and cancellation. Audio playback interruption and time to first sound have their own voice acceptance, since ACP cancels an agent turn and the UI owns microphone and audio behavior. Estimate: half to one engineer-day for one adapter prototype if authentication and capabilities already work, two to four engineer-days for a reviewed, reliably cancellable single-route pilot. Estimate additional clients after the capability probes.
3. **Code Mode only after measuring tool overhead.** Keep a small direct tool set for frequent status questions. If Vabes accumulates enough GitHub and other service tools to affect context or latency, try on-demand catalogue discovery and compact results first. Measure schema/context tokens, time to first reply, task accuracy and actual tool calls on identical requests. If composing many reads still benefits from code, try an isolated read-only runtime with narrowly scoped methods, execution and output limits, and no ambient shell, credentials or unrestricted network. The server enforces project permissions for every operation. Any later write keeps its explicit confirmation and remains auditable. Estimate: up to one engineer-day for discovery and a comparison on the small catalogue; one to two additional engineer-days for a constrained read-only execution prototype if the measurement justifies it.

References: [ACP and MCP](https://agentclientprotocol.com/get-started/related-protocols), [ACP sessions](https://agentclientprotocol.com/protocol/v1/session-setup), [Cloudflare Code Mode](https://blog.cloudflare.com/code-mode-mcp/), [Anthropic tool discovery and code execution](https://www.anthropic.com/research/code-execution-with-mcp).

### Architect composer controls

Owner decision on November 20: place the route, model, and supported reasoning effort at the bottom of the input area in the main Vabes and project-architect chats, beside the existing mode controls. Keep project and application settings as defaults. Explicit choices belong to the individual chat and apply to its next turn; verify isolation across two chats and persistence after switching or reloading. Expose reasoning effort only for route/model pairs that actually support it. An optional fast-conversation preference should describe the real behavior, such as compact streamed answers, without promising provider speed. Executor and reviewer model selection remains the architect's responsibility.

Show the requested provider and the actual provider/model in the reply. Clearly label Auto and its reserve order. The selected project scope, Advice/Work permissions, model/effort and session transport are independent choices. MCP access still follows the selected project authorization. CLI remains the existing transport; the ACP pilot can change the session transport once accepted. Code Mode remains a separate optional tool catalogue/execution strategy. For live acceptance, test scope and routing independently: a single-project MCP result is correct when the chief selected just one project, and two explicitly selected projects must return both. The most recent live chief result still carried only Katusha Help in the request context.

This extends ARCH-CHOICE-1B placement and begins a separate capability-backed effort slice. Reconcile with the shared chat owner before editing UI files. No running-app setting changes were made by this plan update.

### Parallel architect chats

Track outstanding work by the destination chat. Separate project and thread can send while another is busy. The same chat keeps its draft on a duplicate send. Bind replies to the captured chat identity, retain them when the user switches projects, and prevent background completion from changing the current composer, scroll position or audio. Verify out-of-order replies and failures against a controlled endpoint. Keep the existing access checks on every route. Integrate the separate ACP pilot for streaming and turn cancellation after its acceptance and measure Code Mode independently when tool overhead warrants the comparison.

### Project Planning and module readiness

Keep Project → Planning as the module workspace. Its project-architect panel and the equivalent entry in Chats resolve to the same project architect thread and conversation history. Verify shared messages and active identity on both routes and identify the common chat in the interface. Reuse the existing project architect for module breakdown and acceptance criteria.

Maintain one canonical module catalog and stable module identifiers per project. Count the modules included in readiness once, and keep the accepted evidence for each relevant module tied to its identifier. A new conversation, repeated audit, or status report is not a progress event. Project architects propose updates and link the evidence; the chief checks against the project plan and BOARD. The November 20 local calculation for Katusha Help found 33 catalog entries, 31 included in readiness, 56.7% verified and 92.7% written. Translate the written/verified distinction in the interface and preserve the underlying evidence. Verify the formula independently of chat availability or message count.

### Katusha Help readiness check, November 20

The card rounds the verified 56.7% to 57%. The current API reports 92.7% written, 31 visible modules and two excluded modules. Recomputing the same implementation on the current module catalog while excluding dated November 18–20 lines from BOARD and OWNER-ANSWERS gives the same totals, module results and matched slice levels. This is a replay of the current catalog against filtered evidence, not a historical snapshot. There are 943 timestamped AUDIT rows on BOARD in the sampled window. The three READY entries and the one DONE entry for cycle configuration did not move a mapped slice to a higher stage.

Make the project card explain the score before switching formulas. Show written and verified as two explicitly labeled figures, a last score-changing proof with its source or an unavailable state, and a reason when recent activity did not change verified readiness. Keep iteration activity separate. The readiness owner prepares a pure fixture-backed payload and the project UI owner integrates it after the current menu review. Verify a repeated audit has zero effect, qualified evidence changes exactly the intended slice, an unavailable catalog gives no inferred number, and a withdrawn decision is handled by the separately approved revision-aware calculation.

Next, run the new calculation and the existing one side by side on one Katusha module with an approved complete slice inventory. Freeze the exact weights and canonical evidence references for the comparison. Keep the reviewed output and owner acceptance as independent outputs. To move the actual project score, prioritize the documented authorized live acceptance for the sphere, collections and timecodes, then the scoped Telegram and maps checks when their prerequisites exist. The 9c map-provider smoke is a blocked assignment preview example until the service choice and allowed scope are recorded. References for reproduction are the Katusha BOARD, OWNER-ANSWERS and module registry selected by the local plan API.

### Next integration handoffs after isolated acceptance

- **Project UI and browser review.** The scoped legacy-alias verdict is GO at UI revision 77db910, staged page SHA e638982e. Full acceptance is held by the tablet report entry. Provide a visible report entry under the same project at 768 and 820 px. Prove pointer and keyboard access, Back to the same project and module, then give the browser reviewer the exact revision. Keep the shared page under one owner.
- **Cursor monitoring.** Candidate 3115862 fixes the navigation flag and passes connected-empty. Cold start with a failed status read still returns before the project panel is rendered. Provide a fixture using the exact composed page with cold status unavailable and then recovered. The project UI owner handles that boundary; both unavailable and a confirmed empty feed must stay truthful.
- **Readiness.** Fixture payload 73fe4fd has independent evidence-only GO. After the navigation owner accepts the stable page, integrate its written/verified labels, latest supporting proof and reason for a flat score. Verify unavailable versus measured zero and the unchanged 56.7% Katusha bar against the exact source snapshot. Keep the API calculation pinned until the separate revision-aware migration is approved.
- **Materials.** Adapter 7dcd370 and viewer 9667fdb are ready for composition. The viewer owner can reproduce the project-switch case while a document is open and verify cleanup of the old viewer history state. Library scope remains the catalog and assets. Require a fresh project-scoped lookup before opening a document. Reuse the existing catalog and viewer checks on the first composed page.
- **Voice and event sound.** Voice recheck 19ac6f2 and event adapter e9a826c remain pinned handoffs. Replay both only on the next relevant composed page candidate. Verify one sound owner, stop on navigation and no duplicate sound after reload.

## Acceptance gates

1. *Modes and roles:* switch Work/Advice in main and project Chats, submit against a local fake endpoint, rerender and switch dialogs. Label and sent mode agree. A conversation in one role cannot read the other role's private transcript. History returns to the correct project after fallback.
2. *Route and effort:* two chats under the same thread choose different models. Switch Claude to Codex and simulate quota failure. The reserve gets its own allowed model and effort. Unsupported values are absent from argv and the form. The answer names the actual route.
3. *Voice:* stream a long answer through a fixture, produce first audio before final text, then interrupt with speech or sphere tap. Stop words do not become requests, the next phrase is retained, no late segment plays, and no cancelled turn executes a tool. Record repeatable baseline and candidate timing from end of speech to first audio. Owner checks microphone, speakers and echo separately.
4. *MCP and task:* read current project status and a scoped document, refuse an out-of-scope read, create one draft in a fixture/test project, confirm replay does not duplicate it, and accept only the reviewed result revision. Live cycles are not needed for these tests.
5. *Candidate:* run focused checks first, generated artifact parity when applicable, then applicable release gates in the isolated integration worktree. Record results by revision. Defer real call validation to owner-present acceptance; never label candidate readiness as installed behavior.

## Later units, kept in view

Local CPU voice for reading messages; attachment thumbnails, paste and open; interface sounds; one shared architect chat from Plan and Chats; multiple project roots and explicit relink; hidden Windows launch for remaining legacy cycles; accurate module progress from every planned slice. Each receives its own acceptance and exact file claim.

## First assignments for manual sessions

- **Codex:** Read this brief and the current BOARD. Identify the applied baseline and the exact reworked interruption candidate. Review evidence for the next isolated integration, choose one owner-approved slice, and report its exact claim, verification and remaining owner check. If the candidate already contains the behavior, verify it before opening another implementation.
- **Fable:** [Start with the backend task handoff brief](vabes-fable-start.en.md). Reuse the existing proposal path and hand any resulting implementation to a different reviewer.
- **Cursor:** If the chip fix is selected, reproduce Advice/Work in both main and project chats with stubbed transport. Claim the specific UI files, fix synchronization on redraw, and prove that the visible mode, stored mode and sent request agree on both entry points. Keep the pending model-selection or interruption rework on separate claims.

References: [VOICE-1](../docs/audit-2026-11-11/prompts/VOICE-1-barge-in.en.md), [voice timing](../docs/audit-2026-11-11/evidence/VOICE-FAST-1-plan.en.md), [model choice](../docs/audit-2026-11-11/prompts/ARCH-CHOICE-1.en.md), [MCP parity](../docs/audit-2026-11-11/evidence/ARCH-EQUAL-1-plan.en.md), [lane rules](../docs/audit-2026-11-11/lanes/LANES-RUN.en.md).

## Current assignments, November 20 evening

### Codex

| Chat | Assignment |
| --- | --- |
| Project UI | Own the isolated release composition, starting from accepted navigation R2 and its verified voice companion. Accept the exact event-sound patch from its owner and publish one immutable build and application order. |
| Browser check | Independently replay both tablet widths and flags, named-chat Back, reports, parallel chats and monitor recovery against the exact combined build. |
| Chat event sounds | Provide one reproducible patch for the composed build. Verify discreet mic, confirmed-send and event cues, mute, retry deduplication and speech priority. |
| Local playback | Independently verify voice cancellation, late synthesis and interaction with event cues. Verify Grok's background-playback patch separately before adding it to the common build. |
| Readiness | Verify the written/verified card in the staged R2 shell, including the real Katusha 6b/9a reason for the unchanged score and project switching. |
| Library | Verify library assets, routes and catalog entry in a disposable package. After the package dry-run, audit the exact file list and case-sensitive paths for a clean Mac checkout. |
| Add files | Prepare the authorized project-bound document route and in-page return in isolated staging. Keep the existing access guard in force. |

### Grok — local and background message playback

Take the existing reviewed local Piper CPU pilot with the Russian Denis voice as the baseline. The served Vabes page still exposes the ElevenLabs message route and stops message playback when the document becomes hidden. The approved local voice companion also retains that hidden-document stop. Prepare an isolated patch for the message speaker button: local CPU is the default, and ElevenLabs remains an explicitly selected backup, with no automatic paid call.

Keep user-initiated message audio playing when another window or tab is selected or Vabes is minimized. Verify the audio's elapsed playback actually advances while hidden, including when a user switches away while local synthesis is pending. Verify full playback, manual Stop, another message superseding the current one, cleanup on page close, and the existing project-switch isolation. Keep live microphone and call teardown separate. Claim only playback lifecycle files and a fixture, leave sound cues and shared release composition with their current owners, and use no paid API. Pin the exact patch for the Codex voice reviewer. Append evidence to [the Grok operations report](../docs/audit-2026-11-11/evidence/grok-live-operations.en.md) and record the handoff on BOARD.

### Hermes — MCP connection comparison

Compare the actual failing Hermes stdio launch with the known-good control using the same Vabes server file, Node executable, working directory and monitor port. Verify the effective project scope in the child process without exposing secrets. In a single connection, prove the Katusha Help board and tasks are returned, and WebMoon is refused. Capture the first verified configuration or server-version difference, or report that the discrepancy remains unresolved. Leave live settings and cycle state intact. Append timestamped, sanitized results to [the Hermes operations report](../docs/audit-2026-11-11/evidence/hermes-live-operations.en.md).

### Claude Code and Cursor

- **Claude Code, Chat 2:** independently review the exact assignment-preview repair at `276df91`. Verify that missing and inherited declarations stay unknown and that the read-only preview remains unchanged for valid declarations. Record the exact verdict in BOARD. Chat 3 owns any subsequent repair.
- **Claude Code, Chat 1:** the live ACP pilot is owner-accepted. Prepare the supported integration sequence for conversation service, monitor registry and page cancel hook for the existing file owners. The working ACP route remains off pending independent review and release integration.
- **Cursor, Chat 3:** the earlier candidate only updated labels and retained the old project key. Continue from [the verified canonical key rehearsal](../docs/audit-2026-11-11/evidence/katusha-help-key-fixture-1120/handoff.en.md). Inventory remaining real references and prepare a reversible isolated application, preserving four cycle bindings, chat history, Eva, and MCP scope. Do not apply to live configuration.
- **Cursor, Chats 1 and 2:** the terminal and cabinet have fixture evidence; use their existing owner-present Windows and WebMoon acceptance procedures when the corresponding working integration is available. Avoid repeating completed fixture work.

### Proposed rollout before adding another project

The owner has put new project registration on hold. Keep all current work on Vabes and already registered projects. Resume real imports only after the working Vabes release is accepted and the existing configuration has been checked on Mac.

1. Keep the independently accepted horizontal navigation and in-page reports available as the first small, visible release. Verify the exact revision in the owner's working Vabes, including returning to the same project and named chat. Maintain a tested rollback. Keep the release install decision separate from candidate readiness.
2. Accept discreet event cues and offline Piper message playback on the composed build. Test switching windows and tabs, minimizing, finishing playback and manual Stop in the actual desktop shell. Keep voice calls and microphone lifecycle checks separate. Verify the normal workflow on Windows and one Mac checkout from GitHub.
3. Pilot one existing repository end to end. Select its real root, discover the business documents, Obsidian vault and module source, preview each link and module count, explain missing records and conflicting sources, and approve the initial map before assigning cycles. Derive readiness from explicit module evidence. Verify that relinking the checkout on a Mac preserves project identity and does not reuse a Windows absolute path.

## Project settings and architect-assisted setup

The owner needs one **Project settings** screen inside each project. They can configure the project directly, or give the project's architect an instruction such as “Find the planning documents, propose the module map and show what you would change.” Both paths should update the same project settings and use the same permissions and validation.

- **Workspace.** Keep a stable project ID and user-facing name in the existing project registry. Link the actual checkout root on each computer. Store document references relative to that root, validate that they stay within it after resolution, and retain the same project identity when a Windows checkout is relinked on Mac.
- **Documents and planning.** Discover existing business documents, the Obsidian vault, the plan and module catalog. Show discovered, missing and conflicting sources. Let the owner pick, change, remove or pin each source, including ignored paths. Manual pins survive a rescan. Reuse the existing module catalog and evidence rules to compute written and verified readiness. Explain which sources contributed and leave readiness unavailable when the catalog cannot be established.
- **People and cycles.** Assign the project architect and set project permissions, model preferences and cycle constraints. Propose a cycle for a module with an explanation of role, scope, dependencies and exact files. Saving a draft assignment and starting an actual cycle are distinct operations.
- **Architect changes.** Start with read-only discovery and a preview. Show files read, proposed differences, sources and warnings. The owner can accept selected changes, edit or reject them. Permit explicitly scoped routine actions if the owner opts in for that project. Record who applied each settings revision and keep the previous revision available for rollback. Preserve earlier owner decisions and keep deployment and cross-project access subject to their own permissions.
- **First delivery after Vabes acceptance.** Implement only project import and editable source mapping plus the architect's preview. Use an already registered project or disposable fixtures for validation until the owner resumes real imports. Verify a manual document override, missing files, a conflicting catalog, unchanged readiness after an audit, scope isolation and cloning/relinking the same project on Windows and Mac. Add staged assignment and automation after this setup path passes.
