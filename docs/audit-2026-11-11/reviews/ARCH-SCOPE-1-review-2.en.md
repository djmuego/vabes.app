# ARCH-SCOPE-1 review 2

Task: ARCH-SCOPE-1
Branch: cursor/ARCH-SCOPE-1
Base: 5f97c9c01271607285f67fd26a45d0251ef41116
Head: f369e23fa665dea1f0fcc0022b4ce987a2eb09b3
Reviewer: Lane-C
Review form: rework short form
Worktree: clean after tests; all mutation edits were restored with git checkout -- in the review worktree.

The range-diff keeps the previously reviewed commit 8bd4a36 unchanged and adds WIP commit f369e23 for review-1 fixes. The prior blockers 1-6 were checked against this head.

## Scope items

| Item | Result | Evidence |
|---|---|---|
| 1. Separate status scope and architect child environment | Partial | Fallback and filtering: app/lib/vabes-mcp-board-status.mjs:14,32,40,45. Child env: app/lib/planning-architect-cli.mjs:528. The status-star path works, but the advice/work by single/multi/all regression matrix is incomplete; see BLOCKER 4. |
| 2. Keep files and notes in work scope | Done | Note guard: app/lib/vabes-mcp-actions.mjs:24-35. Workspace guard: app/lib/project-workspace-file-guard.mjs:45-55. Status-star regressions at app/lib/vabes-mcp-actions.test.mjs:27 and app/lib/project-workspace-file-guard.test.mjs:45; mutations to use status scope fail the tests. |
| 3. Bounded cycle catalog and safe fields | Partial | Catalog and cap: app/lib/vabes-mcp-board-status.mjs:50-70,75-95. Exact cycle keys and 200-row cap: app/lib/vabes-mcp-board-status.test.mjs:160-203. A same-project ordering mutation (comparator returns 0) still passes all 16 board-status tests; see BLOCKER 2. |
| 4. Lookup cycle by number and hide out-of-scope cycles | Partial | Lookup and missing-cycle catalog: app/lib/vabes-mcp-board-status.mjs:183-220; schema and handler: app/lib/vabes-mcp-builtin-server.mjs:55-64,145-160. Functional cases are covered, but the server rejects whitespace-padded project hints before normalization; see BLOCKER 1. |
| 5. Include project keys and names in project errors | Partial | Error payloads: app/lib/vabes-mcp-board-status.mjs:123-125,149-160. Task-error payload is asserted, but removing name from the board-status error payload passes all 16 board-status tests; see BLOCKER 3. |
| 6. Trim and lowercase project keys in all status tools | Partial | Normalizer and summaries: app/lib/vabes-mcp-board-status.mjs:14,122,147,183. Whitespace cases only call summary functions at app/lib/vabes-mcp-board-status.test.mjs:213-217; server validation at app/lib/vabes-mcp-builtin-server.mjs:149,154,168 rejects them first. See BLOCKER 1. |
| 7. Use project names from status.projects[].name | Done | projectSummaries reads key/name from status.projects at app/lib/vabes-mcp-board-status.mjs:50; catalog and summary assertions at app/lib/vabes-mcp-board-status.test.mjs:76-82,188-203. |
| 8. Add bilingual guidance to the MCP architect prompt | Partial | Injection: app/lib/planning-architect-cli.mjs:515-520; localized helper: app/lib/planning-architect-mcp-status.mjs:3-10. Helper localization is checked at app/lib/planning-architect-scope.test.mjs:18-22, but the CLI integration test does not protect placement after scope lines or exercise the English injection; see BLOCKER 5. |

## Task test requirements

| Requirement | Result | Evidence |
|---|---|---|
| Status star lists all fixture projects and cycles; unset status scope preserves work scope | Partial | app/lib/vabes-mcp-board-status.test.mjs:63-74 covers five projects and the default Vabes scope; status-star workspace and note boundaries are covered at the files in Scope item 2. |
| Cycle-list order, fields, cap, truncation, names, and forbidden data | Partial | app/lib/vabes-mcp-board-status.test.mjs:171-203 checks the 200-row cap, flag and exact cycle-row keys. A same-project order mutation survives, and the multi-cycle test sorts numbers before asserting them. |
| Cycle lookup without project, wrong-project note, missing numbers, hidden out-of-scope cycle | Done | app/lib/vabes-mcp-board-status.test.mjs:84-105,143-168; missing-cycle suggestions cap at 200. |
| WebMoon key case | Partial | Summary test covers mixed case and whitespace at app/lib/vabes-mcp-board-status.test.mjs:94-100,213-217; MCP handler rejects whitespace before the summary. |
| Workspace and note remain in work scope with status star | Done | app/lib/project-workspace-file-guard.test.mjs:45-61 and app/lib/vabes-mcp-actions.test.mjs:27-40. Mutating either guard to use status scope fails its focused test. |
| Child environment for one, several and all project scopes in both CLI modes | Partial | app/lib/planning-architect-cli.test.mjs:225-262 covers four of six combinations. A mutation that narrows all-project work mode to Vabes passes this test in isolation. |
| Claude prompt in Russian and English, absent without MCP config | Partial | app/lib/planning-architect-cli.test.mjs:176-223 checks Russian Claude injection and non-Claude channels; helper localization is checked separately. Prepending the prompt before scope lines passes the integration test in isolation, and its Claude owl case still supplies an MCP config path. |
| Nine tools remain; cycle schema requires only cycle | Done | app/lib/vabes-mcp-builtin-server.test.mjs:51-73. |
| Whole app suite has zero net-new failures | Done | Node 24 in the head worktree: 1587 tests, 1583 pass, 0 fail, 4 skipped. probe-app-2200-fail.txt is empty; 0 net-new failing names. TAP: .worktrees/_review-C/.tmp/audit/ARCH-SCOPE-1-suite.tap. Focused changed-module suite: 47/47 pass. |

