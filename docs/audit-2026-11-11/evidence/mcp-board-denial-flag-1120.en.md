# Vabes MCP board denial flag

Grok reported the inconsistency in the session. Reproduced it with a disposable loopback server plus the real SDK stdio client and an isolated byte copy of the board tool server. The previously allowed project and unfiltered overview succeeded, but the denied project returned its scoped error body with no MCP error flag. The isolated candidate sets isError from the same error field convention already used by project task and cycle tools. The body and scope are unchanged.

- Candidate: .tmp/mcp-board-denial-flag-1120/vabes-mcp-builtin-server.mjs; SHA-256 1a2ce313f79c94d5807e2dec98b647fc3dc78d7c0bf342678821b72b57940bf7.
- One-line preimage: app/lib/vabes-mcp-builtin-server.mjs; SHA-256 07c1743ad56cc0995cc4be832bfabb1da6d2d885e63f73f91c50c687f30765d.
- Verification: node --check of the candidate and 9/9 node tests from the repository root. The new scope.test.mjs failed before the change on undefined versus true and passed after. Own board and aggregate remain successful, foreign board retains the scoped response with isError, and foreign task/cycle denials still flag errors.
- Handoff: the MCP server owner can independently review and apply the single handler change on the exact preimage when eligible. The canonical file and installed monitor were unchanged.

Hermes's new report shows its explicit-only attempt still denied both projects. The successful narrow local fixture diverges from its launch. The general MCP environment allowlist lacks the setting, but the report alone does not establish that Hermes uses that exact child-env builder. Confirm the actual launcher, then pass only its owner-granted scope, preserving external trust boundaries. Do not widen the general MCP child policy. This candidate does not fix Hermes provisioning. Grok's new report records native-audio coordination, without native playback results. It does not establish current Krokbot monitoring coverage.

# Queue and coverage

- Project UI: release coordination complete, awaiting monitor preimage reconciliation and named packaging owner.
- Browser review: model/route rework NO-GO at ee3731b; next Cursor rework must include the executable engine-menu handler and per-chat default isolation. Browser overlay replay stays with the browser owner.
- Readiness: 9a owner checklist ready, real acceptance still missing. Current verified 56.7 and written 92.7 according to the accepted source reconciliation; recent audit does not change either.
- Library: staged asset inventory delivered, authoritative package/source approval and real Mac check pending.
- Voice and sounds: shared package deliverables handed off. Native playback and installed asset acceptance pending.
- Files: route authorization contract delivered; installed identity/grant binding pending.
- Fable: assignment preview af25c82 has final independent manual GO and awaits integration; ACP handoff remains in progress per BOARD.
