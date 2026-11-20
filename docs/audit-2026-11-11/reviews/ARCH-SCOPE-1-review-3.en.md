# ARCH-SCOPE-1 review 3

Task: ARCH-SCOPE-1
Branch: cursor/ARCH-SCOPE-1
Base: 5f97c9c01271607285f67fd26a45d0251ef41116
Head: be1c404defa9e9a409ab70008466b7e21145683b
Reviewer: Lane-C
Review form: STRONG, third-round rework short form
Worktree: .worktrees/_review-C; clean after tests and all temporary mutations were restored.

## Range diff and scope

The git range-diff shows commits 1 and 2 unchanged from review 2; this head adds commit 3 (be1c404) for the review-2 fixes. The base-to-head diff has 11 paths (10 modified, one added), all expected app/lib modules and tests. No app/index.html, coordination file, or lane runner changed.

## Validation

- Node 24 focused changed-module suite: 49 tests, 49 pass, 0 fail. Output: .worktrees/_review-C/.tmp/audit/ARCH-SCOPE-1-focused.tap.
- Node 24 full app suite in the machine slot: 1,589 tests, 1,585 pass, 0 fail, 4 skipped. Control list probe-app-2200-fail.txt is empty; 0 net-new failures. Output: .worktrees/_review-C/.tmp/audit/ARCH-SCOPE-1-suite.tap.
- No live board request or owner-present acceptance smoke was run.

## Scope items

| Item | Result | Evidence |
|---|---|---|
| 1. Separate status scope and preserve the architect's work scope in both child environments | Done | app/lib/vabes-mcp-board-status.mjs:37-47; app/lib/planning-architect-cli.mjs:527-529; six scope/mode cases at app/lib/planning-architect-cli.test.mjs:235-270. Status/work-scope mutations failed focused tests. |
| 2. Keep workspace files and project notes in the work scope | Done | Workspace check remains on VABES_MCP_ALLOWED_PROJECTS at app/lib/project-workspace-file-guard.mjs:45-50; note check and status-variable removal at app/lib/vabes-mcp-actions.mjs:24-35. Status-star regressions are covered at app/lib/project-workspace-file-guard.test.mjs:45-61 and app/lib/vabes-mcp-actions.test.mjs:27-40; both mutation checks failed. |
| 3. Return a sorted, bounded cycle catalog with only the allowed fields | Partial | Mapping, sorting, and cap at app/lib/vabes-mcp-board-status.mjs:64-81; same-project order and key/cap tests at app/lib/vabes-mcp-board-status.test.mjs:86-99,188-219. The tests pin row keys and project/number order but not the values of name, role, vendor, or state; setting name to an empty string left all 18 board-status tests passing. BLOCKER 2. |
| 4. Find cycles by number and hide out-of-scope cycles as missing | Partial | Lookup and common missing response at app/lib/vabes-mcp-board-status.mjs:193-222; optional project schema/handler at app/lib/vabes-mcp-builtin-server.mjs:55-64,145-165. The test at app/lib/vabes-mcp-board-status.test.mjs:119-121 checks only the error text. Adding a hidden-cycle presence flag survived all 18 board-status tests. BLOCKER 3. |
| 5. Include scoped project keys and names in unknown/out-of-scope project errors | Done | Error summaries at app/lib/vabes-mcp-board-status.mjs:134-135,156-171; exact assertions at app/lib/vabes-mcp-board-status.test.mjs:224-233. Removing project summaries from the shared base/task outputs failed the tests. |
| 6. Trim and lowercase status-tool project keys | Done | Parser and normalizer at app/lib/vabes-mcp-board-status.mjs:14-24, used by handlers at app/lib/vabes-mcp-builtin-server.mjs:145-176; parser and padded-key tests at app/lib/vabes-mcp-board-status.test.mjs:224-243. Removing trim failed. |
| 7. Use the /api/status project name in every answer | Partial | Board summaries use projects[].name at app/lib/vabes-mcp-board-status.mjs:60-61; task answers use project.name at app/lib/vabes-mcp-board-status.mjs:178-183. The board summary name is checked at app/lib/vabes-mcp-board-status.test.mjs:76-82, but the task-answer name is not; changing it to the key passed all 18 board-status tests. BLOCKER 4. |
| 8. Add localized status guidance to Claude architect prompts only when MCP is configured, after scope lines | Partial | Localized text at app/lib/planning-architect-mcp-status.mjs:3-10; insertion and config check at app/lib/planning-architect-cli.mjs:512-520; RU/EN and placement tests at app/lib/planning-architect-cli.test.mjs:176-227. The variant 'owl' case is treated as “no MCP config” at test line 187, but the CLI creates a config for every Claude call and passes its path to buildArchitectChannelArgs at lines 512-514, 583. The variant exclusion also suppresses guidance on that config-enabled path. BLOCKER 1. |

## Task test requirements

