# ARCH-SCOPE-1 review 4

Task: ARCH-SCOPE-1
Branch: cursor/ARCH-SCOPE-1
Base: 5f97c9c01271607285f67fd26a45d0251ef41116
Head: ab153098440b559f4e45d22921a6cc97cc1c6e75
Reviewer: Lane-S
Review form: STRONG, fourth round, short form against review 3 (Lane-C)
Worktree: .worktrees/_review-B at the head (rev-parse checked); clean after every mutation was restored.

## Range diff and scope

`git diff be1c404 ab15309` touches three files only: app/lib/planning-architect-cli.mjs (2 lines), app/lib/planning-architect-cli.test.mjs (+5), app/lib/vabes-mcp-board-status.test.mjs (+27/-3). No app/index.html, no coordination file, no lane runner.

## Validation

- Focused (board-status, planning-architect-cli, builtin-server, workspace guard, actions): 47 tests, 47 pass. Output `.worktrees/_review-B/.tmp/audit/s-focused.tap`.
- Whole app suite inside `app\`, Node 24, machine slot `vabes-s` acquired and released: 1590 tests, 1586 pass, 0 fail, 4 skip. Control list `probe-app-2200-fail.txt` is empty: 0 net-new. Output `.tmp/audit/s-suite.tap`.
- No live board request, no owner-present smoke.

## Review-3 blockers

| Blocker | Closed by | Result |
|---|---|---|
| 1. MCP config vs prompt boundary | planning-architect-cli.mjs:512-516: the config is created only when `channel === 'claude' && variant !== 'owl'`; guidance follows the config (`if (channel === 'claude' && mcpConfigPath)`). Test planning-architect-cli.test.mjs:229-231 asserts no `--mcp-config` argument for the owl variant. | Closed. Mutation "owl gets config again" fails the owl case; mutation "guidance off" fails the RU/EN and placement cases. |
| 2. Cycle row values | vabes-mcp-board-status.test.mjs:76-89: `assert.deepEqual(view.cycles, portfolioCycleRows)` with exact name, role, vendor, state, project, number; sentinel words added to the no-leak regex. | Closed. Mutations name erased, role<-vendor and an added `launcher`/`logPath` key each fail the suite (the last by strict deepEqual on the extra keys). |
| 3. Hidden cycle equals missing | test at :126-132: `deepEqual(hidden, missing)` and `deepEqual(hidden.cycles, { vabes: [17] })`. | Closed. A mutation that adds a flag only when the number exists outside the scope fails `status list scope hides foreign cycles`. |
| 4. Task answer project name | test at :157-168: fixture with key `pulsatoria`, name `Катюша Help`; `deepEqual(result.project, { key, name })`. | Closed. Name replaced by the key fails. |

## Mutation checks (all restored)

Caught: cycle name erased; role replaced by vendor; extra launcher/logPath fields on cycle rows; owl receives the MCP config; guidance injection disabled; project_tasks name replaced by key; hidden-only presence flag.
Survived: a flag added to both the missing and the hidden path (line 198 and 203): that does not break the equivalence and is not a defect. Line 203 (lane in scope, project not) is not reachable from the tests; non-blocking.

## Remaining defects

None blocking.

Non-blocking: the cycle fixture carries no sentinel path/log values (review 3 FIX 2 asked for them); strict deepEqual on the exact rows covers the leak case for any added key, so no mutation survives. Task-file items 1-8 stay as in review 3 (all Done there; the four Partial rows are closed above).

VERDICT GO
