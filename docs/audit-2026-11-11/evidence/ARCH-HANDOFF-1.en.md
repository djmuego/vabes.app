# ARCH-HANDOFF-1 — handoff proposal from a chat to a project architect

Manual session (Claude Fable) under `plans/vabes-fable-start.en.md` and section 1 of `plans/vabes-fable-mcp-vabes-luna.en.md`, 2026-11-19. Source complete and offline tested on a branch. Not integrated, not applied, not owner accepted. The earlier head `d6a9873` was blocked by review (`../reviews/ARCH-HANDOFF-1-review-manual.en.md`); this note describes the rework.

## Revision and claim

- Base: BASELINE `baseline/primary-20261118-2200`, `5f97c9c01271607285f67fd26a45d0251ef41116`.
- Head: `fable/ARCH-HANDOFF-1`, `0e472374c531f21fa3b815fef377696ee8facd76`, worktree `.worktrees/fable-ARCH-HANDOFF-1`. Commits: `c70673e` (record v2 and role policy), `d6a9873` (time-limited claim, superseded), `0e47237` (create-once ledger entry, claim removed).
- Claim (BOARD 2026-11-19T03:37:19+08:00) and changed files, exactly two: `app/lib/assignment-proposals.mjs`, `app/lib/assignment-proposals.test.mjs`.
- Both files are byte-identical at the base and at `rc-aud-5` `b1e9cde`, ARCH-SCOPE-1 `ab15309`, ARCH-CHOICE-1B `52f315e`, OWNER-CMD-1 `c482203`, VOICE-1 `ea3a734`.

## What existed at the base (trace)

- `createAssignmentProposal` / `readAssignmentProposal` / `listAssignmentProposals`: create-only v1 record per project under `.dispatch/assignment-proposals/<requestId>.json`. Focused tests 6/6 pass at the base.
- `evaluateModuleAssignmentEligibility` (`app/lib/module-assignment-eligibility.mjs`): pure validator, 6/6 pass. Untouched.
- Neither module has a caller in `app/` or `tools/`. The only seam is `app/lib/monitor-chat-api.mjs:147-156`: intent `assignment` stores the owner message and answers `planHook: 'not-wired'`.

## What the head provides

`createHandoffProposal(input, origin, deps)` (`assignment-proposals.mjs:366`), record v2:

- `input` — untrusted draft, may come from a model: `{ project, requestId, module, task?, outcome, acceptance[] }`.
- `origin` — set by the request handler from its own routing, never from draft text: `{ project, thread, messageId, allowedProjects? }`.
- `deps` — `{ projects, modules: [{ id, projectKey }], ledgerDir, io?, now?, findMessage? }`. `ledgerDir` is required and has no default.
- Role policy (`checkedOrigin`, line 107): only the `architect` and `project-architect` chats may ask. A project architect stays inside its own project. The main `architect` chat reaches another project only when the server lists it in `allowedProjects`.
- The module must be in the server catalog for the target project (`checkedModule`, line 75). The origin message must exist in the stored chat (`storedChatMessage`, line 125; replaceable through `findMessage`).
- Receipt: `{ v: 2, requestId, project, module, task, outcome, acceptance, origin: { project, thread, messageId }, assignee: 'project-architect', status: 'pending-owner-review', requiresOwnerApproval: true, createdAt, duplicate }`.
- Reason codes (`error.message`, with `error.field`): `unknown-project`, `unknown-origin-project`, `role-not-permitted`, `project-not-permitted`, `invalid-thread`, `missing-module`, `invalid-module`, `unknown-module`, `invalid-task`, `invalid-outcome`, `missing-acceptance`, `invalid-acceptance`, `invalid-origin-message`, `unknown-origin-message`, `invalid-request-id`, `request-id-conflict`, `proposal-too-large`; without a field: `missing-request-ledger`, `invalid-request-ledger-entry`, `invalid-proposal-record`. `request-in-progress` no longer exists.
- v1 records still read and list with their old receipt shape. `createAssignmentProposal` is kept, marked legacy (no role policy), and goes through the same ledger.
- Nothing here queues a task, writes an owner answer, touches a chat or a cycle.

## One owner per request ID (`0e47237`)

The review reproduced that a writer stalled past the claim timeout still published. The claim and every time rule are removed. `storeOnce` (line 287):

