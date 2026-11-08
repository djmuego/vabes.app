VERDICT: GO-SEC cursor/PROJECT-PLAN-PAGE 6bff5f84a2510830af4f7dd992bb5f6f65d46a4b

# Review PLAN-2-WIRE (S, 2026-11-04)

Scope: 6bff5f8 on top of 77bf09a (PLAN-2). Adds `planResponseForProjectWithEvidence` in `app/lib/monitor-plan-api.mjs` (board/owner-answers path resolution + `applyEvidenceToPlanView`), and mounts `GET /api/plan` in `app/monitor.mjs` (+8 lines).

- npm test: 128/128 pass (worktree of exact sha, node_modules junction).
- Mutation: `mergePlanEvidenceIntoResponse` made to return planBody unconditionally -> 2 tests fail (board merge, estimate-stays mutation). Reverted, tree clean.
- SEC checklist: route checks `x-loops-token` and loopback Origin before any file read (same gate as /api/report.pdf); paths come from `cfg.projects` (owner config), not from the request; the only request input is the project key, looked up in cfg.projects (unknown -> 404). No secrets read/logged, no network, no process control, no CLAUDE.md floor touched. Reads BOARD.md / OWNER-ANSWERS.md / modules.json read-only.
- Fail-soft: missing/invalid modules.json, no board and no owner file -> returns the estimate view unchanged.

Nits (non-blocking):
- Route gate itself (403 without token) has no test; wiring tested only through handlePlanApiGet.
- Sibling/parent BOARD.md fallback may pick a board of a different repo if statusFile lives in a nested dir; mapDocs `includes('board')` is loose.
- `monitor.mjs` is a frozen-file touch: transplant of the 8 lines into the primary is an integration item (ENGINE-INTEG window), not done by S.
- Superseded in practice by 17878c1 (PLAN-2-FIX, already GO); runtime unverified.

POST-REVIEW OPUS (route/permissions area).
