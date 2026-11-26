# N01A — MCP-READ-1 reconciled Claude adapter, review (Lane-S, STRONG)

Head `75124ecd26c2b36fc03cee7b5a6ca4f9a386db8b` (cursor/MCP-READ-1-N01K), base `906299ed4274b8c94ed84fafe61bcb7fb2cf569a` (stack ARCH-CHOICE-1A). Offline only; review worktree `.worktrees/_review-B`, HEAD verified with `git rev-parse` before every run.

| Scope item | Where |
|---|---|
| Chief chat spans projects; any other architect chat is bound to its own project | `app/owl-brain.mjs` `architectChatProjects` call (~L742); `app/lib/architect-mcp-env.mjs`; read-path test, chief / project / cross-project cases |
| Non-canonical thread refused (`bad-thread`) before any session or scope | `app/owl-brain.mjs` ~L729 |
| Named project that is not an exact registry key refused on every route | `app/owl-brain.mjs` ~L761 and L822 |
| Thread forwarded through the connector executor | `app/lib/vabes-connector-executor.mjs` L112; `app/owl-brain.mjs` L910 |
| Project chat never falls back to the repository root | `app/lib/planning-architect-cli.mjs` L550-554; `app/owl-brain.mjs` ~L932 `missing-folder` |
| Model routing (`architectModel`) and owner-command paths unchanged | `app/owl-brain.mjs` L909-910 keeps `architectModel`; non-planning `cliVariant 'owl'`, `workdir repoRoot` as before; the early `error` return precedes `workdirResolved.workdir` (L855 vs L904), so no null dereference |

## Tests run at the head
- Focused `architect-mcp-read-path` + `planning-architect-cli`: 39/39.
- Whole app suite inside `app\` on Node 24, machine slot: 1630 tests, 1626 pass, 0 fail, 4 skip. Failing names: none = 0 net-new vs the control list (empty). Output `.tmp\audit\full-75124ec.txt` in the review worktree.

## Mutation (reverted)
Replaced the bound-project cwd by a fallback to `REPO_ROOT` when the folder is missing: all 39 focused tests still pass. Not a blocker: a missing folder is refused earlier by `projectFolderUnavailable` / `missing-folder` (tests at planning-architect-cli.test L333, L379, L388 and read-path L422), so the line is a second guard for a race between preflight and spawn. Proposal only: a test that removes the folder between preflight and spawn.

## Owner-present (not verified here)
Live Claude read acceptance: chief chat reads several projects; a project architect reads its own; a cross-project request is refused. The fake-claude fixture covers the three cases offline.

## Notes
- Base is the ARCH-CHOICE-1A stack head, not the queue base `5f97c9c`; it integrates after 1A has its GO.

VERDICT: GO (STRONG) at 75124ecd26c2b36fc03cee7b5a6ca4f9a386db8b
