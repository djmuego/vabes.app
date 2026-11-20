# ARCH-SCOPE-1 review 1

Task: ARCH-SCOPE-1
Branch: cursor/ARCH-SCOPE-1
Base: 5f97c9c01271607285f67fd26a45d0251ef41116
Head: 8bd4a369cb0a6bb2704e24521a552e82b7380343
Reviewer: Lane-C
Verdict: NO-GO

The reviewed diff contains the expected MCP status, architect CLI, action and test files (10 paths); it does not touch app/index.html or coordination files. The review worktree was clean after all checks and mutations were restored.

## Scope items

| Item | Result | Evidence |
|---|---|---|
| 1. Separate status scope; fallback to work scope; architect child receives status star while retaining work keys | Partial | Implementation: app/lib/vabes-mcp-board-status.mjs:22, 32; app/lib/planning-architect-cli.mjs:526. Tests: app/lib/vabes-mcp-board-status.test.mjs:63; app/lib/planning-architect-cli.test.mjs:159. The child-env test covers only a multi-project Codex work-mode call, not one/multi/all scopes in both modes. |
| 2. Keep workspace and note access in work scope | Partial | Note guard: app/lib/vabes-mcp-actions.mjs:25, 29; workspace guard: app/lib/project-workspace-file-guard.mjs:47. The note test at app/lib/vabes-mcp-actions.test.mjs:27 catches a status-scope mutation. The workspace test does not set status star; a mutation to prefer VABES_MCP_STATUS_PROJECTS over VABES_MCP_ALLOWED_PROJECTS passed 2/2 tests. |
| 3. Add a sorted, bounded cycle catalog with only status fields | Partial | Mapping and 200-row cap: app/lib/vabes-mcp-board-status.mjs:54, 63. Tests: app/lib/vabes-mcp-board-status.test.mjs:76. The fixture has five projects but only three cycles; no test covers the 200-row cap, exact output keys, or all fixture cycles. |
| 4. Find a cycle by number, return true project and a hint for a wrong project; return missing-cycle numbers | Partial | Implementation: app/lib/vabes-mcp-board-status.mjs:169, 174; schema/handler: app/lib/vabes-mcp-builtin-server.mjs:55, 145. Tests: app/lib/vabes-mcp-board-status.test.mjs:84, 94, 102. A synthetic status with 201 cycles returned all 201 in the missing-cycle suggestion, violating the 200-item limit. |
| 5. Add project keys and names to unknown/out-of-scope project errors | Partial | Implementation: app/lib/vabes-mcp-board-status.mjs:114, 132. Existing assertions at app/lib/vabes-mcp-board-status.test.mjs:43, 138 check only error text. Removing projects from these errors still passed 12/12 board-status tests. |
| 6. Trim and lowercase project keys | Partial | Implementation: app/lib/vabes-mcp-board-status.mjs:14, 16. Test at app/lib/vabes-mcp-board-status.test.mjs:98 checks mixed case only. Removing trim still passed 12/12 tests. |
| 7. Use project names from status.projects[].name | Partial | Implementation: app/lib/vabes-mcp-board-status.mjs:50. Test at app/lib/vabes-mcp-board-status.test.mjs:79 checks one fixture name; it does not verify every answer or distinguish a project name from a cycle label. |
| 8. Add the bilingual architect guidance only to Claude prompts after scope lines | Partial | Implementation: app/lib/planning-architect-cli.mjs:515; helper: app/lib/planning-architect-mcp-status.mjs:3. The helper localization test at app/lib/planning-architect-scope.test.mjs:18 does not exercise CLI wiring; disabling the CLI insertion still passed 21/21 CLI and prompt-helper tests. |

## Task test requirements

