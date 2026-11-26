# Fable start here — Vabes task handoff

Owner handoff, 2026-11-19. Start this as a manual Claude Code session. This document defines work for Vabes itself. The owner’s modular workflow is behavior Vabes must provide to its projects. It does not prohibit separate Vabes implementation or review work from proceeding in parallel on independently claimed files.

Use concise English for agent coordination and technical handoffs. Write shared human-facing documentation and the owner's summary in Russian.

## Read first

1. [Owner plan and decisions](<../.business/План Vabes — архитектор, голос и модули.md>).
2. [Delivery brief and acceptance](vabes-architect-delivery-day-1119.en.md).
3. [BOARD](../BOARD.md), active exact-file claims, and [current automation queue](../docs/audit-2026-11-11/lanes/QUEUE.en.md). Identify the applied baseline and any newer candidate. This manual session does not take an automated lane’s existing claim.
4. Read `app/lib/assignment-proposals.mjs` and its focused tests first. Compare the [architecture parity and task-writer plan](../docs/audit-2026-11-11/evidence/ARCH-EQUAL-1-plan.en.md) and [module assignment contract](vabes-module-assignment-estimation-1110.en.md) against current code.

## Assignment

Own the backend handoff from the main Vabes conversation to a project architect. Codex owns voice and the chat integration review. The first useful slice is one project-scoped, durable assignment proposal from a confirmed conversation context, plus a receipt that the UI can display. Start from the existing assignment proposal and eligibility logic. Verify what already works before adding an API or a second store. The proposal must carry the project, module or task reference, requested outcome, acceptance and the originating chat reference. Existing proposal records must still load. Resolve the target project and permitted role on the server; text from a model does not grant access.

If the capability is already present, produce an exact source and test trace and identify the smallest missing integration seam. If backend code is missing and scope is unclaimed, implement the isolated backend slice with focused tests in an approved separate checkout. Claim exact files first. The expected overlap-free scope is the assignment-proposal code and its focused tests. `app/index.html`, shared voice and CLI files, real project queues, generated embeds and production launch code are outside this assignment. If integration requires those files, leave a narrow interface and handoff to Codex or the current owner.

The first slice must preserve a clear boundary between proposal, authorized enqueue, and running a cycle. The user-selected module is the visible unit; architect model choice for subsidiary agents is a later dispatcher decision from approved models. Use fixtures for two projects and simulated chat actors. Do not call live models from tests, change accounts, stop or start cycles, or apply a candidate to the live board.

## Acceptance

- A valid actor in a registered project can create one proposal and read its receipt. The receipt identifies the project, input chat and intended result.
- The same request ID and same validated input return the same record. Reusing that ID with different input reports a conflict. A retry or double click never creates a second task, modifies another project, or starts work.
- Wrong project or role, a missing module or acceptance condition, and malformed input are rejected with an actionable reason. A denial performs no write. Existing data is read safely, without silently rewriting it.
- Show the focused checks and the exact result. Report any later link to MCP or the queue as pending unless you can prove it at the same revision.

## Return to Codex

Return the baseline/candidate revision, exact claim and changed files, verified entry points, test results, remaining blocker, and the smallest interface Codex can integrate. If this session wrote code, ask a different reviewer to review that exact revision. Do not accept or deploy your own work. If a matching slice is actively owned or practically complete, stop at the verified gap and report it rather than building a duplicate.