1. Authoritative record: `<ledgerDir>/<requestId>.json` holding `{ v: 1, type: 'assignment-request', requestId, project, digest, createdAt }` — no proposal text. It is written to a temporary name and published by one exclusive hard link (`publishOnce`, line 232). That link is the only step that decides which request owns the ID. Nothing is released, aged or reclaimed.
2. Every caller then reads the entry (`readLedgerEntry`, line 242) and compares project and digest (`sameRequest`, line 259). A different request gets `request-id-conflict`, whenever it arrives or resumes.
3. Projection: the full record in the project folder (`projectRecord`, line 270), create-once, compared when it exists, carrying the owner's `createdAt`. If a write fails after step 1, the ID stays owned and the next identical call restores the project record and returns it with `duplicate: true`.
4. Settled cases are answered before any write: an existing ledger entry, an existing record in the same project (records stored before the ledger have no entry), and the same ID in another project's folder.

Why a stalled writer cannot publish twice: a writer paused before step 1 finds the entry on resume and loses; a writer paused after step 1 already owns the ID and every other request is refused at step 2. There is no state in which two different requests both pass step 1.

## Checks at `0e47237`

- Focused: `node --test app/lib/assignment-proposals.test.mjs app/lib/module-assignment-eligibility.test.mjs` — 27 tests, 27 pass, 0 fail (Node 24.20.0). The six base test bodies are unchanged; their fixture gained `ledgerDir`.
- Slow writer (`assignment-proposals.test.mjs:555`): the review's reproduction on the new store — request A is stopped at its publishing link, every file is aged by an hour, request B with the same ID and another project runs, A resumes. B succeeds, A gets `request-id-conflict`, one proposal exists, A's project is not written to. `:579`: A stopped after publishing; B is a conflict, an identical twin is answered as a replay, A completes.
- Same-input replay and changed-input conflict under overlap (`:489`, `:496`, `:503`): the module is synchronous, so the second request is run whole inside one file-system call of the first, at every one of its calls, for another project, for changed content and for the identical request. Exactly one creates; a rival is a conflict; a twin gets the same receipt; the ledger holds one entry and no leftovers.
- Failed write (`:620`, `:638`): before publication — nothing remains and the same request then creates the record; after publication — the ID stays owned, another project and changed content are refused with no write, and the same request restores the record with the original time. Damaged ledger entry (`:670`): the ID is blocked, nothing is overwritten.
- Refusals attempt no write at all (file-system calls are recorded): `:273`, `:316`, `:638`. Missing or relative `ledgerDir`: `:316`.
- Mutation run by the author, 31 mutations, 31 caught; owning the ID per project instead of globally makes the overlap tests fail. The author's own run is not a review.
- Not done: no run with two real processes, and two half-finished requests are not interleaved step by step. The argument above rests on the exclusivity of one hard link on one volume.
- Whole app suite (`cd app; node --test --test-reporter=tap`) at `0e47237`: 1587 tests, 1583 pass, 0 fail, 4 skip, one run; +15 tests against the control of the base (1572, no failure); 0 net-new failures.

## Smallest interface to integrate (Codex or the owner of `monitor-chat-api.mjs`)

    createHandoffProposal(
      { project: target, requestId, module, task, outcome, acceptance },
      { project: resolved.key, thread, messageId, allowedProjects: scopeKeys },
      { projects, modules, ledgerDir },
    )

- `ledgerDir`: one folder for the whole installation, outside every project, on a local volume that supports hard links; suggested beside the project registry (`%LOCALAPPDATA%\Vabes\assignment-requests`). Every process that creates proposals must be given the same folder. Do not delete entries: an entry is the ownership of its ID.
- `messageId` must be stable across retries: confirm against a message that is already stored and do not append a new chat message per click.
- `modules`: for example `loadPlanFromDispatchDir(dispatchDir).modules.map(m => ({ id: m.id, projectKey: key }))`. Not verified at this revision.
- `allowedProjects`: the architect scope keys the server already resolves (`resolveArchitectProjectScope`, ARCH-SCOPE-1). Not verified at this revision.
- Project keys must be the exact registry keys in lower case (`/^[a-z0-9][a-z0-9_-]{0,63}$/`).
- With `chat.serviceV2` on, pass a `findMessage` that reads the conversation event store.
- Suggested status mapping: `unknown-*` 404, `*-not-permitted` 403, `request-id-conflict` 409, other reason codes 400, anything else 500 and safe to retry with the same request ID.
- Receipt view: `readAssignmentProposal` / `listAssignmentProposals` read the project folder only.

## Pending, not proven at this revision

- No HTTP route, no MCP tool, no page wiring. `planHook` still answers `not-wired`. The write path must stay out of MCP until this head has a review verdict.
- No link to a queue and no start of a cycle. Authorized enqueue needs its own create-once record that names the proposal `requestId` and digest.
- The `task` reference is checked by shape only.
- A request that failed after publication and is never retried leaves an owned ID with no visible project record. It executes nothing; a sweep that restores such records can be added with the integration.
- Review by a different reviewer of exactly `0e47237` is requested on BOARD. The author does not accept or apply this work.
