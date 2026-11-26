# MCP-READ-1 — independent offline recheck

## Scope and result

Follow-up to the N01R no-go on `d97166a`. BOARD at 07:27 names adapter `ade2f986d5c93b49a76b3974c09ab721e8fcedbc` and scope core `7a7ff136c2a1c855eaf689171a9d2505ae7ba945`. I reviewed the delivered `D:/project/vabes.app/.worktrees/fable-MCP-READ-1` working copy. This heartbeat prohibits Git, so the source-to-revision association is from BOARD and the exact-head N01R verdict remains open. The queue row still names the previous pair.

- B1 (project directory disappears): the delivered planning CLI checks the requested folder before command resolution and again before launch. The regression verifies refusal, with neither a CLI nor MCP process started, on the direct and connector executor paths.
- B2 (project identity absent or invalid): the project binding uses an exact registry key. The tests verify refusal for unknown keys across routes and for absent identity on CLI routes. The fixture also verifies the project stays bound despite a stale UI selection and that the chief's board view still works through the executor.
- The fixture verifies that the scoped Claude path reads the intended project and denies reads across the project boundary. Codex and Cursor still start without an MCP server in this adapter; their own acceptance remains pending.

## Focused checks

From the delivered worktree:

```sh
node --test --test-concurrency=1 --test-reporter=tap app/lib/architect-mcp-env.test.mjs app/lib/architect-mcp-read-path.test.mjs app/lib/planning-architect-cli.test.mjs app/lib/vabes-connector-executor.test.mjs
```

49 tests passed, zero failures or skips. The read-path checks use a fixture board and stand-in CLI. No live chat or provider request, deployment, or cycle action was performed. Before N01K, confirm the exact source revisions in an authorized review context and reconcile the queue's pins. Live Vabes chat acceptance remains a separate gate.
