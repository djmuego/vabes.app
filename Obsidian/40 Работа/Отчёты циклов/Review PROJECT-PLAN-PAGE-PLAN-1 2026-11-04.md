VERDICT: GO-SEC cursor/PROJECT-PLAN-PAGE c7162b844babf6d116b8042b235c07ea44bb3ea6

# Review PROJECT-PLAN-PAGE PLAN-1 (2026-11-04, lane S)

Scope: plan-model.mjs (+248), plan-model.test.mjs (+125), monitor-plan-api.mjs, monitor.mjs (+8: import + GET /api/plan). Single commit on loops-main.

## Checks
- `npm test` in exact-sha worktree: 107/107; focused plan-model: 10/10.
- Mutation: weighted aggregate -> unweighted mean in aggregateWeightedPercent -> 2 tests fail; reverted, 10/10 again.
- Security checklist: route requires `x-loops-token === TOKEN` and loopback Origin (same gate as /api/report.pdf); project key must exist in cfg.projects (lowercased); file reads limited to `<dirname(statusFile)>/modules.json|modules-changes.jsonl|modules-history.jsonl`, no user-supplied path segments; no secret read/logged; no network, no process control in tests (fake io).

## Nits / follow-ups
1. monitor.mjs token/Origin gate and the handlePlanApiGet wiring have no test (route test only covers the wrapper); removing the token check would not fail any test.
2. Lookup uses `cfg.projects` (legacy config), not projectRegistry; projects added through the UI will return unknown-project. Confirm intended.
3. `reason: modules.json: <JSON.parse message>` is returned to the client; message can quote a snippet of file content (local, token-gated, low risk).
4. `projects?.[key]` on plain object: keys like `constructor` reach the "project-missing-status-file" branch (harmless 404); prefer Object.hasOwn.
5. `out.state === 'ok' ? 200 : 200` is dead branching.

POST-REVIEW OPUS (route is a new network surface).