| Requirement | Result | Evidence |
|---|---|---|
| Status star exposes all five fixture projects and their cycles; unset status scope preserves work scope | Partial | app/lib/vabes-mcp-board-status.test.mjs:63 uses five projects but only three total cycles. It checks the default board scope, not all three status tools. |
| Cycle list order, fields, 200-row limit/flag, names, and no path/launcher/log/config | Partial | app/lib/vabes-mcp-board-status.test.mjs:76 checks a three-cycle order, one project name and a narrow regex. Mutating the cap from 200 to 201 and adding a configuration field each left all 12/12 board-status tests green. |
| Cycle lookup without project, wrong project hint, unknown cycle numbers, and hidden out-of-scope cycle | Partial | app/lib/vabes-mcp-board-status.test.mjs:84, 94, 102 checks the small fixture cases; it does not bound the unknown-cycle catalog or compare the complete missing/out-of-scope payloads. |
| Mixed-case key WebMoon | Done, with a gap | app/lib/vabes-mcp-board-status.test.mjs:98 checks WebMoon. The separate trim requirement is untested (see scope item 6). |
| Workspace list and project note stay in work scope when status scope is star | Partial | The note case is covered at app/lib/vabes-mcp-actions.test.mjs:27 and catches the status-scope mutation. The required webmoon workspace-list case is absent; the workspace guard mutation survived its existing 2/2 tests. |
| Architect child env has status star and unchanged work scope for one, several and all projects | Partial | app/lib/planning-architect-cli.test.mjs:159 covers only VABES_MCP_ALLOWED_PROJECTS=vabes,luna in Codex work mode. A mutation that removed status star in advice mode still passed 18/18 CLI tests. |
| Prompt guidance is present on Claude and absent on Cursor/Codex | Partial | app/lib/planning-architect-scope.test.mjs:18 tests the helper text only. Disabling its insertion in runPlanningArchitectCli still passed 21/21 relevant tests. |
| MCP still advertises nine tools and cycle requires only cycle | Done | app/lib/vabes-mcp-builtin-server.test.mjs:51, 69; schema at app/lib/vabes-mcp-builtin-server.mjs:55. |
| Whole app suite has zero net-new failures | Done | Node 24, app suite: 1580 tests, 1576 pass, 0 fail, 4 skipped. Base control .tmp/audit/probe-app-2200-fail.txt is empty; no new failing names. Output: .worktrees/_review-C/.tmp/audit/ARCH-SCOPE-1-suite.tap. Focused changed tests: 38/38 pass. |

## Mutation checks

- Replacing the note work-scope check with the status-scope check failed the new note test (1 failure), as required.
- Making the workspace file guard prefer status scope passed its existing tests (2/2); the work-scope boundary has no mutation regression test.
- Changing the cycle catalog limit from 200 to 201 passed all 12 board-status tests. Adding a configuration field to each cycle also passed all 12.
- Disabling the Claude prompt insertion passed all 21 CLI and prompt-helper tests.
- Removing project summaries from error payloads passed all 12 board-status tests. Removing key trimming also passed all 12.
- Making status star conditional on work mode passed all 18 CLI tests.
- Every mutation was restored immediately. The review worktree ended clean.

## BLOCKER and FIX

### BLOCKER 1: Missing-cycle cycle suggestions are unbounded

summarizeCycleStatus returns cyclesByProject for unknown cycles, and cyclesByProject has no total cap. A 201-cycle synthetic input returned 201 suggested numbers. This violates the task's explicit limit of 200.

### FIX 1

Cap the total numbers returned by cyclesByProject at 200 across all project groups, and provide a truncation signal if needed. Add a test with more than 200 cycles and assert no more than 200 numbers are returned.

### BLOCKER 2: Workspace access has no regression check against status-scope widening

The implementation currently checks VABES_MCP_ALLOWED_PROJECTS, but the workspace suite has no status-star case. A mutation that reads status scope instead passed the tests, so a future scope regression would expose files outside the chat's work scope.

### FIX 2

Add a workspace-list test with VABES_MCP_STATUS_PROJECTS='*', VABES_MCP_ALLOWED_PROJECTS='vabes', and VABES_MCP_WORKSPACE_PROJECT='webmoon'; requesting webmoon must return project-not-allowed. Keep the existing note mutation test.

### BLOCKER 3: Cycle output contract and bounds are not mutation-protected

The cycle-list test checks a three-row sample and a narrow path regex. Adding a configuration field or changing the cap to 201 passed all 12 board-status tests. The fixture also does not contain all cycles across the five projects.

### FIX 3

Assert the exact allowed keys for cycle rows and project summaries; test forbidden path, launcher, log and configuration fields; use a fixture with multiple cycles per project; assert the 200-row cap and cyclesTruncated=true beyond it. Keep the error-cycle catalog under the same total cap.

### BLOCKER 4: Architect prompt wiring is not tested

The helper's localized text is tested, but disabling its insertion in the Claude CLI path passed all 21 relevant tests. The requested Claude-only prompt contract is not proven.

### FIX 4

Add spawn-stub integration assertions for Claude advice and work modes: the bilingual guidance is present after scope lines. Assert it is absent for Cursor and Codex, and when the MCP config is not used.

### BLOCKER 5: Architect child environment coverage is incomplete

Only a multi-project Codex work-mode call checks the status and work variables. Removing status star in advice mode still passed all 18 CLI tests; single-project and all-project scopes are also not covered.

### FIX 5

Add table-driven spawn-stub cases for one, several and all project scopes in advice and work modes. Assert status scope is '*' and VABES_MCP_ALLOWED_PROJECTS remains the scope's work keys in each case.

### BLOCKER 6: Helpful error payloads and key trimming are untested

Removing the projects arrays from out-of-scope board and task errors, or removing trim from key normalization, each left all 12 board-status tests green.

### FIX 6

Assert error payload projects contain the in-scope keys and names for both board-status and project-tasks. Add whitespace-padded WebMoon cases for board, project-task and cycle tools, and keep the existing mixed-case case.

VERDICT NO-GO