| Requirement | Result | Evidence |
|---|---|---|
| Status star lists the five fixture projects and fixture cycles; unset status scope preserves the narrow default | Done | app/lib/vabes-mcp-board-status.test.mjs:63-74 asserts five projects, all three cycles in that fixture, and the default Vabes-only answer. |
| Cycle ordering, fields, 200-row limit, truncation, names, and absence of path/launcher/log/config data | Partial | Order, cap, truncation, and exact row keys at app/lib/vabes-mcp-board-status.test.mjs:86-99,188-219; values of the cycle label/role/vendor/state are not asserted (BLOCKER 2). |
| Lookup without project, wrong-project note, missing-cycle numbers, and out-of-scope equivalence | Partial | Lookup and note at app/lib/vabes-mcp-board-status.test.mjs:101-117; hidden-cycle case at 119-121 does not compare its full payload with a truly missing number (BLOCKER 3). |
| Mixed-case WebMoon | Done | app/lib/vabes-mcp-board-status.test.mjs:111-115,224-243. |
| Workspace and note remain in work scope under status star | Done | app/lib/project-workspace-file-guard.test.mjs:45-61; app/lib/vabes-mcp-actions.test.mjs:27-40; corresponding mutations fail. |
| Child environment covers single, multi, and all scopes in advice and work modes | Done | Six cases and exact environment assertions at app/lib/planning-architect-cli.test.mjs:235-270; status-star and all-work-scope mutations fail. |
| Claude guidance is RU/EN and absent when MCP config is absent | Partial | RU/EN, placement, Cursor/Codex absence at app/lib/planning-architect-cli.test.mjs:176-227; the purported no-config Claude owl case still receives a config path (BLOCKER 1). |
| Nine tools remain and cycle schema requires only cycle | Done | app/lib/vabes-mcp-builtin-server.test.mjs:50-72; making project required failed. |
| Full suite has zero net-new failures | Done | 1,589 tests, 0 failures, four skips; empty control list and 0 net-new failures. |

## Mutation checks

Caught: status scope narrowed to work scope; work scope widened to status scope; workspace scope widened; cycle cap and same-project ordering removed; number lookup made depend on the hint project; cycle status filtering removed; an extra cycle-row field added; key trimming removed; project error summaries removed; board project names replaced by keys; child-environment matrix narrowed; project made required for cycle status; prompt injection disabled, moved before scope lines, or forced to Russian; missing-cycle suggestion cap raised.

Survived: cycle name set to empty; project_tasks.project.name replaced by the project key; hidden-cycle output augmented with a presence flag. These are the remaining blockers below.

## BLOCKER and FIX

### BLOCKER 1: The MCP-config prompt boundary is still wrong

runPlanningArchitectCli creates architect-mcp.json for Claude at app/lib/planning-architect-cli.mjs:512-514 and passes that path to buildArchitectChannelArgs at line 583. The condition at line 515 excludes variant owl anyway. The test at app/lib/planning-architect-cli.test.mjs:187 expects no guidance for that variant without checking the arguments; this does not prove the “no MCP config” case, and it codifies a config-enabled call without the status guidance.

FIX 1: Make the prompt rule follow actual MCP configuration availability. Every Claude architect call that receives the Vabes MCP config must receive the status guidance after its scope lines. If the owl variant is intentionally outside the architect prompt, do not give that variant the MCP config; test the absence case by asserting no --mcp-config argument. Keep the RU/EN and after-scope assertions.

### BLOCKER 2: Cycle catalog field values are not mutation-protected

The catalog maps the required cycle label, role, vendor, and state at app/lib/vabes-mcp-board-status.mjs:72-78, but tests assert only keys and project/number ordering. A mutation that erased the cycle name passed all 18 board-status tests.

FIX 2: Assert complete expected cycle rows from a fixture, including exact name, role, vendor, and state values, plus the permitted key set. Include sentinel path/log/config values in the fixture and assert they are not returned.

### BLOCKER 3: Hidden cycles are not proven indistinguishable from missing cycles

The task requires the same answer for a cycle outside the status scope and a number that does not exist. The test at app/lib/vabes-mcp-board-status.test.mjs:119-121 checks only error; a mutation adding hiddenOutsideScope: true when the cycle exists outside the scope survived.

FIX 3: Under a list-form status scope, compare the full result for a hidden cycle and a nonexistent number with assert.deepEqual. Assert the complete grouped suggestion map and truncation fields in the missing result.

### BLOCKER 4: The project name in vabes_project_tasks is untested

summarizeProjectTasks returns the board project name at app/lib/vabes-mcp-board-status.mjs:178-183, but its test only checks tasks and raw-status exclusion. Replacing the returned name with the key passed all board-status tests, despite the task requiring /api/status names in every answer.

FIX 4: Assert the exact project object from summarizeProjectTasks using a fixture whose projects[].name differs from its key (for example, pulsatoria / Katya Help). Keep the board-list and error-summary name assertions.

VERDICT NO-GO