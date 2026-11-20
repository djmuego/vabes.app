# Codex start here — module readiness calculation

Manual assignment, 2026-11-19. Read [BOARD](../BOARD.md), active file claims, [readiness audit](../.business/modules/plan-api.md), and [the owner workflow](<../.business/План Vabes — архитектор, голос и модули.md>). The first deliverable is a small verified proposal or isolated patch for one calculation failure, not a new dashboard.

Use concise English for agent coordination and technical handoffs. Write shared human-facing documentation and the owner's summary in Russian.

Inspect `app/lib/plan-evidence.mjs` and its existing tests. Reproduce the known case: three equally weighted planned slices, one accepted, one under review, one with no evidence. The current max-stage behavior can mark the entire module accepted. Establish which entries in the map are exact IDs or legacy prefixes before choosing a migration or calculation. The target projection distinguishes accepted, verified, released and unknown scope. It never uses one matched slice to claim the whole module, and a repeated attempt never adds planned work. Unknown remains in the agreed scope and is displayed separately. Preserve compatibility with old maps and never silently turn documentation completeness into progress.

Claim the exact calculation and focused test files only after checking other sessions. An implementation goes in an isolated checkout. Use synthetic fixtures, then a read-only comparison on one named project. Do not rewrite real module maps, backfill historical facts, change the live app, edit `app/index.html` or `app/monitor.mjs`, start cycles or invoke providers. Return old versus new output for the fixture, remaining schema decisions, changed files and test evidence. Independent review before integration.