## Mutation checks

- Changing CYCLE_NUMBER_CAP from 200 to 201 fails the new unknown-cycle cap test.
- Using VABES_MCP_STATUS_PROJECTS for workspace access fails the workspace tests, including the status-star case.
- Using status scope for project-note authorization fails the new note test.
- Adding an unapproved field to a cycle row fails both exact-key tests.
- Disabling the Claude prompt injection fails its integration test.
- Removing the key trim fails the whitespace-key summary test.
- Setting status scope star only for work mode fails the child-environment test.
- Returning an extra dir field in project summaries fails existing exact-shape assertions.
- Removing cycle-number tie sorting passes all 16 board-status tests.
- Removing name from board-status error project summaries passes all 16 board-status tests.
- Narrowing the all-project work-mode child environment and moving prompt guidance before the scope lines each pass their corresponding test in isolation.

## BLOCKER and FIX

### BLOCKER 1: MCP validation rejects trimmed project keys

The three summary functions normalize keys, but the MCP server validates the raw value first. The regular expressions at app/lib/vabes-mcp-builtin-server.mjs:149,154,168 reject leading or trailing whitespace, so a request such as project=" WebMoon " never reaches the normalizer. The added whitespace tests call the summary functions directly and miss the actual tool boundary.

### FIX 1

Normalize the project argument before validation and dispatch for all three status tools. Add a no-network test for the pure validation/normalization path used by the handlers: padded WebMoon must resolve to webmoon; malformed keys must still be rejected.

### BLOCKER 2: Same-project cycle ordering is not mutation-protected

The implementation currently sorts by project and then cycle number, but no test asserts the order of multiple cycles within the same project. Changing the tie-break comparator to return 0 leaves all 16 board-status tests green. The multi-cycle test sorts the returned numbers before comparing, which discards the ordering under review.

### FIX 2

Use a multi-cycle fixture whose same-project rows arrive out of order, then assert the exact ordered project/number pairs in the returned cycle catalog. Apply the equivalent assertion to the grouped missing-cycle suggestions if their number order is part of the response contract. Changing the numeric tie-breaker must fail a focused test.

### BLOCKER 3: Board-status error names are not asserted

The board-status error correctly reuses the scoped project summaries, but the tests assert only the count and key. Removing name from projects in that error response passes all 16 board-status tests, despite the task requiring both keys and names.

### FIX 3

Assert the exact board-error project summaries, including both key and name. The name-removal mutation must fail.

### BLOCKER 4: Child-environment matrix is incomplete

The task and prior review require one, several and all-project scopes in both advice and work modes. The new table at app/lib/planning-architect-cli.test.mjs:226-231 covers only four combinations. Narrowing all-project work mode to Vabes still passes the table test in isolation.

### FIX 4

Make the spawn-stub cases cover the full six-case product of single/multi/all scope and advice/work mode. Assert status scope is star and the work allowlist exactly matches the supplied scope in each case.

### BLOCKER 5: Prompt placement and locale are not protected at the CLI boundary

The CLI integration test checks only the Russian prompt and presence of the status text. It does not assert that guidance follows the scope lines, or that English is passed through the actual Claude prompt path. Moving the line before the scope prompt passes the integration test in isolation. The Claude owl case is not a no-config case because buildArchitectChannelArgs still receives mcpConfigPath.

### FIX 5

Extend the CLI spawn-stub integration cases for Russian and English. Assert that the status guidance appears after the architect scope lines, and verify absence on channels that do not receive MCP configuration. Do not use the Claude owl variant as a proxy for a missing MCP config while its arguments still include the config path.

VERDICT NO-GO
